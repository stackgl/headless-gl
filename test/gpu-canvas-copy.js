'use strict'

// texImage2D and texSubImage2D copy a WebGL canvas on the GPU, as Chrome does, when its context is on the uploading context's backend, rather than read it back. On a backend that renders on the CPU, reading it back is faster, so it isn't copied there by default: these tests set _gpuCanvasCopies so that it's copied on every backend, and check it against reading it back.
const tape = require('tape')
const createContext = require('../index')
const { unwrapContext } = require('../src/javascript/webgl-rendering-context')

const WIDTH = 7
const HEIGHT = 5

function destroy (gl) {
  gl.getExtension('STACKGL_destroy_context').destroy()
}

// A context whose canvas uploads copy on the GPU, or read back, with whether each upload copied.
function destination (contextType, gpu) {
  const gl = createContext(1, 1, {}, { contextType })
  const ctx = unwrapContext(gl)
  ctx._gpuCanvasCopies = gpu
  const copies = []
  const copyCanvas = ctx._copyCanvas
  ctx._copyCanvas = function (...args) {
    const copied = copyCanvas.apply(this, args)
    copies.push(copied)
    return copied
  }
  return { gl, copies }
}

// A canvas whose pixels are cleared one by one to colors that are valid whether its context premultiplies alpha or not: opaque, transparent black, and translucent colors no brighter than alpha.
function source (attributes = {}, contextType = 'webgl') {
  const gl = createContext(WIDTH, HEIGHT, { antialias: false, ...attributes }, { contextType })
  gl.enable(gl.SCISSOR_TEST)
  for (let i = 0; i < WIDTH * HEIGHT; i++) {
    const v = (i * 37) % 128
    const [r, g, b, a] = [[v, 255 - v, 9, 255], [0, 0, 0, 0], [60, 100, 0, 128], [v / 2, 20, 70, 77], [1, 0, 1, 1]][i % 5]
    gl.scissor(i % WIDTH, Math.floor(i / WIDTH), 1, 1)
    gl.clearColor(r / 255, g / 255, b / 255, a / 255)
    gl.clear(gl.COLOR_BUFFER_BIT)
  }
  gl.disable(gl.SCISSOR_TEST)
  return gl
}

// The pixels of a level of a texture with 8 bits per channel, or of a cube map face, as readPixels reads them through a framebuffer.
function readTexture (gl, texture, width, height, target = gl.TEXTURE_2D) {
  const framebuffer = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, target, texture, 0)
  const pixels = new Uint8Array(width * height * 4)
  gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  gl.deleteFramebuffer(framebuffer)
  return pixels
}

// The largest difference between two sets of pixels, which rounding makes at most 1 where multiplying or dividing by alpha on the GPU, as in Chrome, rounds otherwise than reading back.
function difference (a, b) {
  let max = a.length === b.length ? 0 : Infinity
  for (let i = 0; i < a.length; i++) {
    max = Math.max(max, Math.abs(a[i] - b[i]))
  }
  return max
}

// Uploads src's canvas into a new texture of each destination with upload(gl, texture), and gives the textures' pixels, with what each copy did and the error it left.
function uploadBothWays (contextType, src, upload, read) {
  return [true, false].map(gpu => {
    const { gl, copies } = destination(contextType, gpu)
    const texture = gl.createTexture()
    upload(gl, texture)
    const error = gl.getError()
    const pixels = error ? null : read(gl, texture)
    destroy(gl)
    return { pixels, copies, error }
  })
}

