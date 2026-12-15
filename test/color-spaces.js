'use strict'

// Khronos's tests only upload Display P3 images from videos, which headless-gl can't, so these check the conversions against Skia's, which Chrome uses, through @napi-rs/canvas.
const tape = require('tape')
const { createCanvas, loadImage } = require('@napi-rs/canvas')
const createContext = require('../index')

// Display P3's primaries, which sRGB can't show, gray, a color inside sRGB, and one that's half transparent.
const P3_COLORS = [[255, 0, 0, 255], [0, 255, 0, 255], [0, 0, 255, 255], [128, 128, 128, 255], [200, 120, 60, 255], [60, 200, 120, 128]]

// A Display P3 canvas with a pixel of each color, and Skia's conversions of them to sRGB, with 8 bits per channel and as floats.
function p3Canvas () {
  const canvas = createCanvas(P3_COLORS.length, 1)
  const ctx = canvas.getContext('2d', { colorSpace: 'display-p3' })
  const image = ctx.createImageData(P3_COLORS.length, 1, { colorSpace: 'display-p3' })
  image.data.set(P3_COLORS.flat())
  ctx.putImageData(image, 0, 0)
  return {
    canvas,
    image: ctx.getImageData(0, 0, P3_COLORS.length, 1),
    srgb: [...ctx.getImageData(0, 0, P3_COLORS.length, 1, { colorSpace: 'srgb' }).data],
    srgbFloat: [...ctx.getImageData(0, 0, P3_COLORS.length, 1, { colorSpace: 'srgb', pixelFormat: 'rgba-float32' }).data]
  }
}

// Uploads an image source into a new texture with texImage2D and reads it back through a framebuffer, as 8-bit channels, or as floats for a float internal format, which needs EXT_color_buffer_float.
function upload (gl, source, internalFormat = gl.RGBA, type = gl.UNSIGNED_BYTE) {
  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, gl.RGBA, type, source)
  const framebuffer = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
  const float = type !== gl.UNSIGNED_BYTE
  const pixels = float ? new Float32Array(source.width * source.height * 4) : new Uint8Array(source.width * source.height * 4)
  gl.readPixels(0, 0, source.width, source.height, gl.RGBA, float ? gl.FLOAT : gl.UNSIGNED_BYTE, pixels)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  gl.deleteFramebuffer(framebuffer)
  gl.deleteTexture(texture)
  return [...pixels]
}

// Whether each channel is within tolerance of the expected one.
function near (actual, expected, tolerance) {
  return actual.length === expected.length && actual.every((value, i) => Math.abs(value - expected[i]) <= tolerance)
}

// The channels of the opaque colors. Skia's float conversion of the half transparent one starts from the canvas's premultiplied pixels, which hold more of its color than the 8-bit ImageData that headless-gl, like a browser, is given.
function opaque (channels) {
  return channels.slice(0, P3_COLORS.findIndex(([, , , alpha]) => alpha < 255) * 4)
}

tape('color spaces: Display P3 images are converted to sRGB when they\'re uploaded', function (t) {
  const { canvas, image, srgb } = p3Canvas()
  for (const contextType of ['webgl', 'webgl2']) {
    const gl = createContext(P3_COLORS.length, 1, {}, { contextType })
    t.ok(near(upload(gl, image), srgb, 1), `an ImageData whose colorSpace is display-p3, in ${contextType}, as Skia converts it`)
    t.ok(near(upload(gl, { width: image.width, height: image.height, data: image.data, colorSpace: 'display-p3' }), srgb, 1), 'and any image source with that colorSpace')
    t.ok(near(upload(gl, canvas), srgb, 1), 'and a Display P3 canvas')
    t.deepEqual(upload(gl, { width: image.width, height: image.height, data: image.data }), [...image.data], 'but pixels without a colorSpace are taken to be sRGB, as they are')
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE)
    t.ok(near(upload(gl, image), srgb, 1), 'and with UNPACK_COLORSPACE_CONVERSION_WEBGL NONE too, which only leaves images as they are, as in Chrome')
    t.equal(gl.getError(), gl.NO_ERROR, 'no GL errors')
    gl.getExtension('STACKGL_destroy_context').destroy()
  }
  t.end()
})

tape('color spaces: pixels in a plain array are converted as a Uint8Array would hold them', function (t) {
  const gl = createContext(1, 1)
  const pixels = data => ({ width: 1, height: 1, data, colorSpace: 'display-p3' })
  t.deepEqual(upload(gl, pixels([127.5, 300, -1, 255])), upload(gl, pixels(Uint8Array.from([127.5, 300, -1, 255]))), 'with fractions truncated and values outside 0 to 255 wrapped')
  gl.getExtension('STACKGL_destroy_context').destroy()
  t.end()
})

