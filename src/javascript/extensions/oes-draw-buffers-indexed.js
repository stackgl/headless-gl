const { gl } = require('../native-gl')
const { guardExtensionMethods } = require('../lost-context')

// WebGL2's OES_draw_buffers_indexed, which enables blending, and sets the blend equations, the blend functions, and the color mask, for each draw buffer.
// ANGLE checks the targets, the draw buffer indices, and the enums. WebGL's rule against blending with a constant color and a constant alpha together applies to the blend functions here too, as it does to blendFunc and blendFuncSeparate.
class OESDrawBuffersIndexed {
  constructor (ctx) {
    this._ctx = ctx
  }

  enableiOES (target, index) {
    gl.enableiOES.call(this._ctx, target | 0, index >>> 0)
  }

  disableiOES (target, index) {
    gl.disableiOES.call(this._ctx, target | 0, index >>> 0)
  }

  blendEquationiOES (buf, mode) {
    gl.blendEquationiOES.call(this._ctx, buf >>> 0, mode | 0)
  }

  blendEquationSeparateiOES (buf, modeRGB, modeAlpha) {
    gl.blendEquationSeparateiOES.call(this._ctx, buf >>> 0, modeRGB | 0, modeAlpha | 0)
  }

  blendFunciOES (buf, src, dst) {
    src |= 0
    dst |= 0
    if (this._mixesConstants(src, dst)) {
      return
    }
    gl.blendFunciOES.call(this._ctx, buf >>> 0, src, dst)
  }

  blendFuncSeparateiOES (buf, srcRGB, dstRGB, srcAlpha, dstAlpha) {
    srcRGB |= 0
    dstRGB |= 0
    if (this._mixesConstants(srcRGB, dstRGB)) {
      return
    }
    gl.blendFuncSeparateiOES.call(this._ctx, buf >>> 0, srcRGB, dstRGB, srcAlpha | 0, dstAlpha | 0)
  }

  colorMaskiOES (buf, r, g, b, a) {
    gl.colorMaskiOES.call(this._ctx, buf >>> 0, !!r, !!g, !!b, !!a)
  }

  // Sets INVALID_OPERATION, and returns true, for a constant color factor with a constant alpha one.
  _mixesConstants (src, dst) {
    const ctx = this._ctx
    if ((ctx._isConstantColorBlendFunc(src) && ctx._isConstantAlphaBlendFunc(dst)) ||
      (ctx._isConstantColorBlendFunc(dst) && ctx._isConstantAlphaBlendFunc(src))) {
      ctx.setError(ctx.INVALID_OPERATION)
      return true
    }
    return false
  }
}

function getOESDrawBuffersIndexed (context) {
  let result = null
  const exts = context.getSupportedExtensions()

  if (exts && exts.indexOf('OES_draw_buffers_indexed') >= 0) {
    result = new OESDrawBuffersIndexed(context)
  }

  return result
}

guardExtensionMethods(OESDrawBuffersIndexed, '_ctx')

module.exports = { getOESDrawBuffersIndexed, OESDrawBuffersIndexed }
