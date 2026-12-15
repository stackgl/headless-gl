'use strict'

// Khronos's tests only upload Display P3 images from videos, which headless-gl can't, so these check the conversions against Skia's, which Chrome uses, through @napi-rs/canvas.
const tape = require('tape')
const { createCanvas } = require('@napi-rs/canvas')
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
    t.deepEqual(upload(gl, image), [...image.data], 'with UNPACK_COLORSPACE_CONVERSION_WEBGL NONE, a Display P3 image isn\'t converted')
    t.equal(gl.getError(), gl.NO_ERROR, 'no GL errors')
    gl.getExtension('STACKGL_destroy_context').destroy()
  }
  t.end()
})

tape('color spaces: an image is converted before UNPACK_PREMULTIPLY_ALPHA_WEBGL premultiplies it', function (t) {
  const { image, srgb } = p3Canvas()
  const gl = createContext(P3_COLORS.length, 1)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
  const premultiplied = srgb.map((value, i) => i % 4 === 3 ? value : Math.floor(value * srgb[i - (i % 4) + 3] / 255))
  t.ok(near(upload(gl, image), premultiplied, 1), 'Skia\'s sRGB colors, premultiplied')
  gl.getExtension('STACKGL_destroy_context').destroy()
  t.end()
})

tape('color spaces: FLOAT and HALF_FLOAT uploads keep colors sRGB can\'t show, as Chrome\'s do', function (t) {
  const { image, srgbFloat } = p3Canvas()
  const gl = createContext(P3_COLORS.length, 1, {}, { contextType: 'webgl2' })
  if (!gl.getExtension('EXT_color_buffer_float')) {
    t.skip('without EXT_color_buffer_float, float textures can\'t be read back')
  } else {
    t.ok(srgbFloat.some(value => value < 0) && srgbFloat.some(value => value > 1), 'Skia gives sRGB values outside 0 to 1 for Display P3\'s primaries')
    t.ok(near(opaque(upload(gl, image, gl.RGBA32F, gl.FLOAT)), opaque(srgbFloat), 0.001), 'and FLOAT uploads keep them')
    t.ok(near(opaque(upload(gl, image, gl.RGBA16F, gl.HALF_FLOAT)), opaque(srgbFloat), 0.002), 'as do HALF_FLOAT ones')
    t.ok(upload(gl, image).every(value => value >= 0 && value <= 255), 'where UNSIGNED_BYTE clamps them')
  }
  t.equal(gl.getError(), gl.NO_ERROR, 'no GL errors')
  gl.getExtension('STACKGL_destroy_context').destroy()
  t.end()
})
