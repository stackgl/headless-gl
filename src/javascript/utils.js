const { gl } = require('./native-gl')

const { convertColorSpace, isFloatPixels } = require('./color-spaces')
const { WebGLUniformLocation } = require('./webgl-uniform-location')

function checkObject (object) {
  return typeof object === 'object' ||
    (object === undefined)
}

// Whether a value can be an object argument that WebIDL doesn't let be null, which throws a TypeError where checkObject's nullable ones take null and undefined.
function checkNonNullObject (object) {
  return typeof object === 'object' && object !== null
}

// Works around the fact that "instanceof" doesn't work for polyfilled types
function isInstanceOfType (instance, type) {
  return Object.prototype.toString.call(instance) === `[object ${type}]`
}

function checkUniform (program, location) {
  return location instanceof WebGLUniformLocation &&
    location._program === program &&
    location._linkCount === program._linkCount
}

function isTypedArray (data) {
  return isInstanceOfType(data, 'Uint8Array') ||
    isInstanceOfType(data, 'Uint8ClampedArray') ||
    isInstanceOfType(data, 'Int8Array') ||
    isInstanceOfType(data, 'Uint16Array') ||
    isInstanceOfType(data, 'Int16Array') ||
    isInstanceOfType(data, 'Uint32Array') ||
    isInstanceOfType(data, 'Int32Array') ||
    isInstanceOfType(data, 'Float32Array') ||
    isInstanceOfType(data, 'Float64Array')
}

