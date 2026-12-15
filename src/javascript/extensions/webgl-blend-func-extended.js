// WEBGL_blend_func_extended, for WebGL1 and WebGL2: dual-source blending. Fragment shaders with #extension GL_EXT_blend_func_extended : require write a second color, as gl_SecondaryFragColorEXT or gl_SecondaryFragDataEXT in GLSL ES 1.00, or to an output with layout(location = 0, index = 1) in GLSL ES 3.00, which the blend functions use through the SRC1 factors. In WebGL1, SRC_ALPHA_SATURATE also becomes a destination factor.
// blendFunc and blendFuncSeparate take the SRC1 factors once the extension is enabled, and ANGLE checks the rest, including that a draw that blends with them has a shader that writes the second color. getParameter gives MAX_DUAL_SOURCE_DRAW_BUFFERS_WEBGL then.
const SRC1_FACTORS = new Set([
  0x88F9, // SRC1_COLOR_WEBGL
  0x8589, // SRC1_ALPHA_WEBGL
  0x88FA, // ONE_MINUS_SRC1_COLOR_WEBGL
  0x88FB // ONE_MINUS_SRC1_ALPHA_WEBGL
])

class WebGLBlendFuncExtended {
  constructor () {
    this.SRC1_COLOR_WEBGL = 0x88F9
    this.SRC1_ALPHA_WEBGL = 0x8589
    this.ONE_MINUS_SRC1_COLOR_WEBGL = 0x88FA
    this.ONE_MINUS_SRC1_ALPHA_WEBGL = 0x88FB
    this.MAX_DUAL_SOURCE_DRAW_BUFFERS_WEBGL = 0x88FC
  }
}

function getWebGLBlendFuncExtended (context) {
  let result = null
  const exts = context.getSupportedExtensions()

  if (exts && exts.indexOf('WEBGL_blend_func_extended') >= 0) {
    result = new WebGLBlendFuncExtended()
  }

  return result
}

module.exports = { getWebGLBlendFuncExtended, WebGLBlendFuncExtended, SRC1_FACTORS }
