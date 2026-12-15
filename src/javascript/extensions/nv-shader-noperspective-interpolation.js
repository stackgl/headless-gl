// NV_shader_noperspective_interpolation, for WebGL2. Shaders with #extension GL_NV_shader_noperspective_interpolation : enable can declare inputs and outputs noperspective, which are interpolated linearly in screen space, without perspective correction. It has no constants or methods.
class NVShaderNoperspectiveInterpolation {}

function getNVShaderNoperspectiveInterpolation (context) {
  let result = null
  const exts = context.getSupportedExtensions()

  if (exts && exts.indexOf('NV_shader_noperspective_interpolation') >= 0) {
    result = new NVShaderNoperspectiveInterpolation()
  }

  return result
}

module.exports = { getNVShaderNoperspectiveInterpolation, NVShaderNoperspectiveInterpolation }
