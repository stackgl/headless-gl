'use strict'

const tape = require('tape')
const createContext = require('../index')
const { gl: nativeGL } = require('../src/javascript/native-gl')

const SIZE = 16

// Whether this backend multisamples. Where it can't, a context draws without antialiasing, and says so, so the tests of antialiasing itself are skipped.
function canMultisample (contextType) {
  const gl = createContext(1, 1, {}, { contextType })
  const antialias = gl.getContextAttributes().antialias
  gl.getExtension('STACKGL_destroy_context').destroy()
  return antialias
}
const MULTISAMPLES = { webgl: canMultisample('webgl'), webgl2: canMultisample('webgl2') }
const NO_MULTISAMPLING = 'this backend can\'t multisample'

function destroy (gl) {
  gl.getExtension('STACKGL_destroy_context').destroy()
}

// A program that draws a flat color at a depth, with buffers for two triangles: one over the lower-left half of the default framebuffer, whose long edge runs corner to corner, and one over all of it.
function setup (gl) {
  const vs = gl.createShader(gl.VERTEX_SHADER)
  gl.shaderSource(vs, 'attribute vec2 p; uniform float z; void main() { gl_Position = vec4(p, z, 1.0); }')
  gl.compileShader(vs)
  const fs = gl.createShader(gl.FRAGMENT_SHADER)
  gl.shaderSource(fs, 'precision mediump float; uniform vec4 color; void main() { gl_FragColor = color; }')
  gl.compileShader(fs)
  const program = gl.createProgram()
  gl.attachShader(program, vs)
  gl.attachShader(program, fs)
  gl.bindAttribLocation(program, 0, 'p')
  gl.linkProgram(program)
  gl.useProgram(program)
  const buffer = vertices => {
    const b = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, b)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW)
    return b
  }
  const half = buffer([-1, -1, 1, -1, -1, 1])
  const whole = buffer([-1, -1, 3, -1, -1, 3])
  gl.enableVertexAttribArray(0)
  const use = (triangle, color, z = 0) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, triangle)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.uniform4fv(gl.getUniformLocation(program, 'color'), color)
    gl.uniform1f(gl.getUniformLocation(program, 'z'), z)
  }
  const draw = (triangle, color, z = 0) => {
    use(triangle, color, z)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  return { half, whole, use, draw }
}

// Draws a white triangle over the lower-left half of the default framebuffer, on black. With antialiasing, each row has one partly covered pixel along its long edge.
function drawDiagonal (gl) {
  const scene = setup(gl)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
  gl.clearColor(0, 0, 0, 1)
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT)
  scene.draw(scene.half, [1, 1, 1, 1])
  return scene
}

// The color of one pixel of what read gives.
function pixel (pixels, x, y, width = SIZE) {
  return Array.from(pixels.slice((y * width + x) * 4, (y * width + x) * 4 + 4))
}

function read (gl, width = gl.drawingBufferWidth, height = gl.drawingBufferHeight) {
  const pixels = new Uint8Array(width * height * 4)
  gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
  return pixels
}

// The number of partly covered pixels, whose red is neither 0 nor 255.
function partlyCovered (pixels) {
  let count = 0
  for (let i = 0; i < pixels.length; i += 4) {
    count += pixels[i] > 0 && pixels[i] < 255
  }
  return count
}

// Reads a texture through a framebuffer of its own.
function readTexture (gl, texture) {
  const framebuffer = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
  const pixels = read(gl, SIZE, SIZE)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  return pixels
}

