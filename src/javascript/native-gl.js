const util = require('node:util')
const NativeWebGL = require('bindings')('webgl')
const { WebGLRenderingContext: NativeWebGLRenderingContext } = NativeWebGL
process.on('exit', NativeWebGL.cleanup)

const gl = NativeWebGLRenderingContext.prototype

// from binding.gyp
delete gl['1.0.0']

// from binding.gyp
delete NativeWebGLRenderingContext['1.0.0']

// NODE_DEBUG=gl prints what headless-gl does when it creates a context, and ANGLE's log messages, which the addon keeps from stderr otherwise.
const debug = util.debuglog('gl')

if (debug.enabled) {
  // The addon prints ANGLE's messages itself, as soon as ANGLE logs them, so that one ANGLE logs just before it crashes isn't lost. Its lines start as debug's do, with the process ID in color where debug's is.
  const colors = typeof process.stderr.hasColors === 'function' && process.stderr.hasColors()
  NativeWebGL.showLog(`GL ${util.inspect(process.pid, { colors })}: `)
}

module.exports = { gl, NativeWebGL, NativeWebGLRenderingContext, debug }
