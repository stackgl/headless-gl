// OES_shader_multisample_interpolation, for WebGL2. Fragment shaders with #extension GL_OES_shader_multisample_interpolation : require can declare inputs with the sample qualifier, to interpolate them at each sample when rendering to a multisampled renderbuffer, and call interpolateAtCentroid, interpolateAtSample, and interpolateAtOffset.
// getParameter gives the range of offsets interpolateAtOffset takes, as MIN_FRAGMENT_INTERPOLATION_OFFSET_OES and MAX_FRAGMENT_INTERPOLATION_OFFSET_OES, and their precision in bits, as FRAGMENT_INTERPOLATION_OFFSET_BITS_OES, once the extension is enabled.
class OESShaderMultisampleInterpolation {
  constructor () {
    this.MIN_FRAGMENT_INTERPOLATION_OFFSET_OES = 0x8E5B
    this.MAX_FRAGMENT_INTERPOLATION_OFFSET_OES = 0x8E5C
    this.FRAGMENT_INTERPOLATION_OFFSET_BITS_OES = 0x8E5D
  }
}

function getOESShaderMultisampleInterpolation (context) {
  let result = null
  const exts = context.getSupportedExtensions()

  if (exts && exts.indexOf('OES_shader_multisample_interpolation') >= 0) {
    result = new OESShaderMultisampleInterpolation()
  }

  return result
}

module.exports = { getOESShaderMultisampleInterpolation, OESShaderMultisampleInterpolation }
