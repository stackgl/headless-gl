'use strict'

const tape = require('tape')
const createContext = require('../index')

tape('vertexAttrib*fv: arrays that are too short and indices out of range', function (t) {
  const gl = createContext(1, 1)
  const outOfRange = gl.getParameter(gl.MAX_VERTEX_ATTRIBS)

  for (let size = 1; size <= 4; size++) {
    const method = `vertexAttrib${size}fv`
    gl[method](0, new Array(size - 1).fill(1))
    t.equal(gl.getError(), gl.INVALID_VALUE, `${method} sets INVALID_VALUE with ${size - 1} values`)
    gl[method](outOfRange, new Array(size).fill(1))
    t.equal(gl.getError(), gl.INVALID_VALUE, `${method} sets INVALID_VALUE with an index out of range`)
  }

  gl.vertexAttrib4fv(1, [1, 2, 3, 4])
  t.deepEqual([...gl.getVertexAttrib(1, gl.CURRENT_VERTEX_ATTRIB)], [1, 2, 3, 4], 'vertexAttrib4fv still sets the attribute')
  t.equal(gl.getError(), gl.NO_ERROR, 'no GL errors')

  gl.getExtension('STACKGL_destroy_context').destroy()
  t.end()
})

tape('deleteBuffer: the attributes that use the buffer keep the rest of their state, with a vertex array object bound or not', function (t) {
  const gl = createContext(1, 1)
  const vertexArrays = gl.getExtension('OES_vertex_array_object')
  for (const vao of [null, vertexArrays.createVertexArrayOES()]) {
    const which = vao ? 'with a vertex array object bound' : 'with the default vertex array object'
    vertexArrays.bindVertexArrayOES(vao)
    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.enableVertexAttribArray(1)
    gl.vertexAttribPointer(1, 3, gl.UNSIGNED_BYTE, true, 12, 4)
    gl.deleteBuffer(buffer)

    t.equal(gl.getVertexAttrib(1, gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING), null, `the attribute loses the buffer, ${which}`)
    t.equal(gl.getVertexAttrib(1, gl.VERTEX_ATTRIB_ARRAY_ENABLED), true, 'and stays enabled')
    t.equal(gl.getVertexAttrib(1, gl.VERTEX_ATTRIB_ARRAY_SIZE), 3, 'and keeps its size')
    t.equal(gl.getVertexAttrib(1, gl.VERTEX_ATTRIB_ARRAY_TYPE), gl.UNSIGNED_BYTE, 'type')
    t.equal(gl.getVertexAttrib(1, gl.VERTEX_ATTRIB_ARRAY_NORMALIZED), true, 'normalization')
    t.equal(gl.getVertexAttrib(1, gl.VERTEX_ATTRIB_ARRAY_STRIDE), 12, 'stride')
    t.equal(gl.getVertexAttribOffset(1, gl.VERTEX_ATTRIB_ARRAY_POINTER), 4, 'and offset')
    gl.disableVertexAttribArray(1)
  }
  t.equal(gl.getError(), gl.NO_ERROR, 'no GL errors')

  gl.getExtension('STACKGL_destroy_context').destroy()
  t.end()
})
