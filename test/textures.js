const createContext = require('../index')

const BLOCKLIST = []

// texture-size-limit finds how many mip levels each format can have by defining the smallest one, and trying a level fewer each time that gets OUT_OF_MEMORY. Mesa runs out of memory there, and running out of memory loses the context, as in Chrome and WebKit, so the test's later checks fail. WebKit expects it to fail with Mesa too, in WebKitGTK and WPE.
// With the ANGLE that headless-gl uses, that only happens with reset notification, which 'opengl' under Xvfb doesn't have, but newer ANGLE loses a WebGL context on any error from the driver, so the test is skipped with every Mesa renderer.
// The conformance tests create their contexts as this does, so this one tells which renderer they get.
const gl = createContext(1, 1)
if (/^ANGLE \(Mesa, /.test(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL))) {
  BLOCKLIST.push('textures_texture-size-limit')
}
gl.getExtension('STACKGL_destroy_context').destroy()

require('./util/conformance')(function (str) {
  return str.indexOf('textures') === 0 && BLOCKLIST.indexOf(str) < 0
})