tape('canvas copies: texImage2D and texSubImage2D copy a canvas on the GPU, to the pixels reading it back gives', function (t) {
  for (const contextType of ['webgl', 'webgl2']) {
    for (const attributes of [{}, { premultipliedAlpha: false }, { alpha: false }]) {
      const src = source(attributes)
      for (const flipY of [false, true]) {
        for (const premultiply of [false, true]) {
          const what = `${contextType}, ${JSON.stringify(attributes)}${flipY ? ', flipped' : ''}${premultiply ? ', premultiplied' : ''}`
          const setFlags = gl => {
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flipY)
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiply)
          }
          const [gpu, cpu] = uploadBothWays(contextType, src, (gl, texture) => {
            setFlags(gl)
            gl.bindTexture(gl.TEXTURE_2D, texture)
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src.canvas)
          }, (gl, texture) => readTexture(gl, texture, WIDTH, HEIGHT))
          t.ok(gpu.copies[0] && gpu.error === 0 && difference(gpu.pixels, cpu.pixels) <= 1, `texImage2D: ${what}`)

          const [gpuSub, cpuSub] = uploadBothWays(contextType, src, (gl, texture) => {
            gl.bindTexture(gl.TEXTURE_2D, texture)
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, WIDTH + 2, HEIGHT + 3, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
            setFlags(gl)
            gl.texSubImage2D(gl.TEXTURE_2D, 0, 2, 1, gl.RGBA, gl.UNSIGNED_BYTE, src.canvas)
          }, (gl, texture) => readTexture(gl, texture, WIDTH + 2, HEIGHT + 3))
          t.ok(gpuSub.copies[0] && gpuSub.error === 0 && difference(gpuSub.pixels, cpuSub.pixels) <= 1, `texSubImage2D at an offset: ${what}`)
        }
      }
      destroy(src)
    }
  }
  t.end()
})

tape('canvas copies: WebGL2 copies rectangles that UNPACK_SKIP_PIXELS and UNPACK_SKIP_ROWS give, into sized formats', function (t) {
  const src = source({}, 'webgl2')
  for (const [internalFormat, format] of [['RGBA8', 'RGBA'], ['SRGB8_ALPHA8', 'RGBA'], ['RG8', 'RG'], ['R8', 'RED']]) {
    for (const flipY of [false, true]) {
      const [gpu, cpu] = uploadBothWays('webgl2', src, (gl, texture) => {
        gl.bindTexture(gl.TEXTURE_2D, texture)
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flipY)
        gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 2)
        gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 1)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl[internalFormat], 4, 3, 0, gl[format], gl.UNSIGNED_BYTE, src.canvas)
        gl.texImage2D(gl.TEXTURE_2D, 1, gl[internalFormat], 2, 1, 0, gl[format], gl.UNSIGNED_BYTE, null)
        gl.texSubImage2D(gl.TEXTURE_2D, 1, 0, 0, 2, 1, gl[format], gl.UNSIGNED_BYTE, src.canvas)
      }, (gl, texture) => readTexture(gl, texture, 4, 3))
      t.ok(gpu.copies.every(Boolean) && gpu.copies.length === 2 && gpu.error === 0 && difference(gpu.pixels, cpu.pixels) === 0, `${internalFormat}${flipY ? ', flipped' : ''}`)
    }
  }
  destroy(src)
  t.end()
})

tape('canvas copies: a canvas is copied into the faces of a cube map', function (t) {
  const src = source()
  const faces = ['TEXTURE_CUBE_MAP_POSITIVE_X', 'TEXTURE_CUBE_MAP_NEGATIVE_Y']
  const [gpu, cpu] = uploadBothWays('webgl', src, (gl, texture) => {
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, texture)
    // A cube map's faces are square.
    for (const face of faces) {
      gl.texImage2D(gl[face], 0, gl.RGBA, WIDTH, WIDTH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      gl.texSubImage2D(gl[face], 0, 0, 1, gl.RGBA, gl.UNSIGNED_BYTE, src.canvas)
    }
  }, (gl, texture) => faces.flatMap(face => [...readTexture(gl, texture, WIDTH, WIDTH, gl[face])]))
  t.ok(gpu.copies.length === 2 && gpu.copies.every(Boolean), 'both faces copy')
  t.equal(gpu.error, 0, 'without errors')
  t.equal(difference(gpu.pixels, cpu.pixels), 0, 'to the pixels reading back gives')
  destroy(src)
  t.end()
})

