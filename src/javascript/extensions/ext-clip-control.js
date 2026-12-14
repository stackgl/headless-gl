const { gl } = require('../native-gl')
const { guardExtensionMethods } = require('../lost-context')

// EXT_clip_control, for WebGL1 and WebGL2. It sets where clip space's origin is, at the lower left as in OpenGL or the upper left as in Direct3D, and whether clip space's depth goes from -1 or from 0 to 1, as with a reversed depth buffer.
// ANGLE checks the enums. getParameter reads the state back as CLIP_ORIGIN_EXT and CLIP_DEPTH_MODE_EXT once the extension is enabled, and sets INVALID_ENUM for them before then.
class EXTClipControl {
  constructor (ctx) {
    this.LOWER_LEFT_EXT = 0x8CA1
    this.UPPER_LEFT_EXT = 0x8CA2
    this.NEGATIVE_ONE_TO_ONE_EXT = 0x935E
    this.ZERO_TO_ONE_EXT = 0x935F
    this.CLIP_ORIGIN_EXT = 0x935C
    this.CLIP_DEPTH_MODE_EXT = 0x935D

    this._ctx = ctx
  }

  clipControlEXT (origin, depth) {
    gl.clipControlEXT.call(this._ctx, origin | 0, depth | 0)
  }
}

function getEXTClipControl (context) {
  let result = null
  const exts = context.getSupportedExtensions()

  if (exts && exts.indexOf('EXT_clip_control') >= 0) {
    result = new EXTClipControl(context)
  }

  return result
}

guardExtensionMethods(EXTClipControl, '_ctx')

module.exports = { getEXTClipControl, EXTClipControl }
