const { checkConstructedByContext } = require('./illegal-constructor')

class WebGLSampler {
  constructor (_, ctx) {
    checkConstructedByContext(ctx)
    this._ = _
    this._ctx = ctx
  }
}

module.exports = { WebGLSampler }
