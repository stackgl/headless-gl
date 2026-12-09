'use strict'

const tape = require('tape')
const WebGLRenderingContext = require('../index').WebGLRenderingContext

tape('use WebGLRenderingContext', function (t) {
  t.equals(!!WebGLRenderingContext, true)
  t.equals(!!WebGLRenderingContext.STATIC_DRAW, true)
  t.equals(!!WebGLRenderingContext.STENCIL_TEST, true)
  t.equals(!!WebGLRenderingContext.FRAMEBUFFER, true)
  t.end()
})

tape('exports the WebGL classes, for instanceof checks', function (t) {
  const createGL = require('../index')
  const names = ['WebGLActiveInfo', 'WebGLBuffer', 'WebGLFramebuffer', 'WebGLProgram', 'WebGLQuery', 'WebGLRenderbuffer', 'WebGLSampler', 'WebGLShader', 'WebGLShaderPrecisionFormat', 'WebGLSync', 'WebGLTexture', 'WebGLTransformFeedback', 'WebGLUniformLocation', 'WebGLVertexArrayObject']
  for (const name of names) {
    t.equal(typeof createGL[name], 'function', `${name} is exported`)
    t.throws(() => new createGL[name](), TypeError, `new ${name}() throws a TypeError, as in browsers`)
  }

  const gl = createGL(1, 1, {}, { contextType: 'webgl2' })
  const program = gl.createProgram()
  for (const [type, source] of [[gl.VERTEX_SHADER, '#version 300 es\nin vec4 a;\nvoid main() { gl_Position = a; }'], [gl.FRAGMENT_SHADER, '#version 300 es\nprecision mediump float;\nuniform vec4 u;\nout vec4 c;\nvoid main() { c = u; }']]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    t.ok(shader instanceof createGL.WebGLShader, 'createShader returns a WebGLShader')
  }
  gl.linkProgram(program)
  t.ok(program instanceof createGL.WebGLProgram, 'createProgram returns a WebGLProgram')
  t.ok(gl.getActiveAttrib(program, 0) instanceof createGL.WebGLActiveInfo, 'getActiveAttrib returns a WebGLActiveInfo')
  t.ok(gl.getUniformLocation(program, 'u') instanceof createGL.WebGLUniformLocation, 'getUniformLocation returns a WebGLUniformLocation')
  t.ok(gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT) instanceof createGL.WebGLShaderPrecisionFormat, 'getShaderPrecisionFormat returns a WebGLShaderPrecisionFormat')
  t.ok(gl.createBuffer() instanceof createGL.WebGLBuffer, 'createBuffer returns a WebGLBuffer')
  t.ok(gl.createFramebuffer() instanceof createGL.WebGLFramebuffer, 'createFramebuffer returns a WebGLFramebuffer')
  t.ok(gl.createRenderbuffer() instanceof createGL.WebGLRenderbuffer, 'createRenderbuffer returns a WebGLRenderbuffer')
  t.ok(gl.createTexture() instanceof createGL.WebGLTexture, 'createTexture returns a WebGLTexture')
  t.ok(gl.createQuery() instanceof createGL.WebGLQuery, 'createQuery returns a WebGLQuery')
  t.ok(gl.createSampler() instanceof createGL.WebGLSampler, 'createSampler returns a WebGLSampler')
  t.ok(gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) instanceof createGL.WebGLSync, 'fenceSync returns a WebGLSync')
  t.ok(gl.createTransformFeedback() instanceof createGL.WebGLTransformFeedback, 'createTransformFeedback returns a WebGLTransformFeedback')
  t.ok(gl.createVertexArray() instanceof createGL.WebGLVertexArrayObject, 'createVertexArray returns a WebGLVertexArrayObject')
  t.equal(gl.getError(), gl.NO_ERROR)
  gl.getExtension('STACKGL_destroy_context').destroy()
  t.end()
})
