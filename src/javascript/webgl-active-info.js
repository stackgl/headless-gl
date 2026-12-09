const { checkConstructedByContext } = require('./illegal-constructor')

class WebGLActiveInfo {
  constructor (_, ctx) {
    checkConstructedByContext(ctx)
    this.size = _.size
    this.type = _.type
    this.name = _.name
  }
}
module.exports = { WebGLActiveInfo }
