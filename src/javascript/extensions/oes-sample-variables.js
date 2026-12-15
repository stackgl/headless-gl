// OES_sample_variables, for WebGL2. Fragment shaders with #extension GL_OES_sample_variables : require can read gl_SampleID, gl_SamplePosition, gl_SampleMaskIn, and gl_NumSamples, and write gl_SampleMask, when they render to a multisampled renderbuffer. A shader that reads gl_SampleID or gl_SamplePosition runs once for each sample. It has no constants or methods.
class OESSampleVariables {}

function getOESSampleVariables (context) {
  let result = null
  const exts = context.getSupportedExtensions()

  if (exts && exts.indexOf('OES_sample_variables') >= 0) {
    result = new OESSampleVariables()
  }

  return result
}

module.exports = { getOESSampleVariables, OESSampleVariables }
