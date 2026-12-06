'use strict'

const tape = require('tape')
const createContext = require('../index')
const drawPixel = require('./util/draw-pixel')

const COMPRESSED_RGB_S3TC_DXT1_EXT = 0x83F0

for (const webgl2 of [false, true]) {
  tape(`compressed textures: WebGL${webgl2 ? 2 : 1} without a compressed texture extension`, function (t) {
    const gl = createContext(1, 1, {}, { contextType: webgl2 ? 'webgl2' : 'webgl' })
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())

    const formats = gl.getParameter(gl.COMPRESSED_TEXTURE_FORMATS)
    t.ok(formats instanceof Uint32Array, 'COMPRESSED_TEXTURE_FORMATS is a Uint32Array')
    t.equal(formats.length, 0, 'with no formats')

    gl.compressedTexImage2D(gl.TEXTURE_2D, 0, COMPRESSED_RGB_S3TC_DXT1_EXT, 4, 4, 0, new Uint8Array(8))
    t.equal(gl.getError(), gl.INVALID_ENUM, 'compressedTexImage2D sets INVALID_ENUM for a format that isn\'t enabled')
    gl.compressedTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 4, 4, COMPRESSED_RGB_S3TC_DXT1_EXT, new Uint8Array(8))
    t.notEqual(gl.getError(), gl.NO_ERROR, 'and compressedTexSubImage2D sets an error')

    t.throws(() => gl.compressedTexImage2D(gl.TEXTURE_2D, 0, COMPRESSED_RGB_S3TC_DXT1_EXT, 4, 4, 0, null), TypeError, 'compressedTexImage2D throws a TypeError without data')
    t.throws(() => gl.compressedTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 4, 4, COMPRESSED_RGB_S3TC_DXT1_EXT, [0]), TypeError, 'and compressedTexSubImage2D for an array')

    gl.getExtension('STACKGL_destroy_context').destroy()
    t.end()
  })
}

// Draws the bound texture's color.
function sample (gl) {
  return drawPixel(gl, `precision mediump float;
uniform sampler2D sampler;
void main() {
  gl_FragColor = texture2D(sampler, vec2(0.5));
}`)
}

function createTexture (gl) {
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
}

// 4x4 blocks of one color. A DXT1 block is two RGB565 colors and a 2-bit index per pixel, which picks the first color here.
const DXT1_RED = [0x00, 0xF8, 0x00, 0x00, 0, 0, 0, 0]
const DXT1_BLUE = [0x1F, 0x00, 0x00, 0x00, 0, 0, 0, 0]
// With the first color no greater than the second, index 3 is transparent black in RGBA DXT1.
const DXT1_TRANSPARENT = [0x00, 0x00, 0x00, 0xF8, 0xFF, 0xFF, 0xFF, 0xFF]
// DXT3 adds 4 bits of alpha per pixel before the colors, here 8 of 15.
const DXT3_RED = [0x88, 0x88, 0x88, 0x88, 0x88, 0x88, 0x88, 0x88, ...DXT1_RED]
// DXT5 adds two alpha values and a 3-bit index per pixel, which picks the first, 102.
const DXT5_RED = [102, 0, 0, 0, 0, 0, 0, 0, ...DXT1_RED]