for (const contextType of ['webgl', 'webgl2']) {
  tape(`antialias: ${contextType} antialiases the default framebuffer by default, and not with antialias false`, function (t) {
    const gl = createContext(SIZE, SIZE, {}, { contextType })
    if (MULTISAMPLES[contextType]) {
      t.equal(gl.getContextAttributes().antialias, true, 'getContextAttributes says antialias is true')
      t.equal(gl.getParameter(gl.SAMPLES), 4, 'SAMPLES is 4')
      t.equal(gl.getParameter(gl.SAMPLE_BUFFERS), 1, 'SAMPLE_BUFFERS is 1')
      drawDiagonal(gl)
      t.equal(partlyCovered(read(gl)), SIZE, 'readPixels gives one partly covered pixel in each row along the edge')
    } else {
      t.equal(gl.getParameter(gl.SAMPLES), 0, 'where the backend can\'t multisample, SAMPLES is 0, as getContextAttributes says')
    }
    t.equal(gl.getError(), gl.NO_ERROR, 'with no errors')
    destroy(gl)

    const aliased = createContext(SIZE, SIZE, { antialias: false }, { contextType })
    t.equal(aliased.getContextAttributes().antialias, false, 'with antialias false, getContextAttributes says so')
    t.equal(aliased.getParameter(aliased.SAMPLES), 0, 'SAMPLES is 0')
    drawDiagonal(aliased)
    t.equal(partlyCovered(read(aliased)), 0, 'and no pixel is partly covered')
    destroy(aliased)
    t.end()
  })

  tape(`antialias: ${contextType} reads the default framebuffer resolved, however it's read`, { skip: !MULTISAMPLES[contextType] && NO_MULTISAMPLING }, function (t) {
    const gl = createContext(SIZE, SIZE, {}, { contextType })
    drawDiagonal(gl)

    const copied = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, copied)
    gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 0, 0, SIZE, SIZE, 0)
    t.equal(partlyCovered(readTexture(gl, copied)), SIZE, 'copyTexImage2D')

    const subCopied = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, subCopied)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SIZE, SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, SIZE, SIZE)
    t.equal(partlyCovered(readTexture(gl, subCopied)), SIZE, 'copyTexSubImage2D')

    const uploaded = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, uploaded)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, gl.canvas)
    t.equal(partlyCovered(readTexture(gl, uploaded)), SIZE, 'the canvas as a texture\'s source')

    // A blit obeys the scissor test, so resolving the drawing buffer turns it off for the blit.
    gl.enable(gl.SCISSOR_TEST)
    gl.scissor(0, 0, 1, 1)
    t.equal(partlyCovered(read(gl)), SIZE, 'readPixels with a 1x1 scissor enabled')
    t.ok(gl.isEnabled(gl.SCISSOR_TEST), 'which stays enabled')
    gl.disable(gl.SCISSOR_TEST)

    gl.colorMask(false, false, false, false)
    t.equal(partlyCovered(read(gl)), SIZE, 'readPixels with every color masked')
    gl.colorMask(true, true, true, true)

    if (contextType === 'webgl2') {
      gl.enable(gl.RASTERIZER_DISCARD)
      t.equal(partlyCovered(read(gl)), SIZE, 'readPixels with RASTERIZER_DISCARD enabled')
      gl.disable(gl.RASTERIZER_DISCARD)

      const buffer = gl.createBuffer()
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer)
      gl.bufferData(gl.PIXEL_PACK_BUFFER, SIZE * SIZE * 4, gl.STREAM_READ)
      gl.readPixels(0, 0, SIZE, SIZE, gl.RGBA, gl.UNSIGNED_BYTE, 0)
      const packed = new Uint8Array(SIZE * SIZE * 4)
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, packed)
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
      t.equal(partlyCovered(packed), SIZE, 'readPixels into a pixel pack buffer')

      const layers = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, layers)
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, SIZE, SIZE, 2)
      gl.copyTexSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, 1, 0, 0, SIZE, SIZE)
      const framebuffer = gl.createFramebuffer()
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, layers, 0, 1)
      t.equal(partlyCovered(read(gl, SIZE, SIZE)), SIZE, 'copyTexSubImage3D')
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)

      gl.readBuffer(gl.NONE)
      read(gl)
      t.equal(gl.getError(), gl.INVALID_OPERATION, 'readPixels with the read buffer NONE sets INVALID_OPERATION, as in browsers')
      gl.readBuffer(gl.BACK)
    }
    t.equal(gl.getError(), gl.NO_ERROR, 'with no other errors')
    destroy(gl)
    t.end()
  })

  // A read resolves the drawing buffer only when something may have changed it since the last read, so each way of changing it has to count.
  tape(`antialias: ${contextType} reads show every way of drawing into the default framebuffer`, { skip: !MULTISAMPLES[contextType] && NO_MULTISAMPLING }, function (t) {
    const gl = createContext(SIZE, SIZE, {}, { contextType })
    const scene = setup(gl)
    const indices = gl.createBuffer()
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2]), gl.STATIC_DRAW)
    const red = [255, 0, 0, 255]
    const middle = () => pixel(read(gl), SIZE / 2, SIZE / 2)

    const ways = {
      clear: () => {
        gl.clearColor(1, 0, 0, 1)
        gl.clear(gl.COLOR_BUFFER_BIT)
      },
      drawArrays: () => gl.drawArrays(gl.TRIANGLES, 0, 3),
      drawElements: () => gl.drawElements(gl.TRIANGLES, 3, gl.UNSIGNED_SHORT, 0)
    }
    if (contextType === 'webgl2') {
      ways.drawArraysInstanced = () => gl.drawArraysInstanced(gl.TRIANGLES, 0, 3, 1)
      ways.drawElementsInstanced = () => gl.drawElementsInstanced(gl.TRIANGLES, 3, gl.UNSIGNED_SHORT, 0, 1)
      ways.drawRangeElements = () => gl.drawRangeElements(gl.TRIANGLES, 0, 2, 3, gl.UNSIGNED_SHORT, 0)
      ways.clearBufferfv = () => gl.clearBufferfv(gl.COLOR, 0, [1, 0, 0, 1])
    } else {
      const ext = gl.getExtension('ANGLE_instanced_arrays')
      ways.drawArraysInstancedANGLE = () => ext.drawArraysInstancedANGLE(gl.TRIANGLES, 0, 3, 1)
      ways.drawElementsInstancedANGLE = () => ext.drawElementsInstancedANGLE(gl.TRIANGLES, 3, gl.UNSIGNED_SHORT, 0, 1)
    }
    const multiDraw = gl.getExtension('WEBGL_multi_draw')
    if (multiDraw) {
      ways.multiDrawArraysWEBGL = () => multiDraw.multiDrawArraysWEBGL(gl.TRIANGLES, [0], 0, [3], 0, 1)
      ways.multiDrawElementsWEBGL = () => multiDraw.multiDrawElementsWEBGL(gl.TRIANGLES, [3], 0, gl.UNSIGNED_SHORT, [0], 0, 1)
      ways.multiDrawArraysInstancedWEBGL = () => multiDraw.multiDrawArraysInstancedWEBGL(gl.TRIANGLES, [0], 0, [3], 0, [1], 0, 1)
      ways.multiDrawElementsInstancedWEBGL = () => multiDraw.multiDrawElementsInstancedWEBGL(gl.TRIANGLES, [3], 0, gl.UNSIGNED_SHORT, [0], 0, [1], 0, 1)
    }

    for (const [name, change] of Object.entries(ways)) {
      gl.clearColor(0, 0, 0, 1)
      gl.clear(gl.COLOR_BUFFER_BIT)
      t.deepEqual(middle(), [0, 0, 0, 255], `before ${name}, a read gives the cleared drawing buffer`)
      scene.use(scene.whole, [1, 0, 0, 1])
      change()
      t.deepEqual(middle(), red, `and after it, the next read gives what ${name} drew`)
    }

    // Drawing into another framebuffer leaves the drawing buffer as it was.
    const texture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SIZE, SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    const framebuffer = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
    scene.draw(scene.whole, [0, 0, 1, 1])
    t.deepEqual(middle(), [0, 0, 255, 255], 'a draw into another framebuffer shows in reads of it')
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    t.deepEqual(middle(), red, 'but not in reads of the drawing buffer')
    t.equal(gl.getError(), gl.NO_ERROR, 'with no errors')
    destroy(gl)
    t.end()
  })

  tape(`antialias: ${contextType} keeps alpha, depth, and stencil as asked for`, { skip: !MULTISAMPLES[contextType] && NO_MULTISAMPLING }, function (t) {
    const opaque = createContext(SIZE, SIZE, { alpha: false }, { contextType })
    drawDiagonal(opaque)
    const opaquePixels = read(opaque)
    t.equal(partlyCovered(opaquePixels), SIZE, 'without alpha, edges are antialiased')
    t.ok(opaquePixels.every((value, i) => i % 4 !== 3 || value === 255), 'and alpha reads as 1')
    destroy(opaque)

    const gl = createContext(SIZE, SIZE, { stencil: true }, { contextType })
    t.ok(gl.getParameter(gl.DEPTH_BITS) >= 16, 'it has a depth buffer')
    t.equal(gl.getParameter(gl.STENCIL_BITS), 8, 'and 8 stencil bits')
    const scene = drawDiagonal(gl)
    // A white triangle in front hides the lower-left of a red one behind it.
    gl.enable(gl.DEPTH_TEST)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    scene.draw(scene.half, [1, 1, 1, 1], -0.5)
    scene.draw(scene.whole, [1, 0, 0, 1], 0.5)
    let pixels = read(gl)
    t.deepEqual([pixel(pixels, 0, 0), pixel(pixels, SIZE - 1, SIZE - 1)], [[255, 255, 255, 255], [255, 0, 0, 255]], 'depth testing works on the default framebuffer')
    gl.disable(gl.DEPTH_TEST)
    // The lower-left triangle marks the stencil buffer, and green is drawn only where it's marked.
    gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT)
    gl.enable(gl.STENCIL_TEST)
    gl.stencilFunc(gl.ALWAYS, 1, 0xFF)
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE)
    gl.colorMask(false, false, false, false)
    scene.draw(scene.half, [1, 1, 1, 1])
    gl.colorMask(true, true, true, true)
    gl.stencilFunc(gl.EQUAL, 1, 0xFF)
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP)
    scene.draw(scene.whole, [0, 1, 0, 1])
    pixels = read(gl)
    t.deepEqual([pixel(pixels, 0, 0), pixel(pixels, SIZE - 1, SIZE - 1)], [[0, 255, 0, 255], [0, 0, 0, 255]], 'and so does stencil testing')
    t.equal(gl.getError(), gl.NO_ERROR, 'with no errors')
    destroy(gl)
    t.end()
  })

  tape(`antialias: ${contextType} stays antialiased through resizes, and a restored context is too`, { skip: !MULTISAMPLES[contextType] && NO_MULTISAMPLING }, function (t) {
    const gl = createContext(SIZE, SIZE, {}, { contextType })
    gl.canvas.width = SIZE * 2
    gl.canvas.height = SIZE * 2
    drawDiagonal(gl)
    t.equal(partlyCovered(read(gl)), SIZE * 2, 'after the canvas is resized')
    gl.getExtension('STACKGL_resize_drawingbuffer').resize(SIZE, SIZE)
    drawDiagonal(gl)
    t.equal(partlyCovered(read(gl)), SIZE, 'after STACKGL_resize_drawingbuffer resizes it')

    // The context can be restored once its webglcontextlost has been canceled, so after that event.
    const lose = gl.getExtension('WEBGL_lose_context')
    gl.canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault()
      setTimeout(() => lose.restoreContext(), 0)
    })
    gl.canvas.addEventListener('webglcontextrestored', () => {
      t.equal(gl.getContextAttributes().antialias, true, 'a restored context antialiases')
      drawDiagonal(gl)
      t.equal(partlyCovered(read(gl)), SIZE, 'and its edges are antialiased')
      destroy(gl)
      t.end()
    })
    lose.loseContext()
  })

  // A multisampled framebuffer can fail to be complete for want of memory, which can't be made to happen reliably, so the native checkFramebufferStatus reports it incomplete here instead, which only the drawing buffer's allocation calls without going through the context.
  function withIncompleteMultisampling (callback) {
    const checkFramebufferStatus = nativeGL.checkFramebufferStatus
    nativeGL.checkFramebufferStatus = () => nativeGL.FRAMEBUFFER_INCOMPLETE_ATTACHMENT
    try {
      return callback()
    } finally {
      nativeGL.checkFramebufferStatus = checkFramebufferStatus
    }
  }

  tape(`antialias: ${contextType} draws without antialiasing at a size it can't multisample, and antialiases again after a resize`, { skip: !MULTISAMPLES[contextType] && NO_MULTISAMPLING }, function (t) {
    const gl = createContext(SIZE, SIZE, {}, { contextType })
    withIncompleteMultisampling(() => gl.getExtension('STACKGL_resize_drawingbuffer').resize(SIZE, SIZE * 2))
    t.equal(gl.getContextAttributes().antialias, true, 'getContextAttributes still says antialias is true, as it never changes in browsers')
    t.equal(gl.getParameter(gl.SAMPLES), 0, 'while SAMPLES is 0 at that size')
    t.equal(gl.getParameter(gl.DEPTH_BITS), 24, 'and the drawing buffer keeps its depth')
    drawDiagonal(gl)
    t.equal(partlyCovered(read(gl, SIZE, SIZE * 2)), 0, 'and draws without antialiasing')
    gl.getExtension('STACKGL_resize_drawingbuffer').resize(SIZE, SIZE)
    t.equal(gl.getParameter(gl.SAMPLES), 4, 'a resize to a size it can multisample makes SAMPLES 4 again')
    drawDiagonal(gl)
    t.equal(partlyCovered(read(gl)), SIZE, 'and antialiases again')
    t.equal(gl.getError(), gl.NO_ERROR, 'with no errors')
    destroy(gl)

    const never = withIncompleteMultisampling(() => createContext(SIZE, SIZE, {}, { contextType }))
    t.equal(never.getContextAttributes().antialias, false, 'a context that can\'t multisample when it\'s created doesn\'t antialias, and says so')
    never.getExtension('STACKGL_resize_drawingbuffer').resize(SIZE, SIZE * 2)
    t.equal(never.getContextAttributes().antialias, false, 'even after a resize')
    t.equal(never.getParameter(never.SAMPLES), 0, 'and SAMPLES stays 0')
    destroy(never)
    t.end()
  })
}

