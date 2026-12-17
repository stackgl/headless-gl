'use strict'

const tape = require('tape')
const createContext = require('../index')

const DEPTH24_STENCIL8 = 0x88F0
const DEPTH_COMPONENT24 = 0x81A6
const DEPTH_COMPONENT32_OES = 0x81A7

tape('renderbufferStorage: WebGL1 rejects the depth formats it only has as DEPTH_STENCIL and DEPTH_COMPONENT16, as Chrome does', function (t) {
  const gl = createContext(1, 1)
  gl.bindRenderbuffer(gl.RENDERBUFFER, gl.createRenderbuffer())
  for (const [name, format] of [['DEPTH24_STENCIL8', DEPTH24_STENCIL8], ['DEPTH_COMPONENT24', DEPTH_COMPONENT24]]) {
    gl.renderbufferStorage(gl.RENDERBUFFER, format, 4, 4)
    t.equal(gl.getError(), gl.INVALID_ENUM, `${name} sets INVALID_ENUM`)
    t.equal(gl.getRenderbufferParameter(gl.RENDERBUFFER, gl.RENDERBUFFER_WIDTH), 0, `and leaves the renderbuffer without storage after ${name}`)
    gl.renderbufferStorage(gl.RENDERBUFFER, format, -1, 4)
    t.equal(gl.getError(), gl.INVALID_VALUE, `a negative size with ${name} sets INVALID_VALUE first`)
  }
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_STENCIL, 4, 4)
  t.equal(gl.getError(), gl.NO_ERROR, 'DEPTH_STENCIL works')
  t.equal(gl.getRenderbufferParameter(gl.RENDERBUFFER, gl.RENDERBUFFER_INTERNAL_FORMAT), gl.DEPTH_STENCIL, 'and is the format reported')
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, 4, 4)
  t.equal(gl.getError(), gl.NO_ERROR, 'DEPTH_COMPONENT16 works')
  gl.getExtension('STACKGL_destroy_context').destroy()
  t.end()
})

tape('renderbufferStorage: WebGL2 takes DEPTH24_STENCIL8 and DEPTH_COMPONENT24', function (t) {
  const gl = createContext(1, 1, {}, { contextType: 'webgl2' })
  gl.bindRenderbuffer(gl.RENDERBUFFER, gl.createRenderbuffer())
  for (const [name, format] of [['DEPTH24_STENCIL8', DEPTH24_STENCIL8], ['DEPTH_COMPONENT24', DEPTH_COMPONENT24]]) {
    gl.renderbufferStorage(gl.RENDERBUFFER, format, 4, 4)
    t.equal(gl.getError(), gl.NO_ERROR, `${name} works`)
    t.equal(gl.getRenderbufferParameter(gl.RENDERBUFFER, gl.RENDERBUFFER_INTERNAL_FORMAT), format, `and is the format reported for ${name}`)
  }
  gl.getExtension('STACKGL_destroy_context').destroy()
  t.end()
})

tape('renderbufferStorage: neither WebGL version takes DEPTH_COMPONENT32_OES, as in Chrome', function (t) {
  for (const contextType of ['webgl', 'webgl2']) {
    const gl = createContext(1, 1, {}, { contextType })
    gl.bindRenderbuffer(gl.RENDERBUFFER, gl.createRenderbuffer())
    gl.renderbufferStorage(gl.RENDERBUFFER, DEPTH_COMPONENT32_OES, 4, 4)
    t.equal(gl.getError(), gl.INVALID_ENUM, `${contextType}: renderbufferStorage sets INVALID_ENUM`)
    t.equal(gl.getRenderbufferParameter(gl.RENDERBUFFER, gl.RENDERBUFFER_WIDTH), 0, `${contextType}: and leaves the renderbuffer without storage`)
    gl.renderbufferStorage(gl.RENDERBUFFER, DEPTH_COMPONENT32_OES, -1, 4)
    t.equal(gl.getError(), gl.INVALID_VALUE, `${contextType}: a negative size sets INVALID_VALUE first`)
    if (contextType === 'webgl2') {
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, DEPTH_COMPONENT32_OES, 4, 4)
      t.equal(gl.getError(), gl.INVALID_ENUM, `${contextType}: so does renderbufferStorageMultisample`)
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, -1, DEPTH_COMPONENT32_OES, 4, 4)
      t.equal(gl.getError(), gl.INVALID_VALUE, `${contextType}: where a negative sample count sets INVALID_VALUE first`)
    }
    t.equal(gl.getParameter(gl.DEPTH_BITS), 24, `${contextType}: and the drawing buffer, which asks for its depth with it, still has a depth buffer`)
    gl.getExtension('STACKGL_destroy_context').destroy()
  }
  t.end()
})
