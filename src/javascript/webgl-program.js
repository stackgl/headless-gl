const { Linkable } = require('./linkable')
const { gl } = require('./native-gl')
const { checkConstructedByContext } = require('./illegal-constructor')

class WebGLProgram extends Linkable {
  constructor (_, ctx) {
    checkConstructedByContext(ctx)
    super(_)
    this._ctx = ctx
    this._linkCount = 0
    this._linkStatus = false
    this._linkInfoLog = 'not linked'
    // Whether the last link's results are still to be read, which _readLink in webgl-rendering-context.js does.
    this._linkUnread = false
    this._uniforms = []
  }

  _performDelete () {
    const ctx = this._ctx
    delete ctx._programs[this._ | 0]
    gl.deleteProgram.call(ctx, this._ | 0)
  }
}

module.exports = { WebGLProgram }