tape('antialias: an antialiased context and one without it in the same process', { skip: !MULTISAMPLES.webgl && NO_MULTISAMPLING }, function (t) {
  const antialiased = createContext(SIZE, SIZE)
  const aliased = createContext(SIZE, SIZE, { antialias: false })
  for (let i = 0; i < 3; ++i) {
    drawDiagonal(antialiased)
    drawDiagonal(aliased)
    t.deepEqual([partlyCovered(read(antialiased)), partlyCovered(read(aliased))], [SIZE, 0], `draw in turn without affecting each other, round ${i + 1}`)
  }
  destroy(antialiased)
  destroy(aliased)
  t.end()
})

// An antialiased WebGL1 context's drawing buffer needs ANGLE_framebuffer_multisample, ANGLE_framebuffer_blit, and OES_rgb8_rgba8, which ANGLE then lets through in the context, though WebGL1 doesn't have them.
tape('antialias: WebGL1 still rejects what the drawing buffer\'s ANGLE extensions add, as browsers do', function (t) {
  const gl = createContext(SIZE, SIZE)
  const framebuffer = gl.createFramebuffer()
  const renderbuffer = gl.createRenderbuffer()
  gl.bindRenderbuffer(gl.RENDERBUFFER, renderbuffer)
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA4, SIZE, SIZE)
  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SIZE, SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
  for (const [name, target] of [['READ_FRAMEBUFFER', 0x8CA8], ['DRAW_FRAMEBUFFER', 0x8CA9]]) {
    gl.bindFramebuffer(target, framebuffer)
    t.equal(gl.getError(), gl.INVALID_ENUM, `bindFramebuffer(${name})`)
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
    t.equal(gl.checkFramebufferStatus(target), 0, `checkFramebufferStatus(${name}) gives 0`)
    t.equal(gl.getError(), gl.INVALID_ENUM, 'and sets INVALID_ENUM')
    gl.framebufferRenderbuffer(target, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, renderbuffer)
    t.equal(gl.getError(), gl.INVALID_ENUM, `framebufferRenderbuffer(${name})`)
    gl.framebufferTexture2D(target, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
    t.equal(gl.getError(), gl.INVALID_ENUM, `framebufferTexture2D(${name})`)
    t.equal(gl.getFramebufferAttachmentParameter(target, gl.COLOR_ATTACHMENT0, gl.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE), null, `getFramebufferAttachmentParameter(${name}) gives null`)
    t.equal(gl.getError(), gl.INVALID_ENUM, 'and sets INVALID_ENUM')
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }
  for (const [name, pname] of [['MAX_SAMPLES', 0x8D57], ['READ_FRAMEBUFFER_BINDING', 0x8CAA]]) {
    t.equal(gl.getParameter(pname), null, `getParameter(${name}) gives null`)
    t.equal(gl.getError(), gl.INVALID_ENUM, 'and sets INVALID_ENUM')
  }
  for (const [name, format] of [['RGBA8', 0x8058], ['RGB8', 0x8051]]) {
    gl.renderbufferStorage(gl.RENDERBUFFER, format, SIZE, SIZE)
    t.equal(gl.getError(), gl.INVALID_ENUM, `renderbufferStorage(${name})`)
  }
  t.equal(gl.blitFramebuffer, undefined, 'and has no blitFramebuffer')
  t.equal(gl.renderbufferStorageMultisample, undefined, 'or renderbufferStorageMultisample')
  destroy(gl)
  t.end()
})

