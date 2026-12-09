// destroy is bound, so it can be called on its own. As the WebGL spec says of every extension but WEBGL_lose_context, it does nothing once its context is lost, even after WEBGL_lose_context restores it, when getExtension gives the restored context a new one.
class STACKGLDestroyContext {
  constructor (ctx) {
    this.destroy = ctx.destroy.bind(ctx)
  }
}

function getSTACKGLDestroyContext (ctx) {
  return new STACKGLDestroyContext(ctx)
}

module.exports = { getSTACKGLDestroyContext, STACKGLDestroyContext }
