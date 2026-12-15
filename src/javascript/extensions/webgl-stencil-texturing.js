// WEBGL_stencil_texturing, for WebGL2. texParameteri and texParameterf set DEPTH_STENCIL_TEXTURE_MODE_WEBGL to STENCIL_INDEX_WEBGL, so that shaders sample a depth-stencil texture's stencil values with a usampler, or to DEPTH_COMPONENT, the default, for its depth values. It's a texture parameter only, not a sampler parameter.
// ANGLE checks the parameter and its value once the extension is enabled, and getTexParameter reads it back then.
class WebGLStencilTexturing {
  constructor () {
    this.DEPTH_STENCIL_TEXTURE_MODE_WEBGL = 0x90EA
    this.STENCIL_INDEX_WEBGL = 0x1901
  }
}

function getWebGLStencilTexturing (context) {
  let result = null
  const exts = context.getSupportedExtensions()

  if (exts && exts.indexOf('WEBGL_stencil_texturing') >= 0) {
    result = new WebGLStencilTexturing()
  }

  return result
}

module.exports = { getWebGLStencilTexturing, WebGLStencilTexturing }
