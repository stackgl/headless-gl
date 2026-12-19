const { gl } = require('../native-gl')
const { createdName, guardExtensionMethods } = require('../lost-context')
const { checkConstructedByContext } = require('../illegal-constructor')

// A query object of EXT_disjoint_timer_query, which only its createQueryEXT makes. As in browsers, it isn't a global.
class WebGLTimerQueryEXT {
  constructor (_, ctx) {
    checkConstructedByContext(ctx)
    this._ = _
    this._ctx = ctx
    // GL ties a query to the target of its first beginQueryEXT.
    this._target = 0
    // Whether checking for its result has flushed the commands since it was last used, which _flushPending explains.
    this._flushed = false
  }
}

// EXT_disjoint_timer_query, for WebGL1: GPU timing, with query objects of its own, since WebGL1 has none. beginQueryEXT and endQueryEXT with TIME_ELAPSED_EXT measure the nanoseconds the GPU spent on the commands between them, and queryCounterEXT records the GPU's time in a query, where the backend has timestamps. Where it doesn't, as with Metal, getQueryEXT(TIMESTAMP_EXT, QUERY_COUNTER_BITS_EXT) is 0.
// getParameter gives TIMESTAMP_EXT, and GPU_DISJOINT_EXT, which is true when something, such as the GPU changing its clock speed, has made timings unreliable since it was last read. The methods check their queries as WebGL2's query methods do, and ANGLE checks the rest. Results are available as soon as the GPU has them, where browsers wait until control returns to the event loop.
class EXTDisjointTimerQuery {
  constructor (ctx) {
    this.QUERY_COUNTER_BITS_EXT = 0x8864
    this.CURRENT_QUERY_EXT = 0x8865
    this.QUERY_RESULT_EXT = 0x8866
    this.QUERY_RESULT_AVAILABLE_EXT = 0x8867
    this.TIME_ELAPSED_EXT = 0x88BF
    this.TIMESTAMP_EXT = 0x8E28
    this.GPU_DISJOINT_EXT = 0x8FBB

    this._ctx = ctx
    // The queries by name, for getQueryEXT's CURRENT_QUERY_EXT.
    this._queries = new Map()
  }

  createQueryEXT () {
    const id = gl.createQueryEXT.call(this._ctx)
    const query = new WebGLTimerQueryEXT(createdName(id), this._ctx)
    if (id > 0) this._queries.set(id, query)
    return query
  }

  // GL keeps a deleted query active until its target's query ends, so it's ended here, as deleteQuery does.
  deleteQueryEXT (query) {
    const ctx = this._ctx
    if (ctx._checkDeleteArgument(query, WebGLTimerQueryEXT, 'deleteQueryEXT(WebGLTimerQueryEXT)')) {
      if (query._target && gl.getQueryEXT.call(ctx, query._target, this.CURRENT_QUERY_EXT) === query._) {
        gl.endQueryEXT.call(ctx, query._target)
      }
      this._queries.delete(query._)
      gl.deleteQueryEXT.call(ctx, query._)
      query._ = 0
    }
  }

  isQueryEXT (query) {
    if (!this._ctx._isObject(query, 'isQueryEXT', WebGLTimerQueryEXT)) return false
    return gl.isQueryEXT.call(this._ctx, query._)
  }

  beginQueryEXT (target, query) {
    const ctx = this._ctx
    target |= 0
    if (!ctx._checkObjectArgument(query, WebGLTimerQueryEXT, 'beginQueryEXT(GLenum, WebGLTimerQueryEXT)')) {
      return
    }
    ctx._saveError()
    gl.beginQueryEXT.call(ctx, target, query._)
    const error = ctx.getError()
    ctx._restoreError(error)
    if (error === ctx.NO_ERROR) {
      query._target = target
      query._flushed = false
    }
  }

  endQueryEXT (target) {
    gl.endQueryEXT.call(this._ctx, target | 0)
  }

  queryCounterEXT (query, target) {
    if (this._ctx._checkObjectArgument(query, WebGLTimerQueryEXT, 'queryCounterEXT(WebGLTimerQueryEXT, GLenum)')) {
      gl.queryCounterEXT.call(this._ctx, query._, target | 0)
      query._flushed = false
    }
  }

  getQueryEXT (target, pname) {
    const ctx = this._ctx
    target |= 0
    pname |= 0
    // Timestamp queries are never current, since queryCounterEXT records one at once, so there's none to give, as in Chrome, where ANGLE sets INVALID_ENUM.
    if (target === this.TIMESTAMP_EXT && pname === this.CURRENT_QUERY_EXT) {
      return null
    }
    ctx._saveError()
    const value = gl.getQueryEXT.call(ctx, target, pname)
    const error = ctx.getError()
    ctx._restoreError(error)
    if (error !== ctx.NO_ERROR) {
      return null
    }
    return pname === this.CURRENT_QUERY_EXT ? this._queries.get(value) || null : value
  }

  getQueryObjectEXT (query, pname) {
    const ctx = this._ctx
    pname |= 0
    if (!ctx._checkObjectArgument(query, WebGLTimerQueryEXT, 'getQueryObjectEXT(WebGLTimerQueryEXT, GLenum)')) {
      return null
    }
    ctx._saveError()
    const value = gl.getQueryObjectEXT.call(ctx, query._, pname)
    const error = ctx.getError()
    ctx._restoreError(error)
    if (error !== ctx.NO_ERROR) {
      return null
    }
    if (pname === this.QUERY_RESULT_AVAILABLE_EXT) {
      if (!value) {
        ctx._flushPending(query)
      }
      return !!value
    }
    return value
  }
}

function getEXTDisjointTimerQuery (context) {
  let result = null
  const exts = context.getSupportedExtensions()

  if (exts && exts.indexOf('EXT_disjoint_timer_query') >= 0) {
    result = new EXTDisjointTimerQuery(context)
  }

  return result
}

// Polling getQueryObjectEXT is a check point for a GPU reset, as getQueryParameter is, so that code waiting for a result doesn't wait forever on a context that ANGLE has lost.
guardExtensionMethods(EXTDisjointTimerQuery, '_ctx', { createQueryEXT: WebGLTimerQueryEXT }, ['getQueryObjectEXT'])

module.exports = { getEXTDisjointTimerQuery, EXTDisjointTimerQuery, WebGLTimerQueryEXT }
