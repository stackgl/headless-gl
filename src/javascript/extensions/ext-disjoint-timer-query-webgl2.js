const { gl } = require('../native-gl')
const { guardExtensionMethods } = require('../lost-context')
const { WebGLQuery } = require('../webgl-query')

const QUERY_COUNTER_BITS_EXT = 0x8864
const TIMESTAMP_EXT = 0x8E28

// EXT_disjoint_timer_query_webgl2, for WebGL2: GPU timing. Once it's enabled, beginQuery and endQuery take TIME_ELAPSED_EXT, whose result is the nanoseconds the GPU spent on the commands between them, and queryCounterEXT records the GPU's time in a query, where the backend has timestamps. Where it doesn't, as with Metal, getQuery(TIMESTAMP_EXT, QUERY_COUNTER_BITS_EXT) is 0.
// getParameter gives TIMESTAMP_EXT, and GPU_DISJOINT_EXT, which is true when something, such as the GPU changing its clock speed, has made timings unreliable since it was last read. As with WebGL2's other queries, results are available as soon as the GPU has them, where browsers wait until control returns to the event loop.
class EXTDisjointTimerQueryWebGL2 {
  constructor (ctx) {
    this.QUERY_COUNTER_BITS_EXT = QUERY_COUNTER_BITS_EXT
    this.TIME_ELAPSED_EXT = 0x88BF
    this.TIMESTAMP_EXT = TIMESTAMP_EXT
    this.GPU_DISJOINT_EXT = 0x8FBB

    this._ctx = ctx
  }

  queryCounterEXT (query, target) {
    if (this._ctx._checkObjectArgument(query, WebGLQuery, 'queryCounterEXT(WebGLQuery, GLenum)')) {
      gl.queryCounterEXT.call(this._ctx, query._, target | 0)
      query._flushed = false
    }
  }
}

function getEXTDisjointTimerQueryWebGL2 (context) {
  let result = null
  const exts = context.getSupportedExtensions()

  if (exts && exts.indexOf('EXT_disjoint_timer_query_webgl2') >= 0) {
    result = new EXTDisjointTimerQueryWebGL2(context)
  }

  return result
}

guardExtensionMethods(EXTDisjointTimerQueryWebGL2, '_ctx')

module.exports = { getEXTDisjointTimerQueryWebGL2, EXTDisjointTimerQueryWebGL2, QUERY_COUNTER_BITS_EXT, TIMESTAMP_EXT }