tape('antialias: WebGL2 blits to and from the antialiased default framebuffer as browsers do', { skip: !MULTISAMPLES.webgl2 && NO_MULTISAMPLING }, function (t) {
  const gl = createContext(SIZE, SIZE, {}, { contextType: 'webgl2' })
  drawDiagonal(gl)
  function target (width, height, format) {
    const texture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, width, height)
    const framebuffer = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    return framebuffer
  }
  function blit (from, to, width = SIZE, height = SIZE) {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from)
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to)
    gl.blitFramebuffer(0, 0, SIZE, SIZE, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST)
    const error = gl.getError()
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    return error
  }
  const resolved = target(SIZE, SIZE, gl.RGBA8)
  t.equal(blit(null, resolved), gl.NO_ERROR, 'a blit from the canvas into a framebuffer of its size and format resolves it')
  gl.bindFramebuffer(gl.FRAMEBUFFER, resolved)
  t.equal(partlyCovered(read(gl, SIZE, SIZE)), SIZE, 'with its edges antialiased')
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  t.equal(blit(null, target(SIZE * 2, SIZE * 2, gl.RGBA8), SIZE * 2, SIZE * 2), gl.INVALID_OPERATION, 'a scaled blit from the canvas sets INVALID_OPERATION')
  t.equal(blit(null, target(SIZE, SIZE, gl.RGBA4)), gl.INVALID_OPERATION, 'and so does a blit from it into another format')
  t.equal(blit(target(SIZE, SIZE, gl.RGBA8), null), gl.INVALID_OPERATION, 'and a blit into it')
  destroy(gl)
  t.end()
})