for (const webgl2 of [false, true]) {
  tape(`compressed textures: WebGL${webgl2 ? 2 : 1} WEBGL_compressed_texture_s3tc`, function (t) {
    const gl = createContext(1, 1, {}, { contextType: webgl2 ? 'webgl2' : 'webgl' })
    const ext = gl.getExtension('WEBGL_compressed_texture_s3tc')
    t.ok(ext, 'is available')
    t.deepEqual([...gl.getParameter(gl.COMPRESSED_TEXTURE_FORMATS)].sort(), [0x83F0, 0x83F1, 0x83F2, 0x83F3], 'COMPRESSED_TEXTURE_FORMATS lists its formats')

    const cases = [
      ['COMPRESSED_RGB_S3TC_DXT1_EXT', DXT1_RED, [255, 0, 0, 255]],
      ['COMPRESSED_RGBA_S3TC_DXT1_EXT', DXT1_TRANSPARENT, [0, 0, 0, 0]],
      ['COMPRESSED_RGBA_S3TC_DXT3_EXT', DXT3_RED, [255, 0, 0, 136]],
      ['COMPRESSED_RGBA_S3TC_DXT5_EXT', DXT5_RED, [255, 0, 0, 102]]
    ]
    for (const [format, block, expected] of cases) {
      createTexture(gl)
      gl.compressedTexImage2D(gl.TEXTURE_2D, 0, ext[format], 4, 4, 0, new Uint8Array(block))
      t.deepEqual(sample(gl), expected, format)
    }

    createTexture(gl)
    gl.compressedTexImage2D(gl.TEXTURE_2D, 0, ext.COMPRESSED_RGB_S3TC_DXT1_EXT, 4, 4, 0, new Uint8Array(DXT1_RED))
    gl.compressedTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 4, 4, ext.COMPRESSED_RGB_S3TC_DXT1_EXT, new Uint8Array(DXT1_BLUE))
    t.deepEqual(sample(gl), [0, 0, 255, 255], 'compressedTexSubImage2D replaces a block')
    t.equal(gl.getError(), gl.NO_ERROR, 'no GL errors')

    gl.compressedTexImage2D(gl.TEXTURE_2D, 0, ext.COMPRESSED_RGB_S3TC_DXT1_EXT, 4, 4, 0, new Uint8Array(7))
    t.equal(gl.getError(), gl.INVALID_VALUE, 'data of the wrong size sets INVALID_VALUE')
    gl.bindTexture(gl.TEXTURE_2D, null)
    gl.compressedTexImage2D(gl.TEXTURE_2D, 0, ext.COMPRESSED_RGB_S3TC_DXT1_EXT, 4, 4, 0, new Uint8Array(DXT1_RED))
    t.equal(gl.getError(), gl.INVALID_OPERATION, 'no texture bound sets INVALID_OPERATION')

    if (webgl2) {
      createTexture(gl)
      // A block to skip, then the block to upload.
      gl.compressedTexImage2D(gl.TEXTURE_2D, 0, ext.COMPRESSED_RGB_S3TC_DXT1_EXT, 4, 4, 0, new Uint8Array([...DXT1_RED, ...DXT1_BLUE, 9]), 8, 8)
      t.deepEqual(sample(gl), [0, 0, 255, 255], 'compressedTexImage2D reads srcLengthOverride bytes from srcOffset')
      t.equal(gl.getError(), gl.NO_ERROR, 'and sets no error')
    }

    gl.getExtension('STACKGL_destroy_context').destroy()
    t.end()
  })
}

for (const webgl2 of [false, true]) {
  tape(`compressed textures: WebGL${webgl2 ? 2 : 1} WEBGL_compressed_texture_s3tc_srgb`, function (t) {
    const gl = createContext(1, 1, {}, { contextType: webgl2 ? 'webgl2' : 'webgl' })
    const ext = gl.getExtension('WEBGL_compressed_texture_s3tc_srgb')
    t.ok(ext, 'is available')
    t.deepEqual([...gl.getParameter(gl.COMPRESSED_TEXTURE_FORMATS)].sort(), [0x8C4C, 0x8C4D, 0x8C4E, 0x8C4F], 'COMPRESSED_TEXTURE_FORMATS lists its formats')

    // RGB565 (16, 32, 16), about 130 of 255 in each channel, which sampling turns from sRGB into about 57 to 59 in linear terms.
    const gray = [0x10, 0x84, 0x00, 0x00, 0, 0, 0, 0]
    createTexture(gl)
    gl.compressedTexImage2D(gl.TEXTURE_2D, 0, ext.COMPRESSED_SRGB_S3TC_DXT1_EXT, 4, 4, 0, new Uint8Array(gray))
    const [r, g, b, a] = sample(gl)
    t.ok([r, g, b].every(value => Math.abs(value - 58) <= 3) && a === 255, `COMPRESSED_SRGB_S3TC_DXT1_EXT is decoded from sRGB (got ${[r, g, b, a]})`)

    const formats = [
      ['COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT', DXT1_RED],
      ['COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT', DXT3_RED],
      ['COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT', DXT5_RED]
    ]
    for (const [format, block] of formats) {
      createTexture(gl)
      gl.compressedTexImage2D(gl.TEXTURE_2D, 0, ext[format], 4, 4, 0, new Uint8Array(block))
    }
    t.equal(gl.getError(), gl.NO_ERROR, 'the alpha formats take uploads too')

    gl.getExtension('STACKGL_destroy_context').destroy()
    t.end()
  })
}

