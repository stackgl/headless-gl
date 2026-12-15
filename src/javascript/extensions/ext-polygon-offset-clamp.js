const { gl } = require('../native-gl')
const { guardExtensionMethods } = require('../lost-context')

// EXT_polygon_offset_clamp, for WebGL1 and WebGL2. polygonOffsetClampEXT is polygonOffset with a limit on the offset, so that a steep polygon's offset doesn't grow without end, as with shadow maps: at most clamp when clamp is positive, and at least clamp when it's negative. 0 and NaN don't limit it.
// getParameter reads the limit back as POLYGON_OFFSET_CLAMP_EXT once the extension is enabled, and sets INVALID_ENUM for it before then.
class EXTPolygonOffsetClamp {
  constructor (ctx) {
    this.POLYGON_OFFSET_CLAMP_EXT = 0x8E1B

    this._ctx = ctx
  }

  polygonOffsetClampEXT (factor, units, clamp) {
    gl.polygonOffsetClampEXT.call(this._ctx, +factor, +units, +clamp)
  }
}

function getEXTPolygonOffsetClamp (context) {
  let result = null
  const exts = context.getSupportedExtensions()

  if (exts && exts.indexOf('EXT_polygon_offset_clamp') >= 0) {
    result = new EXTPolygonOffsetClamp(context)
  }

  return result
}

guardExtensionMethods(EXTPolygonOffsetClamp, '_ctx')

module.exports = { getEXTPolygonOffsetClamp, EXTPolygonOffsetClamp }
