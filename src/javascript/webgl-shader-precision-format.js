const { checkConstructedByContext } = require('./illegal-constructor')

class WebGLShaderPrecisionFormat {
  constructor (_, ctx) {
    checkConstructedByContext(ctx)
    this.rangeMin = _.rangeMin
    this.rangeMax = _.rangeMax
    this.precision = _.precision
  }
}

module.exports = { WebGLShaderPrecisionFormat }
