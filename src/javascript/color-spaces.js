// Converts image pixels between the color spaces of WebGL's drawingBufferColorSpace and unpackColorSpace, as Chrome does with Skia: it decodes the transfer function, converts the linear colors with a 3x3 matrix, and encodes them again.
// The matrices are Skia's SkNamedGamut ones, which take each color space to XYZ adapted to D50. The transfer function is sRGB's, which Display P3 shares, and the linear color spaces have none.

// The HTML spec's PredefinedColorSpace, all of which Chrome ships.
const COLOR_SPACES = ['srgb', 'srgb-linear', 'display-p3', 'display-p3-linear']
const LINEAR_COLOR_SPACES = new Set(['srgb-linear', 'display-p3-linear'])

// The other values of Chrome's PredefinedColorSpace, which it only has behind flags, so that setting one throws a TypeError there.
const FLAGGED_COLOR_SPACES = ['rec2020', 'rec2100-hlg', 'rec2100-pq', 'rec2100-linear']

// Converts a value set to drawingBufferColorSpace or unpackColorSpace as Chrome does: it gives one of COLOR_SPACES, or undefined for any other string, which WebIDL says to ignore, and throws a TypeError for a value Chrome only has behind a flag, or a Symbol.
function toColorSpace (value) {
  const string = `${value}`
  if (COLOR_SPACES.includes(string)) {
    return string
  }
  if (FLAGGED_COLOR_SPACES.includes(string)) {
    throw new TypeError(`The provided value '${string}' is not a valid enum value of the type PredefinedColorSpace.`)
  }
  return undefined
}

const SRGB_TO_XYZ_D50 = [
  [0x6FA2 / 0x10000, 0x6299 / 0x10000, 0x24A0 / 0x10000],
  [0x38F5 / 0x10000, 0xB785 / 0x10000, 0x0F84 / 0x10000],
  [0x0390 / 0x10000, 0x18DA / 0x10000, 0xB6CF / 0x10000]
]
const DISPLAY_P3_TO_XYZ_D50 = [
  [0.515102, 0.291965, 0.157153],
  [0.241182, 0.692236, 0.0665819],
  [-0.00104941, 0.0418818, 0.784378]
]
const TO_XYZ_D50 = {
  srgb: SRGB_TO_XYZ_D50,
  'srgb-linear': SRGB_TO_XYZ_D50,
  'display-p3': DISPLAY_P3_TO_XYZ_D50,
  'display-p3-linear': DISPLAY_P3_TO_XYZ_D50
}

function multiply (a, b) {
  return a.map(row => [0, 1, 2].map(column => row[0] * b[0][column] + row[1] * b[1][column] + row[2] * b[2][column]))
}

function invert ([[a, b, c], [d, e, f], [g, h, i]]) {
  const determinant = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g)
  return [
    [(e * i - f * h) / determinant, (c * h - b * i) / determinant, (b * f - c * e) / determinant],
    [(f * g - d * i) / determinant, (a * i - c * g) / determinant, (c * d - a * f) / determinant],
    [(d * h - e * g) / determinant, (b * g - a * h) / determinant, (a * e - b * d) / determinant]
  ]
}

// sRGB's transfer function, and its inverse, extended to negative values by symmetry, as Skia extends them.
function decode (value) {
  const magnitude = Math.abs(value)
  const linear = magnitude < 0.04045 ? magnitude / 12.92 : ((magnitude + 0.055) / 1.055) ** 2.4
  return value < 0 ? -linear : linear
}

function encode (value) {
  const magnitude = Math.abs(value)
  const encoded = magnitude < 0.04045 / 12.92 ? magnitude * 12.92 : 1.055 * magnitude ** (1 / 2.4) - 0.055
  return value < 0 ? -encoded : encoded
}

function identity (value) {
  return value
}