tape('color spaces: an image is converted before UNPACK_PREMULTIPLY_ALPHA_WEBGL premultiplies it', function (t) {
  const { image, srgb } = p3Canvas()
  const gl = createContext(P3_COLORS.length, 1)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
  const premultiplied = srgb.map((value, i) => i % 4 === 3 ? value : Math.floor(value * srgb[i - (i % 4) + 3] / 255))
  t.ok(near(upload(gl, image), premultiplied, 1), 'Skia\'s sRGB colors, premultiplied')
  // Display P3's red at half alpha, whose red in sRGB is over 1 until it's premultiplied.
  const red = createCanvas(1, 1).getContext('2d', { colorSpace: 'display-p3' }).createImageData(1, 1, { colorSpace: 'display-p3' })
  red.data.set([255, 0, 0, 128])
  t.deepEqual(upload(gl, red), [140, 0, 0, 128], 'a color sRGB can\'t show is premultiplied before it\'s clamped, as Chrome gives it')
  gl.getExtension('STACKGL_destroy_context').destroy()
  t.end()
})

tape('color spaces: FLOAT and HALF_FLOAT uploads keep colors sRGB can\'t show, as Chrome\'s do', function (t) {
  const { canvas, image, srgb, srgbFloat } = p3Canvas()
  const gl = createContext(P3_COLORS.length, 1, {}, { contextType: 'webgl2' })
  if (!gl.getExtension('EXT_color_buffer_float')) {
    t.skip('without EXT_color_buffer_float, float textures can\'t be read back')
  } else {
    t.ok(srgbFloat.some(value => value < 0) && srgbFloat.some(value => value > 1), 'Skia gives sRGB values outside 0 to 1 for Display P3\'s primaries')
    t.ok(near(opaque(upload(gl, image, gl.RGBA32F, gl.FLOAT)), opaque(srgbFloat), 0.001), 'and FLOAT uploads keep them')
    t.ok(near(opaque(upload(gl, image, gl.RGBA16F, gl.HALF_FLOAT)), opaque(srgbFloat), 0.002), 'as do HALF_FLOAT ones')
    t.ok(upload(gl, image).every(value => value >= 0 && value <= 255), 'where UNSIGNED_BYTE clamps them')
    t.ok(near(opaque(upload(gl, canvas, gl.RGBA32F, gl.FLOAT)), opaque(srgb).map(value => value / 255), 1 / 255 + 1e-6), 'but from a canvas, they\'re converted with 8 bits per channel, as Chrome converts canvases')
  }
  t.equal(gl.getError(), gl.NO_ERROR, 'no GL errors')
  gl.getExtension('STACKGL_destroy_context').destroy()
  t.end()
})

// An sRGB canvas with a pixel of each color, and Skia's conversions of them to Display P3.
function srgbCanvas () {
  const canvas = createCanvas(P3_COLORS.length, 1)
  const ctx = canvas.getContext('2d')
  const image = ctx.createImageData(P3_COLORS.length, 1)
  image.data.set(P3_COLORS.flat())
  ctx.putImageData(image, 0, 0)
  return {
    canvas,
    image: ctx.getImageData(0, 0, P3_COLORS.length, 1),
    p3: [...ctx.getImageData(0, 0, P3_COLORS.length, 1, { colorSpace: 'display-p3' }).data]
  }
}

tape('color spaces: float ImageData is converted too', function (t) {
  const { srgb, srgbFloat } = p3Canvas()
  const gl = createContext(P3_COLORS.length, 1, {}, { contextType: 'webgl2' })
  const ctx = createCanvas(1, 1).getContext('2d', { colorSpace: 'display-p3' })
  // @napi-rs/canvas only has rgba-float16 where Node has Float16Array.
  for (const pixelFormat of typeof Float16Array === 'function' ? ['rgba-float16', 'rgba-float32'] : ['rgba-float32']) {
    const image = ctx.createImageData(P3_COLORS.length, 1, { colorSpace: 'display-p3', pixelFormat })
    image.data.set(P3_COLORS.flat().map(value => value / 255))
    t.ok(near(upload(gl, image), srgb, 1), `${pixelFormat} ImageData whose colorSpace is display-p3, into UNSIGNED_BYTE, as Skia converts it`)
    if (gl.getExtension('EXT_color_buffer_float')) {
      t.ok(near(opaque(upload(gl, image, gl.RGBA32F, gl.FLOAT)), opaque(srgbFloat), 0.001), 'and into FLOAT, keeping colors sRGB can\'t show')
    }
    gl.unpackColorSpace = 'display-p3'
    t.deepEqual(upload(gl, image), P3_COLORS.flat(), 'and into a Display P3 context as it is')
    gl.unpackColorSpace = 'srgb'
  }
  t.equal(gl.getError(), gl.NO_ERROR, 'no GL errors')
  gl.getExtension('STACKGL_destroy_context').destroy()
  t.end()
})

