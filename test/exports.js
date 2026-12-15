'use strict'

const tape = require('tape')
const createContext = require('../index')

const CLASS_NAMES = ['WebGLRenderingContext', 'WebGL2RenderingContext', 'WebGLActiveInfo', 'WebGLBuffer', 'WebGLFramebuffer', 'WebGLProgram', 'WebGLQuery', 'WebGLRenderbuffer', 'WebGLSampler', 'WebGLShader', 'WebGLShaderPrecisionFormat', 'WebGLSync', 'WebGLTexture', 'WebGLTransformFeedback', 'WebGLUniformLocation', 'WebGLVertexArrayObject']

tape('exports for ES modules', async function (t) {
  // Node finds the named exports of a CommonJS file by scanning it for assignments like module.exports.WebGLRenderingContext = …, so they disappear without an error if index.js stops assigning them that way.
  const namespace = await import('../index.js')
  t.equal(namespace.default, createContext, 'the default export is createContext')
  for (const name of CLASS_NAMES) {
    t.equal(typeof createContext[name], 'function', `${name} is exported`)
    t.equal(namespace[name], createContext[name], `${name} is a named export`)
  }
})

tape('exports where the browser\'s WebGL classes are globals, as in an Electron renderer with Node integration', function (t) {
  // In a process of its own, since the globals would change what require('gl') gives the other tests.
  const { spawnSync } = require('node:child_process')
  const path = require('node:path')
  const script = `
    const names = ${JSON.stringify(CLASS_NAMES)}
    for (const name of names) globalThis[name] = class {}
    globalThis.WebGLContextEvent = class {}
    const exported = require(process.argv[1])
    process.stdout.write(JSON.stringify({
      classes: names.filter(name => exported[name] !== globalThis[name]),
      addon: Object.keys(require.cache).some(file => file.endsWith('native-gl.js'))
    }))
  `
  const result = spawnSync(process.execPath, ['-e', script, path.join(__dirname, '..')], { encoding: 'utf8' })
  t.equal(result.status, 0, `the process runs: ${result.stderr}`)
  const { classes, addon } = JSON.parse(result.stdout)
  t.deepEqual(classes, [], 'require(\'gl\') gives the browser\'s classes')
  t.notOk(addon, 'and doesn\'t load the native addon')
  t.end()
})
