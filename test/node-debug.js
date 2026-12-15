'use strict'

const tape = require('tape')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const ROOT = path.join(__dirname, '..')

// In Electron on macOS, Electron's framework and gl's libGLESv2 both contain ANGLE, so the Objective-C runtime warns on stderr about the duplicate class ANGLESwapCGLLayer when the child process loads gl, and the checks that expect nothing on stderr are skipped, as in get-extension.js.
const RUNTIME_WARNS = !!process.versions.electron && process.platform === 'darwin'

// Runs script in a new process, with gl's path as process.argv[1], and returns what it wrote. env replaces variables of this process's environment, and a variable that's undefined there is removed.
function run (script, env) {
  const childEnv = Object.assign({}, process.env)
  delete childEnv.NODE_DEBUG
  for (const [name, value] of Object.entries(env)) {
    if (value === undefined) {
      delete childEnv[name]
    } else {
      childEnv[name] = value
    }
  }
  const result = spawnSync(process.execPath, ['-e', script, ROOT], { env: childEnv, encoding: 'utf8' })
  return { status: result.status, stdout: result.stdout, stderr: result.stderr }
}

const CREATE = 'const gl = require(process.argv[1])(1, 1); process.stdout.write(gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL))'

tape('NODE_DEBUG=gl: it prints the backend each context is created on, and nothing is printed without it', function (t) {
  const debug = run(CREATE, { NODE_DEBUG: 'gl' })
  t.equal(debug.status, 0, 'the process creates a context')
  t.match(debug.stderr, /^GL \d+: created a webgl context on [a-z0-9]+, with ANGLE /m, `it prints the backend and the renderer: ${debug.stderr.trim()}`)

  if (RUNTIME_WARNS) {
    t.skip('Electron on macOS warns on stderr about ANGLE')
  } else {
    const quiet = run(CREATE, {})
    t.equal(quiet.status, 0, 'the process creates a context without NODE_DEBUG')
    t.equal(quiet.stderr, '', 'nothing is printed without NODE_DEBUG')
  }
  t.end()
})

// An X display with no server, which ANGLE's OpenGL backend can't open. It's a Unix socket that doesn't exist, so opening it fails at once.
const BROKEN_DISPLAY = ':4097'

const FALL_BACK = `
  const createGL = require(process.argv[1])
  const auto = createGL(1, 1, {}, { backend: 'auto' })
  let explicit
  try {
    createGL(1, 1, {}, { backend: 'opengl' })
  } catch (error) {
    explicit = error.message
  }
  process.stdout.write(JSON.stringify({ renderer: auto.getParameter(auto.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL), explicit }))
`

tape('NODE_DEBUG=gl: on Linux, ANGLE\'s errors go to NODE_DEBUG, not stderr, when \'auto\' falls back from an X display that doesn\'t work', { skip: process.platform !== 'linux' }, function (t) {
  const quiet = run(FALL_BACK, { DISPLAY: BROKEN_DISPLAY, HEADLESS_GL_BACKEND: undefined })
  t.equal(quiet.status, 0, `the process runs: ${quiet.stderr}`)
  const { renderer, explicit } = JSON.parse(quiet.stdout)
  t.match(renderer, /SwiftShader/, `'auto' falls back to SwiftShader: ${renderer}`)
  t.match(explicit, /Could not open the default X display/, `asking for opengl throws an error with ANGLE's reason: ${explicit}`)
  t.equal(quiet.stderr, '', 'ANGLE prints nothing')

  const debug = run(FALL_BACK, { DISPLAY: BROKEN_DISPLAY, HEADLESS_GL_BACKEND: undefined, NODE_DEBUG: 'gl' })
  t.equal(debug.status, 0, 'the process runs with NODE_DEBUG=gl')
  const lines = debug.stderr.split('\n')
  t.ok(lines.some(line => /^GL \d+: auto tries opengl, then swiftshader$/.test(line)), 'it prints the backends \'auto\' tries')
  t.ok(lines.some(line => /^GL \d+: ANGLE error: .*Could not open the default X display/.test(line)), 'it prints ANGLE\'s error')
  t.notOk(lines.some(line => /^GL \d+: ANGLE: ERR: .*Could not open the default X display/.test(line)), 'and not the line ANGLE prints for the same error')
  t.ok(lines.some(line => /^GL \d+: opengl failed: .*Could not open the default X display/.test(line)), 'it prints why opengl failed')
  t.ok(lines.some(line => /^GL \d+: created a webgl context on swiftshader, with .*SwiftShader/.test(line)), 'it prints the backend the context is created on')
  t.end()
})
