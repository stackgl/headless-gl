// destroy is bound, so it can be called on its own. currentContext gives the context the wrapper has now, the live one or the lost one: unlike the spec's extensions, this one stays enabled through a loss and works on the restored context, as WEBGL_lose_context does, so code that keeps it from when it created the context can still destroy that context, as a browser's canvas can be disposed of after a loss. On a lost context, it stops the context from being restored.
class STACKGLDestroyContext {
  constructor (currentContext) {
    this.destroy = () => currentContext().destroy()
  }
}

function getSTACKGLDestroyContext (currentContext) {
  return new STACKGLDestroyContext(currentContext)
}

module.exports = { getSTACKGLDestroyContext, STACKGLDestroyContext }
