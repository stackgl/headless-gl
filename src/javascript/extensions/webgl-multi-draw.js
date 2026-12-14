const { gl } = require('../native-gl')
const { guardExtensionMethods } = require('../lost-context')

// WEBGL_multi_draw, for WebGL1 and WebGL2. Each method makes drawcount draws, as that many calls to drawArrays, drawElements, drawArraysInstanced, or drawElementsInstanced would, taking the arguments that vary from lists. A vertex shader with #extension GL_ANGLE_multi_draw reads each draw's index as gl_DrawID.
// Each list is an Int32Array or a sequence of numbers, followed by the offset in it of the value for the first draw. ANGLE checks the mode, the type, and each draw, as it does for the single draws.
class WebGLMultiDraw {
  constructor (ctx) {
    this._ctx = ctx
  }

  multiDrawArraysWEBGL (mode, firstsList, firstsOffset, countsList, countsOffset, drawcount) {
    drawcount |= 0
    const lists = this._getLists('multiDrawArraysWEBGL', drawcount, [firstsList, firstsOffset, countsList, countsOffset])
    if (lists) {
      gl.multiDrawArraysANGLE.call(this._ctx, mode | 0, lists[0], lists[1], lists[2], lists[3], drawcount)
    }
  }

  multiDrawElementsWEBGL (mode, countsList, countsOffset, type, offsetsList, offsetsOffset, drawcount) {
    drawcount |= 0
    const lists = this._getLists('multiDrawElementsWEBGL', drawcount, [countsList, countsOffset, offsetsList, offsetsOffset])
    if (lists) {
      gl.multiDrawElementsANGLE.call(this._ctx, mode | 0, lists[0], lists[1], type | 0, lists[2], lists[3], drawcount)
    }
  }

  multiDrawArraysInstancedWEBGL (mode, firstsList, firstsOffset, countsList, countsOffset, instanceCountsList, instanceCountsOffset, drawcount) {
    drawcount |= 0
    const lists = this._getLists('multiDrawArraysInstancedWEBGL', drawcount, [firstsList, firstsOffset, countsList, countsOffset, instanceCountsList, instanceCountsOffset])
    if (lists) {
      gl.multiDrawArraysInstancedANGLE.call(this._ctx, mode | 0, lists[0], lists[1], lists[2], lists[3], lists[4], lists[5], drawcount)
    }
  }

  multiDrawElementsInstancedWEBGL (mode, countsList, countsOffset, type, offsetsList, offsetsOffset, instanceCountsList, instanceCountsOffset, drawcount) {
    drawcount |= 0
    const lists = this._getLists('multiDrawElementsInstancedWEBGL', drawcount, [countsList, countsOffset, offsetsList, offsetsOffset, instanceCountsList, instanceCountsOffset])
    if (lists) {
      gl.multiDrawElementsInstancedANGLE.call(this._ctx, mode | 0, lists[0], lists[1], type | 0, lists[2], lists[3], lists[4], lists[5], drawcount)
    }
  }

  // Converts each list to an Int32Array, throwing a TypeError for one that isn't a sequence, and each offset as WebIDL's unsigned long long does. Then, as browsers do, sets INVALID_VALUE for a negative drawcount, and INVALID_OPERATION for a list without drawcount values from its offset.
  // Returns the lists, each followed by its offset, or null after setting the error.
  _getLists (name, drawcount, listsAndOffsets) {
    const ctx = this._ctx
    for (let i = 0; i < listsAndOffsets.length; i += 2) {
      listsAndOffsets[i] = ctx._toTypedArray(listsAndOffsets[i], Int32Array, name)
      // Out of range, WebIDL wraps an offset modulo 2^64, which makes a negative one too large for any list.
      const offset = Math.trunc(listsAndOffsets[i + 1])
      listsAndOffsets[i + 1] = Number.isFinite(offset) ? offset % 2 ** 64 : 0
    }
    if (drawcount < 0) {
      ctx.setError(ctx.INVALID_VALUE)
      return null
    }
    for (let i = 0; i < listsAndOffsets.length; i += 2) {
      const offset = listsAndOffsets[i + 1]
      if (offset < 0 || listsAndOffsets[i].length - offset < drawcount) {
        ctx.setError(ctx.INVALID_OPERATION)
        return null
      }
    }
    return listsAndOffsets
  }
}

function getWebGLMultiDraw (context) {
  let result = null
  const exts = context.getSupportedExtensions()

  if (exts && exts.indexOf('WEBGL_multi_draw') >= 0) {
    result = new WebGLMultiDraw(context)
  }

  return result
}

guardExtensionMethods(WebGLMultiDraw, '_ctx')

module.exports = { getWebGLMultiDraw, WebGLMultiDraw }
