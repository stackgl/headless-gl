const { gl } = require('../native-gl')
const { guardExtensionMethods } = require('../lost-context')

// WEBGL_polygon_mode, for WebGL1 and WebGL2. polygonModeWEBGL(FRONT_AND_BACK, LINE_WEBGL) draws triangles as their edges, for wireframes, and FILL_WEBGL, the default, fills them again. Lines drawn that way take the polygon offset only while POLYGON_OFFSET_LINE_WEBGL is enabled, rather than POLYGON_OFFSET_FILL.
// ANGLE checks the face, the mode, and the capability once the extension is enabled, and getParameter reads POLYGON_MODE_WEBGL and POLYGON_OFFSET_LINE_WEBGL back then.
class WebGLPolygonMode {
  constructor (ctx) {
    this.POLYGON_MODE_WEBGL = 0x0B40
    this.POLYGON_OFFSET_LINE_WEBGL = 0x2A02
    this.LINE_WEBGL = 0x1B01
    this.FILL_WEBGL = 0x1B02

    this._ctx = ctx
  }

  polygonModeWEBGL (face, mode) {
    gl.polygonModeANGLE.call(this._ctx, face | 0, mode | 0)
  }
}

function getWebGLPolygonMode (context) {
  let result = null
  const exts = context.getSupportedExtensions()

  if (exts && exts.indexOf('WEBGL_polygon_mode') >= 0) {
    result = new WebGLPolygonMode(context)
  }

  return result
}

guardExtensionMethods(WebGLPolygonMode, '_ctx')

module.exports = { getWebGLPolygonMode, WebGLPolygonMode }
