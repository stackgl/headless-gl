// resize is bound, so it can be called on its own. currentContext gives the context the wrapper has now, the live one or the lost one, so, as STACKGL_destroy_context does, it stays enabled through a loss and resizes the restored context. While the context is lost, it sets the canvas's size, which the restored context gets, as resizing the canvas does in browsers.
class STACKGLResizeDrawingBuffer {
  constructor (currentContext) {
    this.resize = (width, height) => currentContext().resize(width, height)
  }
}

function getSTACKGLResizeDrawingBuffer (currentContext) {
  return new STACKGLResizeDrawingBuffer(currentContext)
}

module.exports = { getSTACKGLResizeDrawingBuffer, STACKGLResizeDrawingBuffer }