// Each 8-bit channel decoded, and 8-bit channels for linear values from 0 to 1 in 65536 steps, which is close enough that rounding is all that differs.
const DECODED = Float64Array.from({ length: 256 }, (_, i) => decode(i / 255))
let encodedBytes = null
function encodeByte (linear) {
  if (!encodedBytes) {
    encodedBytes = Uint8Array.from({ length: 65536 }, (_, i) => Math.round(encode(i / 65535) * 255))
  }
  return encodedBytes[Math.round(Math.min(Math.max(linear, 0), 1) * 65535)]
}

// The same for the linear color spaces.
const LINEAR_DECODED = Float64Array.from({ length: 256 }, (_, i) => i / 255)
function linearByte (linear) {
  return Math.round(Math.min(Math.max(linear, 0), 1) * 255)
}

const matrices = new Map()
function conversionMatrix (from, to) {
  const key = `${from} ${to}`
  if (!matrices.has(key)) {
    matrices.set(key, multiply(invert(TO_XYZ_D50[to]), TO_XYZ_D50[from]))
  }
  return matrices.get(key)
}

// Whether an image's pixels are floats, as float ImageData holds them, rather than 8 bits per channel.
function isFloatPixels (pixels) {
  const tag = Object.prototype.toString.call(pixels)
  return tag === '[object Float32Array]' || tag === '[object Float16Array]'
}

// Converts RGBA pixels, with alpha that isn't premultiplied, from one color space to another. The pixels have 8 bits per channel, or are floats from 0 to 1, as float ImageData holds them.
// With float, or for float pixels, it gives a Float32Array with channels from 0 to 1, or outside that range for colors the target can't show, which Chrome keeps for FLOAT and HALF_FLOAT uploads, and until it premultiplies alpha. Otherwise it gives 8 bits per channel, clamped.
function convertColorSpace (pixels, from, to, float) {
  const [[m00, m01, m02], [m10, m11, m12], [m20, m21, m22]] = conversionMatrix(from, to)
  const floatPixels = isFloatPixels(pixels)
  const decodeFloat = LINEAR_COLOR_SPACES.has(from) ? identity : decode
  const decoded = LINEAR_COLOR_SPACES.has(from) ? LINEAR_DECODED : DECODED
  const encodeFloat = LINEAR_COLOR_SPACES.has(to) ? identity : encode
  const encodeToByte = LINEAR_COLOR_SPACES.has(to) ? linearByte : encodeByte
  const result = float || floatPixels ? new Float32Array(pixels.length) : new Uint8ClampedArray(pixels.length)
  for (let i = 0; i < pixels.length; i += 4) {
    const r = floatPixels ? decodeFloat(pixels[i]) : decoded[pixels[i]]
    const g = floatPixels ? decodeFloat(pixels[i + 1]) : decoded[pixels[i + 1]]
    const b = floatPixels ? decodeFloat(pixels[i + 2]) : decoded[pixels[i + 2]]
    const red = m00 * r + m01 * g + m02 * b
    const green = m10 * r + m11 * g + m12 * b
    const blue = m20 * r + m21 * g + m22 * b
    if (float || floatPixels) {
      result[i] = encodeFloat(red)
      result[i + 1] = encodeFloat(green)
      result[i + 2] = encodeFloat(blue)
      result[i + 3] = floatPixels ? pixels[i + 3] : pixels[i + 3] / 255
    } else {
      result[i] = encodeToByte(red)
      result[i + 1] = encodeToByte(green)
      result[i + 2] = encodeToByte(blue)
      result[i + 3] = pixels[i + 3]
    }
  }
  return result
}

// The color space an image source's pixels are in: an ImageData's colorSpace, as 2D canvases give it, or sRGB for anything else.
function sourceColorSpace (image) {
  return COLOR_SPACES.includes(image.colorSpace) ? image.colorSpace : 'srgb'
}

module.exports = { COLOR_SPACES, convertColorSpace, isFloatPixels, sourceColorSpace, toColorSpace }
