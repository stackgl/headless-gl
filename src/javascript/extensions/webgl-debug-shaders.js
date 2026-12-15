const { gl } = require('../native-gl')
const { guardExtensionMethods } = require('../lost-context')
const { WebGLShader } = require('../webgl-shader')

// WEBGL_debug_shaders, for WebGL1 and WebGL2. getTranslatedShaderSource gives the source ANGLE made from a shader's last successful compile, for the backend's own compiler: Metal Shading Language with Metal, GLSL with OpenGL and OpenGL ES, HLSL with Direct3D 11, and a SPIR-V listing with SwiftShader. As in Chrome, it's '' before then, after a compile that fails, and for a shader the context can't use, and null once the context is lost. It throws a TypeError for anything that isn't a WebGLShader, such as a program.
class WebGLDebugShaders {
  constructor (ctx) {
    this._ctx = ctx
  }

  getTranslatedShaderSource (shader) {
    if (!(shader instanceof WebGLShader)) {
      throw new TypeError('getTranslatedShaderSource(WebGLShader)')
    } else if (shader._ === 0) {
      // Chrome sets INVALID_OPERATION for a deleted shader here, as it does for a deleted buffer, where getShaderSource and the context's other shader methods set INVALID_VALUE.
      this._ctx.setError(this._ctx.INVALID_OPERATION)
      return ''
    } else if (!this._ctx._checkWrapper(shader, WebGLShader)) {
      return ''
    }
    return gl.getTranslatedShaderSourceANGLE.call(this._ctx, shader._ | 0)
  }
}

function getWebGLDebugShaders (context) {
  let result = null
  const exts = context.getSupportedExtensions()

  if (exts && exts.indexOf('WEBGL_debug_shaders') >= 0) {
    result = new WebGLDebugShaders(context)
  }

  return result
}

guardExtensionMethods(WebGLDebugShaders, '_ctx')

module.exports = { getWebGLDebugShaders, WebGLDebugShaders }
