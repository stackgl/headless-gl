const { checkConstructedByContext } = require('./illegal-constructor')

class WebGLTransformFeedback {
  constructor (_, ctx) {
    checkConstructedByContext(ctx)
    this._ = _
    this._ctx = ctx
    // The buffers bound to its indexed TRANSFORM_FEEDBACK_BUFFER points, which it keeps while it isn't bound, even once they're deleted.
    this._buffers = []
  }
}

module.exports = { WebGLTransformFeedback }
