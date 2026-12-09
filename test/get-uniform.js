'use strict'

const tape = require('tape')
const createContext = require('../index')
const drawPixel = require('./util/draw-pixel')

// A float holds an integer exactly only up to 2^24, so these check that getUniform reads integer uniforms as integers.
tape('getUniform: WebGL1 returns int uniforms above 2^24 exactly', function (t) {
  const gl = createContext(1, 1)

  drawPixel(gl, `precision highp float;
precision highp int;
uniform int i;
uniform ivec2 iv;
void main() {
  gl_FragColor = vec4(i, iv, 1.0);
}`, program => {
    const i = gl.getUniformLocation(program, 'i')
    const iv = gl.getUniformLocation(program, 'iv')
    gl.uniform1i(i, 16777217)
    gl.uniform2i(iv, -16777217, 2147483647)
    t.equal(gl.getUniform(program, i), 16777217, 'int')
    t.deepEqual(gl.getUniform(program, iv), new Int32Array([-16777217, 2147483647]), 'ivec2')
  })

  gl.getExtension('STACKGL_destroy_context').destroy()
  t.end()
})

tape('getUniform: WebGL2 returns int and uint uniforms above 2^24 exactly', function (t) {
  const gl = createContext(1, 1, {}, { contextType: 'webgl2' })

  drawPixel(gl, `#version 300 es
precision highp float;
precision highp int;
uniform ivec2 iv;
uniform uint u;
uniform uvec2 uv;
out vec4 color;
void main() {
  color = vec4(iv, u, uv.x + uv.y);
}`, program => {
    const iv = gl.getUniformLocation(program, 'iv')
    const u = gl.getUniformLocation(program, 'u')
    const uv = gl.getUniformLocation(program, 'uv')
    gl.uniform2i(iv, -16777217, 2147483647)
    gl.uniform1ui(u, 4294967295)
    gl.uniform2ui(uv, 16777217, 4294967294)
    t.deepEqual(gl.getUniform(program, iv), new Int32Array([-16777217, 2147483647]), 'ivec2')
    t.equal(gl.getUniform(program, u), 4294967295, 'uint')
    t.deepEqual(gl.getUniform(program, uv), new Uint32Array([16777217, 4294967294]), 'uvec2')
  })

  gl.getExtension('STACKGL_destroy_context').destroy()
  t.end()
})
