// WEBGL_compressed_texture_etc1, for WebGL1 and WebGL2: ETC1 textures, which ETC2 decoders also read. ANGLE offers them only where the GPU, or SwiftShader, decodes them itself.
class WebGLCompressedTextureETC1 {
  constructor () {
    this.COMPRESSED_RGB_ETC1_WEBGL = 0x8D64
  }
}

function getWebGLCompressedTextureETC1 (context) {
  let result = null
  const exts = context.getSupportedExtensions()

  if (exts && exts.indexOf('WEBGL_compressed_texture_etc1') >= 0) {
    result = new WebGLCompressedTextureETC1()
  }

  return result
}

module.exports = { getWebGLCompressedTextureETC1, WebGLCompressedTextureETC1 }