// An RGTC block is two values of one channel and a 3-bit index per pixel, which picks the first value here. Signed blocks hold signed bytes.
function rgtcBlock (value) {
  return [value & 0xFF, 0, 0, 0, 0, 0, 0, 0]
}

for (const webgl2 of [false, true]) {
  tape(`compressed textures: WebGL${webgl2 ? 2 : 1} EXT_texture_compression_rgtc`, function (t) {
    const gl = createContext(1, 1, {}, { contextType: webgl2 ? 'webgl2' : 'webgl' })
    const ext = gl.getExtension('EXT_texture_compression_rgtc')
    t.ok(ext, 'is available')
    t.deepEqual([...gl.getParameter(gl.COMPRESSED_TEXTURE_FORMATS)].sort(), [0x8DBB, 0x8DBC, 0x8DBD, 0x8DBE], 'COMPRESSED_TEXTURE_FORMATS lists its formats')

    // Signed values below 0 are clamped to 0 when drawn to the drawing buffer.
    const cases = [
      ['COMPRESSED_RED_RGTC1_EXT', rgtcBlock(102), [102, 0, 0, 255]],
      ['COMPRESSED_SIGNED_RED_RGTC1_EXT', rgtcBlock(127), [255, 0, 0, 255]],
      ['COMPRESSED_RED_GREEN_RGTC2_EXT', [...rgtcBlock(102), ...rgtcBlock(204)], [102, 204, 0, 255]],
      ['COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT', [...rgtcBlock(127), ...rgtcBlock(-127)], [255, 0, 0, 255]]
    ]
    for (const [format, block, expected] of cases) {
      createTexture(gl)
      gl.compressedTexImage2D(gl.TEXTURE_2D, 0, ext[format], 4, 4, 0, new Uint8Array(block))
      t.deepEqual(sample(gl), expected, format)
    }
    t.equal(gl.getError(), gl.NO_ERROR, 'no GL errors')

    gl.getExtension('STACKGL_destroy_context').destroy()
    t.end()
  })
}

// A BC7 block in mode 6, whose two endpoints are 7 bits per channel plus a low bit shared by all four channels, so every channel's value must be odd or every one even. Every pixel's index picks the first endpoint.
function bc7Block (rgba) {
  const bytes = new Uint8Array(16)
  let bit = 0
  const write = (value, count) => {
    for (let i = 0; i < count; i++, bit++) {
      if ((value >> i) & 1) {
        bytes[bit >> 3] |= 1 << (bit & 7)
      }
    }
  }
  // Mode 6 is six 0 bits and a 1.
  write(1 << 6, 7)
  for (const channel of rgba) {
    write(channel >> 1, 7)
    write(channel >> 1, 7)
  }
  write(rgba[0] & 1, 1)
  write(rgba[0] & 1, 1)
  return bytes
}