// Don't allow: ", $, `, @, \, ', \0
function isValidString (str) {
  // Remove comments first
  const c = str.replace(/(?:\/\*(?:[\s\S]*?)\*\/)|(?:([\s;])+\/\/(?:.*)$)/gm, '')
  return !(/["$`@\\'\0]/.test(c))
}

function vertexCount (primitive, count) {
  switch (primitive) {
    case gl.TRIANGLES:
      return count - (count % 3)
    case gl.LINES:
      return count - (count % 2)
    case gl.LINE_LOOP:
    case gl.POINTS:
      return count
    case gl.TRIANGLE_FAN:
    case gl.LINE_STRIP:
      if (count < 2) {
        return 0
      }
      return count
    case gl.TRIANGLE_STRIP:
      if (count < 3) {
        return 0
      }
      return count
    default:
      return -1
  }
}

function uniformTypeSize (type) {
  switch (type) {
    case gl.BOOL_VEC4:
    case gl.INT_VEC4:
    case gl.FLOAT_VEC4:
      return 4

    case gl.BOOL_VEC3:
    case gl.INT_VEC3:
    case gl.FLOAT_VEC3:
      return 3

    case gl.BOOL_VEC2:
    case gl.INT_VEC2:
    case gl.FLOAT_VEC2:
      return 2

    case gl.BOOL:
    case gl.INT:
    case gl.FLOAT:
    case gl.SAMPLER_2D:
    case gl.SAMPLER_CUBE:
      return 1

    default:
      return 0
  }
}

function unpackTypedArray (array) {
  return (new Uint8Array(array.buffer)).subarray(
    array.byteOffset,
    array.byteLength + array.byteOffset)
}

// Whether an image source is ImageData-like, with its pixels in a data array. A data property that isn't one isn't pixels: @napi-rs/canvas's canvases have a data method, for example.
function hasPixelData (pixels) {
  return Array.isArray(pixels.data) || ArrayBuffer.isView(pixels.data)
}

function extractImageData (pixels) {
  if (typeof pixels === 'object' && typeof pixels.width !== 'undefined' && typeof pixels.height !== 'undefined') {
    if (hasPixelData(pixels)) {
      return pixels
    }

    let context = null

    if (typeof pixels.getContext === 'function') {
      context = pixels.getContext('2d')
    } else if (typeof pixels.src !== 'undefined' && typeof document === 'object' && typeof document.createElement === 'function') {
      const canvas = document.createElement('canvas')

      if (typeof canvas === 'object' && typeof canvas.getContext === 'function') {
        canvas.width = pixels.width
        canvas.height = pixels.height
        context = canvas.getContext('2d')

        if (context !== null) {
          context.drawImage(pixels, 0, 0)
        }
      }
    }

    if (context !== null) {
      return context.getImageData(0, 0, pixels.width, pixels.height)
    }
  }

  return null
}

// Texture formats and types that aren't WebGL1 constants.
const RED = 0x1903
const RG = 0x8227
const RED_INTEGER = 0x8D94
const RG_INTEGER = 0x8228
const RGB_INTEGER = 0x8D98
const RGBA_INTEGER = 0x8D99
const SRGB_EXT = 0x8C40
const SRGB_ALPHA_EXT = 0x8C42
const HALF_FLOAT = 0x140B
const HALF_FLOAT_OES = 0x8D61
const UNSIGNED_INT_2_10_10_10_REV = 0x8368
const UNSIGNED_INT_10F_11F_11F_REV = 0x8C3B

// The channels of an RGBA image that each format keeps.
const IMAGE_FORMATS = new Map([
  [gl.RGBA, { channels: [0, 1, 2, 3] }],
  [SRGB_ALPHA_EXT, { channels: [0, 1, 2, 3] }],
  [RGBA_INTEGER, { channels: [0, 1, 2, 3] }],
  [gl.RGB, { channels: [0, 1, 2] }],
  [SRGB_EXT, { channels: [0, 1, 2] }],
  [RGB_INTEGER, { channels: [0, 1, 2] }],
  [RG, { channels: [0, 1] }],
  [RG_INTEGER, { channels: [0, 1] }],
  [RED, { channels: [0] }],
  [RED_INTEGER, { channels: [0] }],
  [gl.LUMINANCE, { channels: [0] }],
  [gl.ALPHA, { channels: [3] }],
  [gl.LUMINANCE_ALPHA, { channels: [0, 3] }]
])

const floatBits = new Float32Array(1)
const uintBits = new Uint32Array(floatBits.buffer)

// Rounds to the nearest half float, with ties to even, as Float16Array does. It stands in for Float16Array on Node 22, which doesn't have it, and can go when Node 22 support ends.
function toHalfFloat (value) {
  floatBits[0] = value
  const bits = uintBits[0]
  const sign = (bits >>> 16) & 0x8000
  const exponent = ((bits >>> 23) & 0xff) - 127 + 15
  let mantissa = bits & 0x7fffff
  if (((bits >>> 23) & 0xff) === 0xff) {
    return sign | 0x7c00 | (mantissa !== 0 ? 0x200 : 0)
  }
  if (exponent >= 31) {
    return sign | 0x7c00
  }
  if (exponent < -10) {
    return sign
  }

  // Normal half floats drop 13 bits of the mantissa. Subnormal ones also shift in the implicit leading 1.
  let shift = 13
  let half = (exponent << 10) | (mantissa >>> 13)
  if (exponent <= 0) {
    mantissa |= 0x800000
    shift = 14 - exponent
    half = mantissa >>> shift
  }
  const remainder = mantissa & ((1 << shift) - 1)
  const halfway = 1 << (shift - 1)
  if (remainder > halfway || (remainder === halfway && (half & 1))) {
    half++
  }
  return sign | half
}

// Ports of ANGLE's gl::float32ToFloat11 and gl::float32ToFloat10 from src/common/mathutil.h, which round to the nearest unsigned 11-bit and 10-bit float.
function toFloat11 (value) {
  floatBits[0] = value
  const bits = uintBits[0]
  let abs = bits & 0x7FFFFFFF
  if ((abs & 0x7F800000) === 0x7F800000) {
    if ((abs & 0x7FFFFF) !== 0) {
      return 0x7C0 | (((abs >>> 17) | (abs >>> 11) | (abs >>> 6) | abs) & 0x3F)
    }
    return bits & 0x80000000 ? 0 : 0x7C0
  }
  if (bits & 0x80000000) {
    return 0
  }
  if (abs > 0x477E0000) {
    return 0x7BF
  }
  if (abs < 0x35000080) {
    return 0
  }
  if (abs < 0x38800000) {
    abs = (0x800000 | (abs & 0x7FFFFF)) >>> (113 - (abs >>> 23))
  } else {
    abs = (abs + 0xC8000000) >>> 0
  }
  return ((abs + 0xFFFF + ((abs >>> 17) & 1)) >>> 17) & 0x7FF
}

function toFloat10 (value) {
  floatBits[0] = value
  const bits = uintBits[0]
  let abs = bits & 0x7FFFFFFF
  if ((abs & 0x7F800000) === 0x7F800000) {
    if ((abs & 0x7FFFFF) !== 0) {
      return 0x3E0 | (((abs >>> 18) | (abs >>> 13) | (abs >>> 3) | abs) & 0x1F)
    }
    return bits & 0x80000000 ? 0 : 0x3E0
  }
  if (bits & 0x80000000) {
    return 0
  }
  if (abs > 0x477C0000) {
    return 0x3DF
  }
  if (abs < 0x35800040) {
    return 0
  }
  if (abs < 0x38800000) {
    abs = (0x800000 | (abs & 0x7FFFFF)) >>> (113 - (abs >>> 23))
  } else {
    abs = (abs + 0xC8000000) >>> 0
  }
  return ((abs + 0x1FFFF + ((abs >>> 18) & 1)) >>> 18) & 0x3FF
}

// Half floats are packed by a Float16Array where Node has one, and passed on as a Uint16Array, which HALF_FLOAT data must come in.
const HALF_FLOAT_IMAGE_TYPE = globalThis.Float16Array
  ? { TypedArray: globalThis.Float16Array, float: true, extended: true, packChannel: value => value, view: result => new Uint16Array(result.buffer) }
  : { TypedArray: Uint16Array, float: true, extended: true, packChannel: toHalfFloat }

// How images are converted to each type, either a channel at a time or a pixel at a time. Float types take channels from 0 to 1, and the others from 0 to 255.
// Extended types keep the colors a color space conversion gives outside 0 to 1, as Chrome's FLOAT and HALF_FLOAT uploads do, where the others are clamped.
const IMAGE_TYPES = new Map([
  [gl.UNSIGNED_BYTE, { TypedArray: Uint8Array, packChannel: value => value }],
  [gl.FLOAT, { TypedArray: Float32Array, float: true, extended: true, packChannel: value => value }],
  [HALF_FLOAT, HALF_FLOAT_IMAGE_TYPE],
  [HALF_FLOAT_OES, HALF_FLOAT_IMAGE_TYPE],
  [gl.UNSIGNED_SHORT_5_6_5, { TypedArray: Uint16Array, packPixel: ([r, g, b]) => ((r & 0xF8) << 8) | ((g & 0xFC) << 3) | (b >> 3) }],
  [gl.UNSIGNED_SHORT_4_4_4_4, { TypedArray: Uint16Array, packPixel: ([r, g, b, a]) => ((r & 0xF0) << 8) | ((g & 0xF0) << 4) | (b & 0xF0) | (a >> 4) }],
  [gl.UNSIGNED_SHORT_5_5_5_1, { TypedArray: Uint16Array, packPixel: ([r, g, b, a]) => ((r & 0xF8) << 8) | ((g & 0xF8) << 3) | ((b & 0xF8) >> 2) | (a >> 7) }],
  [UNSIGNED_INT_2_10_10_10_REV, {
    TypedArray: Uint32Array,
    float: true,
    packPixel: ([r, g, b, a]) => (Math.round(r * 1023) | (Math.round(g * 1023) << 10) | (Math.round(b * 1023) << 20) | (Math.round(a * 3) << 30)) >>> 0
  }],
  [UNSIGNED_INT_10F_11F_11F_REV, {
    TypedArray: Uint32Array,
    float: true,
    packPixel: ([r, g, b]) => (toFloat11(r) | (toFloat11(g) << 11) | (toFloat10(b) << 22)) >>> 0
  }]
])

// WebGL2 takes images into integer formats only as UNSIGNED_BYTE, for R8UI, RG8UI, RGB8UI, and RGBA8UI.
const INTEGER_IMAGE_FORMATS = new Set([RED_INTEGER, RG_INTEGER, RGB_INTEGER, RGBA_INTEGER])

// Whether images can be uploaded as this format and type, which convertImagePixels converts them to.
function convertsImagesTo (format, type) {
  return IMAGE_FORMATS.has(format) && IMAGE_TYPES.has(type) && !(INTEGER_IMAGE_FORMATS.has(format) && type !== gl.UNSIGNED_BYTE)
}

// value * 255 / alpha at [alpha << 8 | value], for every alpha from 1 to 255 and 8-bit value, rounded and clamped as a Uint8ClampedArray stores it, and value itself for alpha 0. It's made the first time it's needed.
let unpremultiplyTable = null

// Whether every pixel's alpha is 255, for RGBA pixels with 8 bits per channel taken as 32-bit words, from the AND of all of them: without a branch for each, and four at a time, that takes a quarter of the time a check of each word does.
function allOpaque (words) {
  let a = -1
  let b = -1
  let c = -1
  let d = -1
  const end = words.length & ~3
  for (let i = 0; i < end; i += 4) {
    a &= words[i]
    b &= words[i + 1]
    c &= words[i + 2]
    d &= words[i + 3]
  }
  for (let i = end; i < words.length; i++) {
    a &= words[i]
  }
  return (a & b & c & d) >>> 24 === 255
}

// Divides the colors of premultiplied RGBA pixels with 8 bits per channel by alpha, in place, rounded to the nearest, with ties to even, and at most 255, as a Uint8ClampedArray stores them. Pixels with alpha 0 keep their colors, as in Chrome's canvas uploads, whose CHROMIUM_copy_texture in ANGLE doesn't divide them.
// It takes each pixel as a 32-bit word, which is faster than a byte at a time, with alpha in the top byte, since x64 and arm64, the only CPUs headless-gl's ANGLE is built for, are little-endian.
function unpremultiply (pixels) {
  const words = new Uint32Array(pixels.buffer, pixels.byteOffset, pixels.length >> 2)
  if (allOpaque(words)) {
    return
  }
  if (!unpremultiplyTable) {
    unpremultiplyTable = new Uint8ClampedArray(256 * 256)
    for (let alpha = 0; alpha < 256; alpha++) {
      for (let value = 0; value < 256; value++) {
        unpremultiplyTable[alpha << 8 | value] = alpha === 0 ? value : value * 255 / alpha
      }
    }
  }
  const table = unpremultiplyTable
  for (let i = 0; i < words.length; i++) {
    const word = words[i]
    if (word < 0xff000000) {
      const row = (word >>> 16) & 0xff00
      words[i] = table[row | (word & 0xff)] | (table[row | ((word >>> 8) & 0xff)] << 8) | (table[row | ((word >>> 16) & 0xff)] << 16) | (word & 0xff000000)
    }
  }
}

// Multiplies the colors of RGBA pixels with 8 bits per channel by alpha, in place, rounded to the nearest, as Math.round(color * alpha / 255) gives them. color * alpha / 255 is never halfway between two integers, since 255 is odd, and with t = color * alpha + 128, (t + (t >> 8)) >> 8 is that rounded value for every 8-bit color and alpha, without dividing.
// It takes pixels as words as unpremultiply does, so they must start on a multiple of 4 bytes, as a new array does, and leaves opaque ones as they are.
function premultiply (pixels) {
  const words = new Uint32Array(pixels.buffer, pixels.byteOffset, pixels.length >> 2)
  if (allOpaque(words)) {
    return
  }
  for (let i = 0; i < words.length; i++) {
    const word = words[i]
    if (word < 0xff000000) {
      const alpha = word >>> 24
      const red = (word & 0xff) * alpha + 128
      const green = ((word >>> 8) & 0xff) * alpha + 128
      const blue = ((word >>> 16) & 0xff) * alpha + 128
      words[i] = ((red + (red >> 8)) >> 8) | (((green + (green >> 8)) >> 8) << 8) | (((blue + (blue >> 8)) >> 8) << 16) | (word & 0xff000000)
    }
  }
}

// Converts an image's RGBA pixels to the format and type of a texture upload, as browsers do. The pixels have 8 bits per channel, or are floats from 0 to 1, as float ImageData holds them.
// Their alpha isn't premultiplied, and the top row comes first, unless premultiplied and bottomUp say otherwise, as for a drawing buffer that GL has read. Premultiplied pixels are changed in place.
// It converts them from colorSpace to uploadColorSpace, as the WebGL spec says to first, then premultiplies alpha and flips the rows if asked, and packs the pixels tightly. With clamp, they're converted to 8 bits per channel for every type, as Chrome converts canvases, so FLOAT and HALF_FLOAT only get colors from 0 to 1. Returns null for a format or type that images can't be uploaded as.
function convertImagePixels (pixels, width, height, format, type, { premultiplyAlpha = false, flipY = false, bottomUp = false, premultiplied = false, colorSpace = 'srgb', uploadColorSpace = colorSpace, clamp = false } = {}) {
  if (!convertsImagesTo(format, type)) {
    return null
  }
  const formatInfo = IMAGE_FORMATS.get(format)
  const typeInfo = IMAGE_TYPES.get(type)
  const { channels } = formatInfo
  const { TypedArray, float, extended, packChannel, packPixel, view = result => result } = typeInfo

  // Pixels in a plain array are taken as a Uint8Array takes them, wrapping values outside 0 to 255, and truncating fractions.
  if (Array.isArray(pixels)) {
    pixels = Uint8Array.from(pixels)
  }

  // Rows that come from the bottom are in the order a flipped upload wants.
  if (bottomUp) {
    flipY = !flipY
  }
  // An upload that premultiplies alpha takes premultiplied pixels as they are, colors above alpha too, unless it converts their color space, as Chrome copies a premultiplied drawing buffer.
  if (premultiplied) {
    if (premultiplyAlpha && colorSpace === uploadColorSpace) {
      premultiplyAlpha = false
    } else {
      unpremultiply(pixels)
    }
  }

  // Converting to floats keeps the colors the target can't show until alpha is premultiplied, as Chrome does, and for the extended types.
  if (colorSpace !== uploadColorSpace) {
    pixels = convertColorSpace(pixels, colorSpace, uploadColorSpace, (extended && !clamp) || premultiplyAlpha)
  }
  const floatPixels = isFloatPixels(pixels)
  const keepsRange = extended && !clamp

  // Most uploads from images are RGBA with 8 bits per channel, which only need their rows reordered if they're flipped, and their colors multiplied by alpha if the upload premultiplies them, in the new array, so the image's own pixels stay as they are.
  if (!floatPixels && format === gl.RGBA && type === gl.UNSIGNED_BYTE) {
    if (!flipY && !premultiplyAlpha) {
      return pixels
    }
    const result = new Uint8Array(width * height * 4)
    const rowSize = width * 4
    for (let row = 0; row < height; row++) {
      const sourceRow = flipY ? height - 1 - row : row
      result.set(pixels.subarray(sourceRow * rowSize, (sourceRow + 1) * rowSize), row * rowSize)
    }
    if (premultiplyAlpha) {
      premultiply(result)
    }
    return result
  }

  const result = new TypedArray(width * height * (packPixel ? 1 : channels.length))
  const rgba = [0, 0, 0, 0]
  for (let row = 0; row < height; row++) {
    const sourceRow = flipY ? height - 1 - row : row
    for (let column = 0; column < width; column++) {
      const source = (sourceRow * width + column) * 4
      const alpha = pixels[source + 3]
      for (let channel = 0; channel < 4; channel++) {
        let value = pixels[source + channel]
        if (floatPixels) {
          if (premultiplyAlpha && channel < 3) {
            value *= alpha
          }
          if (!keepsRange) {
            value = Math.min(Math.max(value, 0), 1)
          }
          if (!float) {
            value = Math.round(value * 255)
          }
        } else if (float) {
          value /= 255
          if (premultiplyAlpha && channel < 3) {
            value *= alpha / 255
          }
        } else if (premultiplyAlpha && channel < 3) {
          // Rounded, as Chrome premultiplies ImageData, though Chromium's WebGLImageConversion truncates.
          value = Math.round(value * alpha / 255)
        }
        rgba[channel] = value
      }

      const pixel = row * width + column
      if (packPixel) {
        result[pixel] = packPixel(rgba)
      } else {
        for (let i = 0; i < channels.length; i++) {
          result[pixel * channels.length + i] = packChannel(rgba[channels[i]])
        }
      }
    }
  }
  return view(result)
}

function formatSize (internalFormat) {
  switch (internalFormat) {
    case gl.ALPHA:
    case gl.LUMINANCE:
      return 1
    case gl.LUMINANCE_ALPHA:
      return 2
    case gl.RGB:
      return 3
    case gl.RGBA:
      return 4
  }
  return 0
}

function convertPixels (pixels) {
  return ArrayBuffer.isView(pixels) ? unpackTypedArray(pixels) : null
}

function checkFormat (format) {
  return (
    format === gl.ALPHA ||
    format === gl.LUMINANCE_ALPHA ||
    format === gl.LUMINANCE ||
    format === gl.RGB ||
    format === gl.RGBA)
}

function validCubeTarget (target) {
  return target === gl.TEXTURE_CUBE_MAP_POSITIVE_X ||
    target === gl.TEXTURE_CUBE_MAP_NEGATIVE_X ||
    target === gl.TEXTURE_CUBE_MAP_POSITIVE_Y ||
    target === gl.TEXTURE_CUBE_MAP_NEGATIVE_Y ||
    target === gl.TEXTURE_CUBE_MAP_POSITIVE_Z ||
    target === gl.TEXTURE_CUBE_MAP_NEGATIVE_Z
}

module.exports = {
  checkObject,
  checkNonNullObject,
  isInstanceOfType,
  isTypedArray,
  isValidString,
  vertexCount,
  uniformTypeSize,
  unpackTypedArray,
  extractImageData,
  hasPixelData,
  convertImagePixels,
  convertsImagesTo,
  formatSize,
  checkFormat,
  checkUniform,
  convertPixels,
  validCubeTarget
}
