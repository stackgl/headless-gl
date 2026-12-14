const { gl } = require('./native-gl')
const { Linkable } = require('./linkable')
const { checkConstructedByContext } = require('./illegal-constructor')

class WebGLShader extends Linkable {
  constructor (_, ctx, type) {
    checkConstructedByContext(ctx)
    super(_)
    this._type = type
    this._ctx = ctx
    this._source = ''
  }

  _performDelete () {
    const ctx = this._ctx
    delete ctx._shaders[this._ | 0]
    gl.deleteShader.call(ctx, this._ | 0)
  }
}

module.exports = { WebGLShader }
