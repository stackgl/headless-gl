// WEBGL_lose_context, which loses the context, as a GPU reset would, and restores it. currentContext gives the context the wrapper has now, the live one or the lost one, since the extension stays enabled through a loss, as the spec says, and works on the restored context.
class WebGLLoseContext {
  constructor (currentContext) {
    this._currentContext = currentContext
  }

  loseContext () {
    this._currentContext()._loseContext()
  }

  restoreContext () {
    this._currentContext()._restoreContext()
  }
}

module.exports = { WebGLLoseContext }
