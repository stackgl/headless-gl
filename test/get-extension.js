'use strict'

const childProcess = require('node:child_process')
const path = require('node:path')
const tape = require('tape')

// In Electron on macOS, Electron's framework and gl's libGLESv2 both contain ANGLE, so the Objective-C runtime warns on stderr about the duplicate class ANGLESwapCGLLayer when the child process loads gl, and these tests, which expect nothing else there, are skipped.
const skip = !!process.versions.electron && process.platform === 'darwin'

tape('getExtension: unsupported extensions return null without printing anything', { skip }, function (t) {
  // The native side prints with printf, which a test in this process can't capture, so run the calls in a child process.
  const script = `
    const createContext = require(${JSON.stringify(path.join(__dirname, '..', 'index'))})
    const gl = createContext(1, 1)
    const gl2 = createContext(1, 1, {}, { contextType: 'webgl2' })
    console.error(JSON.stringify([
      gl.getExtension('EXT_color_buffer_float'),
      gl2.getExtension('OES_texture_float'),
      gl2.getExtension('WEBGL_color_buffer_float')
    ]))
  `
  const result = childProcess.spawnSync(process.execPath, ['-e', script], { encoding: 'utf8' })
  t.equal(result.status, 0, 'the child process exits normally')
  t.equal(result.stderr.trim(), '[null,null,null]', 'each extension of the other WebGL version is null')
  t.equal(result.stdout, '', 'nothing is printed')
  t.end()
})

tape('getExtension: supported extensions are enabled without printing anything', { skip }, function (t) {
  const script = `
    const createContext = require(${JSON.stringify(path.join(__dirname, '..', 'index'))})
    for (const webgl2 of [false, true]) {
      const gl = createContext(1, 1, {}, { contextType: webgl2 ? 'webgl2' : 'webgl' })
      for (const name of gl.getSupportedExtensions()) {
        if (!gl.getExtension(name)) {
          console.error(name + ' is null')
        }
      }
    }
  `
  const result = childProcess.spawnSync(process.execPath, ['-e', script], { encoding: 'utf8' })
  t.equal(result.status, 0, 'the child process exits normally')
  t.equal(result.stderr, '', 'every supported extension returns an object')
  t.equal(result.stdout, '', 'nothing is printed')
  t.end()
})
