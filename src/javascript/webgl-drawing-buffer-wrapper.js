// The framebuffer that stands in for the default framebuffer, by the names of its objects: a color texture, and a renderbuffer for depth and stencil.
// With antialiasing, the default framebuffer is drawn into a multisampled framebuffer instead, with renderbuffers for color and for depth and stencil, and samples gives their samples. Reading it resolves it into the color texture first, in the native code. multisampled says whether that framebuffer is complete at the drawing buffer's size, which it might not be after a resize when there isn't memory for it.
class WebGLDrawingBufferWrapper {
  constructor (framebuffer, color, depthStencil) {
    this._framebuffer = framebuffer
    this._color = color
    this._depthStencil = depthStencil
    this._samples = 0
    this._multisampled = false
    this._multisampleFramebuffer = 0
    this._multisampleColor = 0
    this._multisampleDepthStencil = 0
  }

  // The framebuffer that binding null binds.
  get _defaultFramebuffer () {
    return this._multisampled ? this._multisampleFramebuffer : this._framebuffer
  }
}

module.exports = { WebGLDrawingBufferWrapper }