tape('color spaces: drawingBufferColorSpace and unpackColorSpace', function (t) {
  for (const contextType of ['webgl', 'webgl2']) {
    const gl = createContext(1, 1, {}, { contextType })
    t.deepEqual([gl.drawingBufferColorSpace, gl.unpackColorSpace], ['srgb', 'srgb'], `are srgb at first, in ${contextType}`)
    for (const value of ['srgb-linear', 'display-p3-linear', 'display-p3']) {
      gl.unpackColorSpace = value
      t.equal(gl.unpackColorSpace, value, `and can be ${value}`)
    }
    gl.unpackColorSpace = 'adobe-rgb'
    t.equal(gl.unpackColorSpace, 'display-p3', 'a value that isn\'t a color space is ignored, as WebIDL says')
    for (const value of ['rec2020', 'rec2100-hlg', 'rec2100-pq', 'rec2100-linear']) {
      t.throws(() => { gl.drawingBufferColorSpace = value }, TypeError, `${value}, which Chrome only has behind a flag, throws a TypeError, as in Chrome`)
    }
    t.equal(gl.drawingBufferColorSpace, 'srgb', 'and changes nothing')
    gl.getExtension('STACKGL_destroy_context').destroy()
  }
  t.end()
})

// sRGB's transfer function and its inverse, as the CSS Color spec gives them.
function srgbToLinear (value) {
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
}
function linearToSrgb (value) {
  return value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055
}

tape('color spaces: srgb-linear and display-p3-linear have the same colors without the transfer function', function (t) {
  const { image, srgbFloat } = p3Canvas()
  const gl = createContext(P3_COLORS.length, 1)
  const pixels = colorSpace => ({ width: P3_COLORS.length, height: 1, data: Uint8ClampedArray.from(P3_COLORS.flat()), colorSpace })
  const channels = convert => P3_COLORS.flat().map((value, i) => i % 4 === 3 ? value : Math.round(convert(value / 255) * 255))
  gl.unpackColorSpace = 'srgb-linear'
  t.deepEqual(opaque(upload(gl, pixels('srgb'))), opaque(channels(srgbToLinear)), 'sRGB images are decoded into srgb-linear')
  const linear = srgbFloat.map((value, i) => i % 4 === 3 ? 255 : Math.round(Math.min(Math.max(Math.sign(value) * srgbToLinear(Math.abs(value)), 0), 1) * 255))
  t.ok(near(opaque(upload(gl, image)), opaque(linear), 1), 'and Display P3 ones are converted to it, as Skia\'s sRGB colors decoded')
  gl.unpackColorSpace = 'srgb'
  t.ok(near(opaque(upload(gl, pixels('srgb-linear'))), opaque(channels(linearToSrgb)), 1), 'images in srgb-linear are encoded into srgb')
  gl.unpackColorSpace = 'display-p3'
  t.ok(near(opaque(upload(gl, pixels('display-p3-linear'))), opaque(channels(linearToSrgb)), 1), 'and ones in display-p3-linear into display-p3')

  // A canvas whose drawing buffer holds the colors in srgb-linear.
  const source = createContext(P3_COLORS.length, 1)
  source.drawingBufferColorSpace = 'srgb-linear'
  source.enable(source.SCISSOR_TEST)
  P3_COLORS.forEach(([r, g, b, a], x) => {
    source.scissor(x, 0, 1, 1)
    source.clearColor(r / 255, g / 255, b / 255, a / 255)
    source.clear(source.COLOR_BUFFER_BIT)
  })
  gl.unpackColorSpace = 'srgb'
  t.ok(near(opaque(upload(gl, source.canvas)), opaque(channels(linearToSrgb)), 1), 'a WebGL canvas in srgb-linear is encoded into srgb')
  t.equal(gl.getError(), gl.NO_ERROR, 'no GL errors')
  for (const context of [gl, source]) {
    context.getExtension('STACKGL_destroy_context').destroy()
  }
  t.end()
})

tape('color spaces: changing drawingBufferColorSpace clears the drawing buffer', function (t) {
  const gl = createContext(1, 1)
  const pixel = new Uint8Array(4)
  gl.clearColor(1, 0, 0, 1)
  gl.clear(gl.COLOR_BUFFER_BIT)
  gl.drawingBufferColorSpace = 'srgb'
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
  t.deepEqual([...pixel], [255, 0, 0, 255], 'setting the color space it has keeps it')
  gl.drawingBufferColorSpace = 'display-p3'
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
  t.deepEqual([...pixel], [0, 0, 0, 0], 'another reallocates it, so it\'s cleared, as the WebGL spec says')
  gl.getExtension('STACKGL_destroy_context').destroy()
  t.end()
})