for (const webgl2 of [false, true]) {
  tape(`compressed textures: WebGL${webgl2 ? 2 : 1} EXT_texture_compression_bptc`, function (t) {
    const gl = createContext(1, 1, {}, { contextType: webgl2 ? 'webgl2' : 'webgl' })
    const ext = gl.getExtension('EXT_texture_compression_bptc')
    // Apple's OpenGL, which ANGLE's OpenGL backend uses on macOS, has no BPTC textures. Metal has them, so the test runs there.
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info')
    if (!ext && process.platform === 'darwin' && /OpenGL/.test(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL))) {
      t.skip('Apple\'s OpenGL has no BPTC textures')
      gl.getExtension('STACKGL_destroy_context').destroy()
      t.end()
      return
    }
    t.ok(ext, 'is available')
    t.deepEqual([...gl.getParameter(gl.COMPRESSED_TEXTURE_FORMATS)].sort(), [0x8E8C, 0x8E8D, 0x8E8E, 0x8E8F], 'COMPRESSED_TEXTURE_FORMATS lists its formats')

    createTexture(gl)
    gl.compressedTexImage2D(gl.TEXTURE_2D, 0, ext.COMPRESSED_RGBA_BPTC_UNORM_EXT, 4, 4, 0, bc7Block([51, 153, 255, 255]))
    t.deepEqual(sample(gl), [51, 153, 255, 255], 'COMPRESSED_RGBA_BPTC_UNORM_EXT')
    for (const format of ['COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT', 'COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT', 'COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT']) {
      createTexture(gl)
      gl.compressedTexImage2D(gl.TEXTURE_2D, 0, ext[format], 4, 4, 0, new Uint8Array(16))
    }
    t.equal(gl.getError(), gl.NO_ERROR, 'the other formats take a block too')

    gl.getExtension('STACKGL_destroy_context').destroy()
    t.end()
  })
}

tape('compressed textures: WebGL2 compressedTexImage3D and compressedTexSubImage3D', function (t) {
  const gl = createContext(1, 1, {}, { contextType: 'webgl2' })
  const ext = gl.getExtension('WEBGL_compressed_texture_s3tc')
  const DXT1 = ext.COMPRESSED_RGB_S3TC_DXT1_EXT

  // Draws layer 1 of the bound 2D array texture.
  function sampleLayer1 () {
    return drawPixel(gl, `#version 300 es
precision mediump float;
precision mediump sampler2DArray;
uniform sampler2DArray sampler;
out vec4 color;
void main() {
  color = texture(sampler, vec3(0.5, 0.5, 1.0));
}`)
  }

  gl.bindTexture(gl.TEXTURE_2D_ARRAY, gl.createTexture())
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  gl.compressedTexImage3D(gl.TEXTURE_2D_ARRAY, 0, DXT1, 4, 4, 2, 0, new Uint8Array([...DXT1_RED, ...DXT1_BLUE]))
  t.deepEqual(sampleLayer1(), [0, 0, 255, 255], 'compressedTexImage3D uploads each layer')
  gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, 1, 4, 4, 1, DXT1, new Uint8Array(DXT1_RED))
  t.deepEqual(sampleLayer1(), [255, 0, 0, 255], 'compressedTexSubImage3D replaces a layer')
  // A block to skip, then the layers to upload.
  gl.compressedTexImage3D(gl.TEXTURE_2D_ARRAY, 0, DXT1, 4, 4, 2, 0, new Uint8Array([9, ...DXT1_RED, ...DXT1_BLUE, 9]), 1, 16)
  t.deepEqual(sampleLayer1(), [0, 0, 255, 255], 'compressedTexImage3D reads srcLengthOverride bytes from srcOffset')
  t.equal(gl.getError(), gl.NO_ERROR, 'no GL errors')

  gl.compressedTexImage3D(gl.TEXTURE_2D_ARRAY, 0, DXT1, 4, 4, 2, 0, new Uint8Array(8))
  t.equal(gl.getError(), gl.INVALID_VALUE, 'data for fewer layers sets INVALID_VALUE')
  // A number where the data goes is WebGL2's image size for an upload from the pixel unpack buffer, so OpenGL ES's arguments never read the data.
  gl.compressedTexImage3D(gl.TEXTURE_2D_ARRAY, 0, DXT1, 4, 4, 1, 0, 8, new Uint8Array(DXT1_RED))
  t.equal(gl.getError(), gl.INVALID_OPERATION, 'OpenGL ES\'s imageSize argument sets INVALID_OPERATION without a pixel unpack buffer')
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, null)
  gl.compressedTexImage3D(gl.TEXTURE_2D_ARRAY, 0, DXT1, 4, 4, 1, 0, new Uint8Array(DXT1_RED))
  t.equal(gl.getError(), gl.INVALID_OPERATION, 'no texture bound sets INVALID_OPERATION')

  gl.getExtension('STACKGL_destroy_context').destroy()
  t.end()
})

