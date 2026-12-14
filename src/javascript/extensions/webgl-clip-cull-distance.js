// WEBGL_clip_cull_distance, for WebGL2. Vertex shaders with #extension GL_ANGLE_clip_cull_distance write gl_ClipDistance, to clip primitives against up to 8 planes, each enabled with enable(CLIP_DISTANCEi_WEBGL), and gl_CullDistance, to drop whole primitives, where the backend has cull distances. Where it doesn't, MAX_CULL_DISTANCES_WEBGL and MAX_COMBINED_CLIP_AND_CULL_DISTANCES_WEBGL are 0.
// ANGLE checks the capabilities, and answers getParameter for the limits and the capabilities, once the extension is enabled.
class WebGLClipCullDistance {
  constructor () {
    this.MAX_CLIP_DISTANCES_WEBGL = 0x0D32
    this.MAX_CULL_DISTANCES_WEBGL = 0x82F9
    this.MAX_COMBINED_CLIP_AND_CULL_DISTANCES_WEBGL = 0x82FA
    this.CLIP_DISTANCE0_WEBGL = 0x3000
    this.CLIP_DISTANCE1_WEBGL = 0x3001
    this.CLIP_DISTANCE2_WEBGL = 0x3002
    this.CLIP_DISTANCE3_WEBGL = 0x3003
    this.CLIP_DISTANCE4_WEBGL = 0x3004
    this.CLIP_DISTANCE5_WEBGL = 0x3005
    this.CLIP_DISTANCE6_WEBGL = 0x3006
    this.CLIP_DISTANCE7_WEBGL = 0x3007
  }
}

function getWebGLClipCullDistance (context) {
  let result = null
  const exts = context.getSupportedExtensions()

  if (exts && exts.indexOf('WEBGL_clip_cull_distance') >= 0) {
    result = new WebGLClipCullDistance()
  }

  return result
}

module.exports = { getWebGLClipCullDistance, WebGLClipCullDistance }
