const { Linkable } = require('./linkable')
const { gl } = require('./native-gl')
const { checkConstructedByContext } = require('./illegal-constructor')

class WebGLBuffer extends Linkable {
  constructor (_, ctx) {
    checkConstructedByContext(ctx)
    super(_)
    this._ctx = ctx
    this._size = 0
    this._elements = new Uint8Array(0)
  }

  // Deletes the buffer's GL name, once. GL can then give the name to a new buffer, so the context only forgets the name if it's still this buffer's.
  _deleteName () {
    if (this._nameDeleted) {
      return
    }
    this._nameDeleted = true
    const ctx = this._ctx
    if (ctx._buffers[this._ | 0] === this) {
      delete ctx._buffers[this._ | 0]
    }
    gl.deleteBuffer.call(ctx, this._ | 0)
  }

  _performDelete () {
    this._deleteName()
  }
}

module.exports = { WebGLBuffer }