tape('compressed textures: WebGL2 uploads from the pixel unpack buffer', function (t) {
  const gl = createContext(1, 1, {}, { contextType: 'webgl2' })
  const ext = gl.getExtension('WEBGL_compressed_texture_s3tc')
  const DXT1 = ext.COMPRESSED_RGB_S3TC_DXT1_EXT

  gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, gl.createBuffer())
  // A block to skip, then a blue and a red block.
  gl.bufferData(gl.PIXEL_UNPACK_BUFFER, new Uint8Array([9, 9, 9, 9, 9, 9, 9, 9, ...DXT1_BLUE, ...DXT1_RED]), gl.STATIC_DRAW)
  // Compressed data isn't flipped, so UNPACK_FLIP_Y_WEBGL doesn't stop the uploads.
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)

  createTexture(gl)
  gl.compressedTexImage2D(gl.TEXTURE_2D, 0, DXT1, 4, 4, 0, 8, 8)
  t.deepEqual(sample(gl), [0, 0, 255, 255], 'compressedTexImage2D reads imageSize bytes from the offset')
  gl.compressedTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 4, 4, DXT1, 8, 16)
  t.deepEqual(sample(gl), [255, 0, 0, 255], 'and so does compressedTexSubImage2D')

  gl.bindTexture(gl.TEXTURE_2D_ARRAY, gl.createTexture())
  gl.compressedTexImage3D(gl.TEXTURE_2D_ARRAY, 0, DXT1, 4, 4, 2, 0, 16, 8)
  gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, 1, 4, 4, 1, DXT1, 8, 8)
  t.equal(gl.getError(), gl.NO_ERROR, 'and compressedTexImage3D and compressedTexSubImage3D, with no GL errors')

  gl.compressedTexImage2D(gl.TEXTURE_2D, 0, DXT1, 4, 4, 0, new Uint8Array(DXT1_RED))
  t.equal(gl.getError(), gl.INVALID_OPERATION, 'an ArrayBufferView with a pixel unpack buffer bound sets INVALID_OPERATION')
  gl.compressedTexImage2D(gl.TEXTURE_2D, 0, DXT1, 4, 4, 0, 8, -8)
  t.equal(gl.getError(), gl.INVALID_VALUE, 'a negative offset sets INVALID_VALUE')
  gl.compressedTexImage2D(gl.TEXTURE_2D, 0, DXT1, 4, 4, 0, 8, 24)
  t.equal(gl.getError(), gl.INVALID_OPERATION, 'data past the end of the buffer sets INVALID_OPERATION')
  gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null)
  gl.compressedTexImage2D(gl.TEXTURE_2D, 0, DXT1, 4, 4, 0, 8, 0)
  t.equal(gl.getError(), gl.INVALID_OPERATION, 'an offset without a pixel unpack buffer sets INVALID_OPERATION')

  gl.getExtension('STACKGL_destroy_context').destroy()
  t.end()
})