tape('canvas copies: an antialiased drawing buffer is resolved before it\'s copied, each time it\'s drawn into', function (t) {
  const src = createContext(16, 16, {}, { contextType: 'webgl2' })
  const program = src.createProgram()
  for (const [type, code] of [[src.VERTEX_SHADER, 'attribute vec2 p; void main() { gl_Position = vec4(p, 0, 1); }'], [src.FRAGMENT_SHADER, 'precision mediump float; uniform vec4 c; void main() { gl_FragColor = c; }']]) {
    const shader = src.createShader(type)
    src.shaderSource(shader, code)
    src.compileShader(shader)
    src.attachShader(program, shader)
  }
  src.bindAttribLocation(program, 0, 'p')
  src.linkProgram(program)
  src.useProgram(program)
  src.bindBuffer(src.ARRAY_BUFFER, src.createBuffer())
  src.bufferData(src.ARRAY_BUFFER, new Float32Array([-0.9, -0.8, 0.7, -0.6, -0.3, 0.9]), src.STATIC_DRAW)
  src.enableVertexAttribArray(0)
  src.vertexAttribPointer(0, 2, src.FLOAT, false, 0, 0)
  const draw = color => {
    src.uniform4fv(src.getUniformLocation(program, 'c'), color)
    src.clear(src.COLOR_BUFFER_BIT)
    src.drawArrays(src.TRIANGLES, 0, 3)
  }
  for (const color of [[1, 0.5, 0, 1], [0, 0.25, 1, 1]]) {
    const [gpu, cpu] = uploadBothWays('webgl2', src, (gl, texture) => {
      draw(color)
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src.canvas)
    }, (gl, texture) => readTexture(gl, texture, 16, 16))
    const edges = cpu.pixels.filter((value, i) => i % 4 === 3 && value > 0 && value < 255).length
    t.ok(gpu.copies[0] && difference(gpu.pixels, cpu.pixels) <= 1, `the triangle in [${color}], with ${edges} partly covered pixels, copies as it reads back`)
  }
  destroy(src)
  t.end()
})

tape('canvas copies: a color where alpha is 0 stays as it is, copied or read back, as in Chrome', function (t) {
  // A premultiplied drawing buffer can hold one, which dividing by alpha leaves as it is in ANGLE's CHROMIUM_copy_texture, as Chrome copies canvases.
  const src = createContext(1, 1, { antialias: false })
  src.clearColor(128 / 255, 64 / 255, 0, 0)
  src.clear(src.COLOR_BUFFER_BIT)
  const [gpu, cpu] = uploadBothWays('webgl', src, (gl, texture) => {
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src.canvas)
  }, (gl, texture) => [...readTexture(gl, texture, 1, 1)])
  t.deepEqual(gpu.pixels, [128, 64, 0, 0], 'copying keeps it')
  t.deepEqual(cpu.pixels, [128, 64, 0, 0], 'and so does reading back')
  destroy(src)
  t.end()
})

tape('canvas copies: a context copies its own canvas', function (t) {
  const { gl, copies } = destination('webgl', true)
  gl.clearColor(1, 0, 0, 1)
  gl.clear(gl.COLOR_BUFFER_BIT)
  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, gl.canvas)
  t.deepEqual(copies, [true], 'it copies on the GPU')
  t.deepEqual([...readTexture(gl, texture, 1, 1)], [255, 0, 0, 255], 'the texture has the drawing buffer\'s pixels')
  t.equal(gl.getError(), gl.NO_ERROR, 'no GL errors')
  destroy(gl)
  t.end()
})

