// WEBGL_compressed_texture_pvrtc, for WebGL1 and WebGL2: PVRTC textures, at 2 and 4 bits a pixel, with and without alpha. ANGLE offers them only where the GPU decodes them itself, as Apple silicon does with Metal.
class WebGLCompressedTexturePVRTC {
  constructor () {
    this.COMPRESSED_RGB_PVRTC_4BPPV1_IMG = 0x8C00
    this.COMPRESSED_RGB_PVRTC_2BPPV1_IMG = 0x8C01
    this.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG = 0x8C02
    this.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG = 0x8C03
  }
}

function getWebGLCompressedTexturePVRTC (context) {
  let result = null
  const exts = context.getSupportedExtensions()

  if (exts && exts.indexOf('WEBGL_compressed_texture_pvrtc') >= 0) {
    result = new WebGLCompressedTexturePVRTC()
  }

  return result
}

module.exports = { getWebGLCompressedTexturePVRTC, WebGLCompressedTexturePVRTC }
