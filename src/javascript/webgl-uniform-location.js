const { checkConstructedByContext } = require('./illegal-constructor')

class WebGLUniformLocation {
  constructor (_, program, info) {
    checkConstructedByContext(program && program._ctx)
    this._ = _
    this._program = program
    this._linkCount = program._linkCount
    this._activeInfo = info
    this._array = null
  }
}

module.exports = { WebGLUniformLocation }
