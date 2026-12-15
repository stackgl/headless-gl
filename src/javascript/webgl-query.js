const { checkConstructedByContext } = require('./illegal-constructor')

class WebGLQuery {
  constructor (_, ctx) {
    checkConstructedByContext(ctx)
    this._ = _
    this._ctx = ctx
    // GL ties a query to the target of its first beginQuery.
    this._target = 0
    // Whether checking for its result has flushed the commands since it was last used, which _flushPending explains.
    this._flushed = false
  }
}

module.exports = { WebGLQuery }
