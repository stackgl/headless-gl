const { checkConstructedByContext } = require('./illegal-constructor')

class WebGLSync {
  constructor (_, ctx) {
    checkConstructedByContext(ctx)
    this._ = _
    this._ctx = ctx
  }
}

module.exports = { WebGLSync }
