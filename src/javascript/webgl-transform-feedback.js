const { checkConstructedByContext } = require('./illegal-constructor')

class WebGLTransformFeedback {
  constructor (_, ctx) {
    checkConstructedByContext(ctx)
    this._ = _
    this._ctx = ctx
  }
}

module.exports = { WebGLTransformFeedback }
