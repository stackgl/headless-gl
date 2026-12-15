'use strict'

const tape = require('tape')
const createContext = require('../index')
const compileShader = require('./util/make-shader')

const VERTEX_SHADER = `attribute vec4 a;
uniform vec4 u;
void main() {
  gl_Position = a + u;
}`
const FRAGMENT_SHADER = `precision mediump float;
void main() {
  gl_FragColor = vec4(1.0);
}`

// Two kinds of error, which headless-gl sets itself or ANGLE gives, in each order. In the last, INVALID_ENUM is pending in both.
const MAKE_ERRORS = {
  'from headless-gl, then ANGLE': gl => { gl.lineWidth(NaN); gl.getParameter(0x1234) },
  'from ANGLE, then headless-gl': gl => { gl.getParameter(0x1234); gl.lineWidth(NaN) },
  'both from headless-gl': gl => { gl.lineWidth(NaN); gl.blendFunc(0x1234, gl.ZERO) },
  'both from ANGLE, and one from headless-gl too': gl => { gl.lineWidth(-1); gl.getParameter(0x1234); gl.blendFunc(0x1234, gl.ZERO) }
}

function pendingErrors (gl) {
  const errors = []
  for (let error = gl.getError(); error !== gl.NO_ERROR && errors.length < 16; error = gl.getError()) {
    errors.push(error)
  }
  return errors.sort((a, b) => a - b)
}

for (const [name, makeErrors] of Object.entries(MAKE_ERRORS)) {
  tape(`pending errors: linkProgram with two pending, ${name}`, function (t) {
    const gl = createContext(1, 1)

    const program = gl.createProgram()
    gl.attachShader(program, compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER))
    gl.attachShader(program, compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER))
    makeErrors(gl)
    gl.linkProgram(program)
    const errors = pendingErrors(gl)
    t.equal(gl.getProgramParameter(program, gl.LINK_STATUS), true, 'the program links')
    t.notEqual(gl.getUniformLocation(program, 'u'), null, 'and has its uniform')
    t.deepEqual(errors, [gl.INVALID_ENUM, gl.INVALID_VALUE], 'getError gives both errors, once each')

    gl.getExtension('STACKGL_destroy_context').destroy()
    t.end()
  })
}

tape('pending errors: validateProgram with two pending', function (t) {
  const gl = createContext(1, 1)

  const program = gl.createProgram()
  gl.attachShader(program, compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER))
  gl.attachShader(program, compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER))
  gl.linkProgram(program)
  MAKE_ERRORS['from headless-gl, then ANGLE'](gl)
  gl.validateProgram(program)
  t.deepEqual(pendingErrors(gl), [gl.INVALID_ENUM, gl.INVALID_VALUE], 'getError gives both errors, once each')

  gl.getExtension('STACKGL_destroy_context').destroy()
  t.end()
})
