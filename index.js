if (typeof WebGLRenderingContext !== 'undefined') {
  // browser-index exports the browser's own WebGL classes.
  module.exports = require('./src/javascript/browser-index')
} else {
  module.exports = require('./src/javascript/node-index')
  // The WebGL classes, for instanceof checks. Each is assigned on its own line, since that's how Node finds the named exports of a CommonJS file for ES modules that import it.
  const classes = require('./src/javascript/webgl-classes')
  module.exports.WebGLRenderingContext = classes.WebGLRenderingContext
  module.exports.WebGL2RenderingContext = classes.WebGL2RenderingContext
  module.exports.WebGLActiveInfo = classes.WebGLActiveInfo
  module.exports.WebGLBuffer = classes.WebGLBuffer
  module.exports.WebGLFramebuffer = classes.WebGLFramebuffer
  module.exports.WebGLProgram = classes.WebGLProgram
  module.exports.WebGLQuery = classes.WebGLQuery
  module.exports.WebGLRenderbuffer = classes.WebGLRenderbuffer
  module.exports.WebGLSampler = classes.WebGLSampler
  module.exports.WebGLShader = classes.WebGLShader
  module.exports.WebGLShaderPrecisionFormat = classes.WebGLShaderPrecisionFormat
  module.exports.WebGLSync = classes.WebGLSync
  module.exports.WebGLTexture = classes.WebGLTexture
  module.exports.WebGLTransformFeedback = classes.WebGLTransformFeedback
  module.exports.WebGLUniformLocation = classes.WebGLUniformLocation
  module.exports.WebGLVertexArrayObject = classes.WebGLVertexArrayObject
}
