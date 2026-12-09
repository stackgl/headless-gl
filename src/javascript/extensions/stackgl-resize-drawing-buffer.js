// resize is bound, so it can be called on its own. As the WebGL spec says of every extension but WEBGL_lose_context, it does nothing once its context is lost, even after WEBGL_lose_context restores it, when getExtension gives the restored context a new one. A lost context's canvas can still be resized, as in browsers, and a restored context gets the canvas's size.
class STACKGLResizeDrawingBuffer {
  constructor (ctx) {
    this.resize = (width, height) => {
      if (!ctx._destroyed) {
        ctx.resize(width, height)
      }
    }
  }
}

function getSTACKGLResizeDrawingBuffer (ctx) {
  return new STACKGLResizeDrawingBuffer(ctx)
}

module.exports = { getSTACKGLResizeDrawingBuffer, STACKGLResizeDrawingBuffer }
