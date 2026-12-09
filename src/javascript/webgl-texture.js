const { Linkable } = require('./linkable')
const { gl } = require('./native-gl')
const { checkConstructedByContext } = require('./illegal-constructor')

class WebGLTexture extends Linkable {
  constructor (_, ctx) {
    checkConstructedByContext(ctx)
    super(_)
    this._ctx = ctx
    this._binding = 0
    this._format = 0
    this._type = 0
    this._complete = true
  }

  _performDelete () {
    const ctx = this._ctx
    delete ctx._textures[this._ | 0]
    gl.deleteTexture.call(ctx, this._ | 0)
  }
}

module.exports = { WebGLTexture }
