// KHR_parallel_shader_compile: once it's enabled, ANGLE compiles shaders and links programs on its own threads, so compileShader and linkProgram return before they finish. getShaderParameter and getProgramParameter take COMPLETION_STATUS_KHR, which says whether they have without waiting.
// Any other query about the shader or program waits for it, as in browsers.
const COMPLETION_STATUS_KHR = 0x91B1

class KHRParallelShaderCompile {
  constructor () {
    this.COMPLETION_STATUS_KHR = COMPLETION_STATUS_KHR
  }
}

function getKHRParallelShaderCompile (context) {
  let result = null
  const exts = context.getSupportedExtensions()

  if (exts && exts.indexOf('KHR_parallel_shader_compile') >= 0) {
    result = new KHRParallelShaderCompile()
  }

  return result
}

module.exports = { getKHRParallelShaderCompile, KHRParallelShaderCompile, COMPLETION_STATUS_KHR }
