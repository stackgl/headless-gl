const { createContextFor, enumOption } = require('./create-context')
const { HeadlessCanvas } = require('./headless-canvas')

const CONTEXT_TYPES = ['webgl', 'webgl2']

function createContext (width, height, attributes, options) {
  if (!((width | 0) > 0 && (height | 0) > 0)) {
    throw new RangeError(`Error creating WebGLContext: width and height must be at least 1, got ${width} and ${height}.`)
  }
  const isWebGL2 = enumOption(options, 'contextType', CONTEXT_TYPES) === 'webgl2'
  const canvas = new HeadlessCanvas(width | 0, height | 0)
  return createContextFor(canvas, attributes, isWebGL2)
}

module.exports = createContext
