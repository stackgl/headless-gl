const { createContextFor, enumOption } = require('./create-context')
const { HeadlessCanvas, WebGLContextEvent } = require('./headless-canvas')

const CONTEXT_TYPES = ['webgl', 'webgl2']

function createContext (width, height, attributes, options) {
  if (!((width | 0) > 0 && (height | 0) > 0)) {
    throw new RangeError(`Error creating WebGLContext: width and height must be at least 1, got ${width} and ${height}.`)
  }
  const isWebGL2 = enumOption(options, 'contextType', CONTEXT_TYPES) === 'webgl2'
  // The canvas takes the backend option, or HEADLESS_GL_BACKEND.
  const canvas = new HeadlessCanvas(width | 0, height | 0, options)
  return createContextFor(canvas, attributes, isWebGL2)
}

// Creates a canvas without a context, which getContext gives it, as on an OffscreenCanvas. options.backend picks the ANGLE backend for that context.
function createCanvas (width, height, options) {
  return new HeadlessCanvas(width, height, options)
}

module.exports = createContext
module.exports.createCanvas = createCanvas
module.exports.HeadlessCanvas = HeadlessCanvas
module.exports.WebGLContextEvent = WebGLContextEvent