tape('canvas copies: uploads that copying can\'t do set the errors reading back sets', function (t) {
  const src = source({}, 'webgl2')
  const cases = [
    ['texSubImage2D past the level\'s edge', gl => {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, WIDTH, HEIGHT, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, src.canvas)
    }],
    ['texSubImage2D with a format other than the level\'s', gl => {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, WIDTH, HEIGHT, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGB, gl.UNSIGNED_BYTE, src.canvas)
    }],
    ['texSubImage2D of a level that has no storage', gl => {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, src.canvas)
    }],
    ['a rectangle past the canvas\'s edge', gl => {
      gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 3)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 4, 3, 0, gl.RGBA, gl.UNSIGNED_BYTE, src.canvas)
    }],
    ['a skip without a rectangle', gl => {
      gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 1)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src.canvas)
    }],
    ['a border other than 0', gl => {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 4, 3, 1, gl.RGBA, gl.UNSIGNED_BYTE, src.canvas)
    }],
    ['a pixel unpack buffer bound', gl => {
      gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, gl.createBuffer())
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src.canvas)
    }],
    ['a format and type that don\'t go together', gl => {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.FLOAT, src.canvas)
    }],
    ['a type that images can\'t be uploaded as', gl => {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32UI, gl.RGBA_INTEGER, gl.UNSIGNED_INT, src.canvas)
    }]
  ]
  for (const [what, upload] of cases) {
    const [gpu, cpu] = uploadBothWays('webgl2', src, (gl, texture) => {
      gl.bindTexture(gl.TEXTURE_2D, texture)
      upload(gl)
    }, () => null)
    t.ok(cpu.error !== 0 && gpu.error === cpu.error && !gpu.copies.includes(true), `${what}: ${cpu.error}, and nothing is copied`)
  }

  // WebGL1 has none of WebGL2's types that images can be uploaded as.
  const webgl1Source = source()
  for (const [name, type] of [['HALF_FLOAT', 0x140B], ['UNSIGNED_INT_2_10_10_10_REV', 0x8368], ['UNSIGNED_INT_10F_11F_11F_REV', 0x8C3B]]) {
    const [gpu, cpu] = uploadBothWays('webgl', webgl1Source, (gl, texture) => {
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, WIDTH, HEIGHT, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, type, webgl1Source.canvas)
    }, () => null)
    t.ok(cpu.error !== 0 && gpu.error === cpu.error && !gpu.copies.includes(true), `WebGL1's texSubImage2D with WebGL2's ${name}: ${cpu.error}, and nothing is copied`)
  }
  destroy(webgl1Source)

  const { gl } = destination('webgl2', true)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.bindTexture(gl.TEXTURE_3D, null)
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src.canvas)
  t.equal(gl.getError(), gl.INVALID_OPERATION, 'an error from before a copy stays pending through it')
  t.equal(gl.getError(), gl.NO_ERROR, 'and the copy sets none of its own')
  destroy(gl)
  destroy(src)
  t.end()
})

tape('canvas copies: uploads that can\'t be copied read the canvas back', function (t) {
  const src = source({}, 'webgl2')
  const { gl, copies } = destination('webgl2', true)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())

  gl.unpackColorSpace = 'display-p3'
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src.canvas)
  t.deepEqual(copies.splice(0), [false], 'a canvas in another color space than unpackColorSpace, which reading back converts')
  gl.unpackColorSpace = 'srgb'

  gl.bindTexture(gl.TEXTURE_3D, gl.createTexture())
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA, WIDTH, HEIGHT, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, src.canvas)
  t.deepEqual(copies.splice(0), [], 'texImage3D, which Chrome reads back too')

  const webgl1 = destination('webgl', true)
  webgl1.gl.getExtension('OES_texture_half_float')
  webgl1.gl.bindTexture(webgl1.gl.TEXTURE_2D, webgl1.gl.createTexture())
  webgl1.gl.texImage2D(webgl1.gl.TEXTURE_2D, 0, webgl1.gl.RGBA, webgl1.gl.RGBA, 0x8D61, src.canvas)
  t.deepEqual(webgl1.copies, [false], 'WebGL1\'s HALF_FLOAT_OES, as in Chrome')
  t.equal(webgl1.gl.getError(), webgl1.gl.NO_ERROR, 'which reads back without errors')
  destroy(webgl1.gl)

  src.getExtension('WEBGL_lose_context').loseContext()
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src.canvas)
  t.deepEqual(copies.splice(0), [false], 'a lost canvas, which uploads as transparent black')
  t.deepEqual([...readTexture(gl, gl.getParameter(gl.TEXTURE_BINDING_2D), 1, 1)], [0, 0, 0, 0], 'whose pixels are transparent black')
  t.equal(gl.getError(), gl.NO_ERROR, 'no GL errors')
  destroy(gl)
  destroy(src)
  t.end()
})
