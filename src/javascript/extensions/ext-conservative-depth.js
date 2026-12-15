// EXT_conservative_depth, for WebGL2. Fragment shaders that write gl_FragDepth, with #extension GL_EXT_conservative_depth : enable, can redeclare it with a layout qualifier that says how they change the depth: depth_any, depth_greater, depth_less, or depth_unchanged. That lets the GPU keep testing depth before running the shader. It has no constants or methods.
class EXTConservativeDepth {}

function getEXTConservativeDepth (context) {
  let result = null
  const exts = context.getSupportedExtensions()

  if (exts && exts.indexOf('EXT_conservative_depth') >= 0) {
    result = new EXTConservativeDepth()
  }

  return result
}

module.exports = { getEXTConservativeDepth, EXTConservativeDepth }
