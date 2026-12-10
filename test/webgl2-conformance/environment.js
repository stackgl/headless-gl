'use strict'

// The environment that gl-conformance's webgl2-cli.js runs each WebGL 2 conformance case in, as test/util/conformance.js is for the WebGL 1 tests.
// It exports createContext(width, height, attributes, version), where version is 1 or 2, and resizeContext(context, width, height), and sets the WebGL classes the tests use as globals.

// index.js loads the browser build when WebGLRenderingContext is a global, so it loads before the globals are set.
const createGL = require('../../index')
const { WebGLRenderingContext, WebGL2RenderingContext } = require('../../src/javascript/webgl-rendering-context')

Object.assign(globalThis, {
  WebGLRenderingContext,
  WebGL2RenderingContext,
  WebGLActiveInfo: require('../../src/javascript/webgl-active-info').WebGLActiveInfo,
  WebGLBuffer: require('../../src/javascript/webgl-buffer').WebGLBuffer,
  WebGLContextAttributes: require('../../src/javascript/webgl-context-attributes').WebGLContextAttributes,
  WebGLFramebuffer: require('../../src/javascript/webgl-framebuffer').WebGLFramebuffer,
  WebGLProgram: require('../../src/javascript/webgl-program').WebGLProgram,
  WebGLQuery: require('../../src/javascript/webgl-query').WebGLQuery,
  WebGLRenderbuffer: require('../../src/javascript/webgl-renderbuffer').WebGLRenderbuffer,
  WebGLSampler: require('../../src/javascript/webgl-sampler').WebGLSampler,
  WebGLShader: require('../../src/javascript/webgl-shader').WebGLShader,
  WebGLShaderPrecisionFormat: require('../../src/javascript/webgl-shader-precision-format').WebGLShaderPrecisionFormat,
  WebGLSync: require('../../src/javascript/webgl-sync').WebGLSync,
  WebGLTexture: require('../../src/javascript/webgl-texture').WebGLTexture,
  WebGLTransformFeedback: require('../../src/javascript/webgl-transform-feedback').WebGLTransformFeedback,
  WebGLUniformLocation: require('../../src/javascript/webgl-uniform-location').WebGLUniformLocation,
  WebGLVertexArrayObject: require('../../src/javascript/webgl-vertex-array-object').WebGLVertexArrayObject
})

// Each context's own canvas, which the harness's canvas replaces as context.canvas. Setting its size resizes the context, or for a lost one, sets the size a restored one gets, as in browsers.
const canvases = new WeakMap()

exports.createContext = function (width, height, attributes, version) {
  let context
  try {
    context = createGL(width, height, attributes, { contextType: version === 2 ? 'webgl2' : 'webgl' })
  } catch (error) {
    // createGL throws where a browser's getContext returns null, which is what the tests check for.
    console.error(error)
    return null
  }
  canvases.set(context, context.canvas)
  return context
}

// The harness resizes a context when a test sets its canvas's size. It's exported rather than put on the context, where tests that list a context's methods would find it.
exports.resizeContext = function (context, width, height) {
  const canvas = canvases.get(context)
  canvas.width = width
  canvas.height = height
}
