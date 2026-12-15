// resize is bound, so it can be called on its own. currentContext gives the context the wrapper has now, the live one or the lost one, so, as STACKGL_destroy_context does, it stays enabled through a loss and resizes the restored context. While the context is lost it does nothing, but the canvas can still be resized, as in browsers, and a restored context gets the canvas's size.
class STACKGLResizeDrawingBuffer {
  constructor (currentContext) {
    this.resize = (width, height) => {
      const ctx = currentContext()
      if (!ctx._destroyed) {
        ctx.resize(width, height)
      }
    }
  }
}

function getSTACKGLResizeDrawingBuffer (currentContext) {
  return new STACKGLResizeDrawingBuffer(currentContext)
}

module.exports = { getSTACKGLResizeDrawingBuffer, STACKGLResizeDrawingBuffer }
