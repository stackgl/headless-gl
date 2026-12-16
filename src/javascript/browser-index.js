const CONTEXT_TYPES = ['webgl', 'webgl2']
// The values of the backend option, as in src/javascript/backend.js, which this build doesn't load since it uses Node's modules.
const BACKENDS = ['auto', 'opengl', 'metal', 'd3d11', 'swiftshader', 'opengles']

// The browser chooses its own backend, so the backend option is only checked, as in Node, so that code which passes one works in both. There's no HEADLESS_GL_BACKEND here.
function checkBackend (options) {
  const backend = options && typeof options === 'object' ? options.backend : undefined
  if (backend !== undefined && !BACKENDS.includes(String(backend))) {
    throw new TypeError(`The backend option must be one of ${BACKENDS.join(', ')}, got ${String(backend)}.`)
  }
}

// The browser's own canvas, without a context, as createCanvas returns in Node.
function createCanvas (width, height, options) {
  checkBackend(options)
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    return canvas
  }
  // Workers have no document, but have OffscreenCanvas.
  return new globalThis.OffscreenCanvas(width, height)
}

function createContext (width, height, contextAttributes, options) {
  if (!((width | 0) > 0 && (height | 0) > 0)) {
    throw new RangeError(`Couldn't create a WebGL context: width and height must be at least 1, got ${width} and ${height}.`)
  }
  width = width | 0
  height = height | 0
  // Checked here, as in Node, so that getContext never gets another context id, such as '2d'.
  const contextType = options && typeof options === 'object' && options.contextType !== undefined ? String(options.contextType) : 'webgl'
  if (!CONTEXT_TYPES.includes(contextType)) {
    throw new TypeError(`Couldn't create a WebGL context: contextType must be one of ${CONTEXT_TYPES.join(', ')}, got ${contextType}.`)
  }

  const canvas = createCanvas(width, height, options)

  // The browser reports why it couldn't create a context in this event, which fires before getContext returns null.
  let statusMessage = ''
  const onCreationError = function (event) {
    statusMessage = event.statusMessage
  }
  canvas.addEventListener('webglcontextcreationerror', onCreationError)
  /**
   * @type WebGLRenderingContext
   */
  const gl = canvas.getContext(contextType, contextAttributes)
  canvas.removeEventListener('webglcontextcreationerror', onCreationError)

  if (!gl) {
    const error = new Error(statusMessage ? `Couldn't create a WebGL context: ${statusMessage}` : 'Couldn\'t create a WebGL context')
    error.code = 'HEADLESS_GL_CONTEXT_CREATION_FAILED'
    throw error
  }

  const _getExtension = gl.getExtension
  // destroy loses the context with WEBGL_lose_context, but for good, as in Node: canceling webglcontextlost doesn't let restoreContext restore it, and destroying a lost context stops the browser from restoring it. Browsers give the same WEBGL_lose_context every time, and through a restore, so its restoreContext is replaced on that object.
  const loseExtension = _getExtension.call(gl, 'WEBGL_lose_context')
  let destroyed = false
  let relosing = false
  if (loseExtension) {
    const loseContext = loseExtension.loseContext
    const restoreContext = loseExtension.restoreContext
    // A destroyed context is always lost, so the browser's loseContext sets INVALID_OPERATION, as restoreContext does in Node for a destroyed context.
    loseExtension.restoreContext = function () {
      if (destroyed) {
        loseContext.call(loseExtension)
      } else {
        restoreContext.apply(this, arguments)
      }
    }
    // The canvas is new, so these come before its other listeners. When the browser restores a destroyed context, as it does when restoreContext was called before destroy, or after the GPU loses it, it's lost again at once, and neither event reaches the other listeners. getError gives CONTEXT_LOST_WEBGL for the second loss, since the restore cleared any from the first.
    canvas.addEventListener('webglcontextrestored', function (event) {
      if (destroyed) {
        event.stopImmediatePropagation()
        relosing = true
        loseContext.call(loseExtension)
      }
    }, true)
    canvas.addEventListener('webglcontextlost', function (event) {
      if (relosing) {
        relosing = false
        event.stopImmediatePropagation()
      }
    }, true)
  }

  const extDestroy = {
    destroy: function () {
      if (destroyed || !loseExtension) {
        return
      }
      destroyed = true
      if (!gl.isContextLost()) {
        loseExtension.loseContext()
      }
    }
  }

  const extResize = {
    resize: function (w, h) {
      canvas.width = w
      canvas.height = h
    }
  }

  const _supportedExtensions = gl.getSupportedExtensions().slice()
  _supportedExtensions.push(
    'STACKGL_destroy_context',
    'STACKGL_resize_drawingbuffer')
  // As the browser's own does, this returns null while the context is lost.
  gl.getSupportedExtensions = function () {
    return gl.isContextLost() ? null : _supportedExtensions.slice()
  }

  // While the context is lost, this gives null for the browser's extensions, but still gives the emulated ones, as in Node, so that gl.getExtension('STACKGL_destroy_context').destroy() works after a library has lost the context.
  gl.getExtension = function (extName) {
    const name = extName.toLowerCase()
    if (name === 'stackgl_resize_drawingbuffer') {
      return extResize
    }
    if (name === 'stackgl_destroy_context') {
      return extDestroy
    }
    return _getExtension.call(gl, extName)
  }

  return gl
}

module.exports = createContext
module.exports.createCanvas = createCanvas
module.exports.WebGLContextEvent = globalThis.WebGLContextEvent
// The browser's WebGL classes, as the Node build exports its own.
for (const name of ['WebGLRenderingContext', 'WebGL2RenderingContext', 'WebGLActiveInfo', 'WebGLBuffer', 'WebGLFramebuffer', 'WebGLProgram', 'WebGLQuery', 'WebGLRenderbuffer', 'WebGLSampler', 'WebGLShader', 'WebGLShaderPrecisionFormat', 'WebGLSync', 'WebGLTexture', 'WebGLTransformFeedback', 'WebGLUniformLocation', 'WebGLVertexArrayObject']) {
  module.exports[name] = globalThis[name]
}
