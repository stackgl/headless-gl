// EXT_texture_norm16, for WebGL2: textures with 16 bits for each channel, unsigned and signed normalized. R16_EXT, RG16_EXT, and RGBA16_EXT can be rendered to, as textures and as renderbuffers.
// They're uploaded only from a Uint16Array with UNSIGNED_SHORT, or an Int16Array with SHORT, not from images or canvases. ANGLE checks the formats and types, and reads them back with readPixels as RGBA and UNSIGNED_SHORT.
class EXTTextureNorm16 {
  constructor () {
    this.R16_EXT = 0x822A
    this.RG16_EXT = 0x822C
    this.RGB16_EXT = 0x8054
    this.RGBA16_EXT = 0x805B
    this.R16_SNORM_EXT = 0x8F98
    this.RG16_SNORM_EXT = 0x8F99
    this.RGB16_SNORM_EXT = 0x8F9A
    this.RGBA16_SNORM_EXT = 0x8F9B
  }
}

function getEXTTextureNorm16 (context) {
  let result = null
  const exts = context.getSupportedExtensions()

  if (exts && exts.indexOf('EXT_texture_norm16') >= 0) {
    result = new EXTTextureNorm16()
  }

  return result
}

module.exports = { getEXTTextureNorm16, EXTTextureNorm16 }
