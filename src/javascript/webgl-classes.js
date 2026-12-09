// The WebGL classes that browsers have as globals: the two context classes, and the classes of the objects their methods return, for instanceof checks. As in browsers, none of them can be constructed directly.
const { WebGLRenderingContext, WebGL2RenderingContext } = require('./webgl-rendering-context')
const { WebGLActiveInfo } = require('./webgl-active-info')
const { WebGLBuffer } = require('./webgl-buffer')
const { WebGLFramebuffer } = require('./webgl-framebuffer')
const { WebGLProgram } = require('./webgl-program')
const { WebGLQuery } = require('./webgl-query')
const { WebGLRenderbuffer } = require('./webgl-renderbuffer')
const { WebGLSampler } = require('./webgl-sampler')
const { WebGLShader } = require('./webgl-shader')
const { WebGLShaderPrecisionFormat } = require('./webgl-shader-precision-format')
const { WebGLSync } = require('./webgl-sync')
const { WebGLTexture } = require('./webgl-texture')
const { WebGLTransformFeedback } = require('./webgl-transform-feedback')
const { WebGLUniformLocation } = require('./webgl-uniform-location')
const { WebGLVertexArrayObject } = require('./webgl-vertex-array-object')

module.exports = {
  WebGLRenderingContext,
  WebGL2RenderingContext,
  WebGLActiveInfo,
  WebGLBuffer,
  WebGLFramebuffer,
  WebGLProgram,
  WebGLQuery,
  WebGLRenderbuffer,
  WebGLSampler,
  WebGLShader,
  WebGLShaderPrecisionFormat,
  WebGLSync,
  WebGLTexture,
  WebGLTransformFeedback,
  WebGLUniformLocation,
  WebGLVertexArrayObject
}
