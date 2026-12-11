const { createContextFor, enumOption } = require('./create-context')
const { HeadlessCanvas, WebGLContextEvent } = require('./headless-canvas')

const CONTEXT_TYPES = ['webgl', 'webgl2']

// A size for createGL's canvas: truncated, as a canvas's size is, and no larger than a canvas takes. The drawing buffer is then no larger than the GPU allows.
function toContextSize (value) {
  return Math.min(Math.trunc(+value), Number.MAX_SAFE_INTEGER)
}

function createContext (width, height, attributes, options) {
  const canvasWidth = toContextSize(width)
  const canvasHeight = toContextSize(height)
  if (!(canvasWidth >= 1 && canvasHeight >= 1)) {
    throw new RangeError(`Couldn't create a WebGL context: width and height must be at least 1, got ${width} and ${height}.`)
  }
  const contextType = enumOption(options, 'contextType', CONTEXT_TYPES)
  // The canvas takes the backend option, or HEADLESS_GL_BACKEND.
  const canvas = new HeadlessCanvas(canvasWidth, canvasHeight, options)
  return createContextFor(canvas, attributes, contextType)
}

// Creates a canvas without a context, which getContext gives it, as on an OffscreenCanvas. options.backend picks the ANGLE backend for that context.
function createCanvas (width, height, options) {
  return new HeadlessCanvas(width, height, options)
}

module.exports = createContext
module.exports.createCanvas = createCanvas
module.exports.HeadlessCanvas = HeadlessCanvas
module.exports.WebGLContextEvent = WebGLContextEvent