tape('color spaces: with unpackColorSpace display-p3, sRGB images are converted to Display P3', function (t) {
  const { image, p3 } = srgbCanvas()
  const gl = createContext(P3_COLORS.length, 1)
  gl.unpackColorSpace = 'display-p3'
  t.ok(near(upload(gl, image), p3, 1), 'as Skia converts them')
  t.ok(near(upload(gl, { width: image.width, height: image.height, data: image.data }), p3, 1), 'and pixels without a colorSpace')
  const { image: p3Image } = p3Canvas()
  t.deepEqual(upload(gl, p3Image), [...p3Image.data], 'while Display P3 images are uploaded as they are')
  gl.getExtension('STACKGL_destroy_context').destroy()
  t.end()
})

tape('color spaces: with UNPACK_COLORSPACE_CONVERSION_WEBGL NONE, only images are uploaded as they are, as in Chrome', async function (t) {
  const { canvas, image, p3 } = srgbCanvas()
  const gl = createContext(P3_COLORS.length, 1)
  gl.unpackColorSpace = 'display-p3'
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE)
  t.ok(near(upload(gl, image), p3, 1), 'ImageData is converted to unpackColorSpace all the same')
  t.ok(near(upload(gl, canvas), p3, 1), 'and so is a canvas')
  t.deepEqual(upload(gl, { width: image.width, height: image.height, data: image.data }), [...image.data], 'but pixels without a colorSpace, as a decoded image gives them, are uploaded as they are')
  // An image, which headless-gl reads by drawing it on a document's canvas.
  const png = await loadImage(canvas.toBuffer('image/png'))
  global.document = { createElement: () => createCanvas(1, 1) }
  try {
    t.deepEqual(opaque(upload(gl, png)), opaque([...image.data]), 'and so is an image')
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL)
    t.ok(near(opaque(upload(gl, png)), opaque(p3), 1), 'which is converted without NONE')
  } finally {
    delete global.document
  }
  t.equal(gl.getError(), gl.NO_ERROR, 'no GL errors')
  gl.getExtension('STACKGL_destroy_context').destroy()
  t.end()
})

tape('color spaces: a WebGL canvas is uploaded from its drawingBufferColorSpace', function (t) {
  const { srgb } = p3Canvas()
  // A canvas whose drawing buffer holds the Display P3 colors, cleared into it a pixel at a time.
  const source = createContext(P3_COLORS.length, 1)
  source.drawingBufferColorSpace = 'display-p3'
  source.enable(source.SCISSOR_TEST)
  P3_COLORS.forEach(([r, g, b, a], x) => {
    source.scissor(x, 0, 1, 1)
    source.clearColor(r / 255, g / 255, b / 255, a / 255)
    source.clear(source.COLOR_BUFFER_BIT)
  })

  const gl = createContext(P3_COLORS.length, 1)
  t.ok(near(opaque(upload(gl, source.canvas)), opaque(srgb), 1), 'into an sRGB context, its colors are converted to sRGB')
  gl.unpackColorSpace = 'display-p3'
  t.deepEqual(opaque(upload(gl, source.canvas)), opaque(P3_COLORS.flat()), 'and into a Display P3 one, they\'re as drawn')
  for (const context of [gl, source]) {
    context.getExtension('STACKGL_destroy_context').destroy()
  }
  t.end()
})

tape('color spaces: drawingBufferColorSpace and unpackColorSpace stay through a loss and a restore', async function (t) {
  const gl = createContext(P3_COLORS.length, 1)
  const lose = gl.getExtension('WEBGL_lose_context')
  gl.drawingBufferColorSpace = 'display-p3'
  gl.unpackColorSpace = 'display-p3'
  gl.canvas.addEventListener('webglcontextlost', event => event.preventDefault())
  lose.loseContext()
  await new Promise(resolve => setImmediate(resolve))
  t.deepEqual([gl.drawingBufferColorSpace, gl.unpackColorSpace], ['display-p3', 'display-p3'], 'while the context is lost')
  gl.unpackColorSpace = 'srgb'
  const restored = new Promise(resolve => gl.canvas.addEventListener('webglcontextrestored', resolve, { once: true }))
  lose.restoreContext()
  await restored
  t.deepEqual([gl.drawingBufferColorSpace, gl.unpackColorSpace], ['display-p3', 'srgb'], 'and once it\'s restored, with what was set while it was lost')
  const { image, srgb } = p3Canvas()
  t.ok(near(opaque(upload(gl, image)), opaque(srgb), 1), 'which the restored context uploads with')
  gl.getExtension('STACKGL_destroy_context').destroy()
  t.end()
})
