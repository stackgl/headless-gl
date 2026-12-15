// EXT_render_snorm, for WebGL2. It makes the signed normalized formats R8_SNORM, RG8_SNORM, and RGBA8_SNORM color-renderable, and with EXT_texture_norm16 also R16_SNORM_EXT, RG16_SNORM_EXT, and RGBA16_SNORM_EXT. It has no constants or methods.
class EXTRenderSnorm {}

function getEXTRenderSnorm (context) {
  let result = null
  const exts = context.getSupportedExtensions()

  if (exts && exts.indexOf('EXT_render_snorm') >= 0) {
    result = new EXTRenderSnorm()
  }

  return result
}

module.exports = { getEXTRenderSnorm, EXTRenderSnorm }
