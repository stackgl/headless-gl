const { checkConstructedByContext } = require('./illegal-constructor')

class WebGLSync {
  constructor (_, ctx) {
    checkConstructedByContext(ctx)
    this._ = _
    this._ctx = ctx
    // Whether checking its status has flushed the commands, which _flushPending explains.
    this._flushed = false
  }
}

module.exports = { WebGLSync }
