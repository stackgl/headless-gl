const createContext = require('../index')

const BLOCKLIST = []

// uniform-default-values samples a cube map with the zero direction vec3(0, 0, 0), which picks no face, and OpenGL ES leaves the result unspecified. GPUs return one of its texels, but Apple's software OpenGL renderer doesn't in the vertex shader. It's what ANGLE's OpenGL backend gets on GitHub's macOS runners, whose virtual GPU only does Metal.
// The conformance tests create their contexts as this does, so this one tells which renderer they get.
const gl = createContext(1, 1)
if (/Apple Software Renderer/.test(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL))) {
  BLOCKLIST.push('uniforms_uniform-default-values')
}
gl.getExtension('STACKGL_destroy_context').destroy()

require('./util/conformance')(function (str) {
  return str.indexOf('uniforms') === 0 && BLOCKLIST.indexOf(str) < 0
})
