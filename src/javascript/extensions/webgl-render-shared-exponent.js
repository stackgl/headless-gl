// WEBGL_render_shared_exponent, for WebGL2. It makes RGB9_E5 textures and renderbuffers color-renderable, so that they can be framebuffer attachments. It has no constants or methods.
class WebGLRenderSharedExponent {}

function getWebGLRenderSharedExponent (context) {
  let result = null
  const exts = context.getSupportedExtensions()

  if (exts && exts.indexOf('WEBGL_render_shared_exponent') >= 0) {
    result = new WebGLRenderSharedExponent()
  }

  return result
}

module.exports = { getWebGLRenderSharedExponent, WebGLRenderSharedExponent }
