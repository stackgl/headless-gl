const { markAsUncloneable } = require('node:worker_threads')
const { requestedBackend } = require('./backend')
const { createContextFor } = require('./create-context')
const { WebGL2RenderingContext, canvasImage, transparentImage, unwrapContext } = require('./webgl-rendering-context')
const { WebGLContextEvent } = require('./webgl-context-event')

// The context ids getContext takes, as a <canvas> does, and the type of context each creates, as createGL's contextType names it.
const CONTEXT_IDS = new Map([['webgl', 'webgl'], ['experimental-webgl', 'webgl'], ['webgl2', 'webgl2']])

// Converts a size as WebIDL's [EnforceRange] unsigned long long does, which is how OffscreenCanvas takes them: NaN, the infinities and sizes out of range throw a TypeError, and other numbers are truncated.
function toCanvasSize (value, name) {
  const size = Math.trunc(+value)
  if (!(size >= 0 && size <= Number.MAX_SAFE_INTEGER)) {
    throw new TypeError(`HeadlessCanvas ${name} must be a number from 0 to ${Number.MAX_SAFE_INTEGER}, got ${String(value)}.`)
  }
  // Truncating -0.5 gives -0.
  return size + 0
}

// A canvas for a WebGL context, from createCanvas, or a context's canvas, which gl.canvas returns. As in browsers, setting its width or height to a new value resizes the context's drawing buffer and clears it.
// options.backend picks the ANGLE backend its context is created on. When it's undefined, HEADLESS_GL_BACKEND does, as it is now. Either throws a TypeError for a value that isn't a backend.
class HeadlessCanvas extends EventTarget {
  constructor (width, height, options) {
    super()
    this._width = toCanvasSize(width, 'width')
    this._height = toCanvasSize(height, 'height')
    this._backend = requestedBackend(options)
    // Nothing reads it. It's there for code that styles a canvas as it resizes it, as three.js's setSize does, which would throw without it.
    this.style = {}
    // The context's wrapper, which gl.canvas is called on. It isn't enumerable, so code that walks a context's properties, such as the conformance tests' argument printer, doesn't walk into the wrapper's constants and methods.
    Object.defineProperty(this, '_context', { value: null, writable: true })
    // A context can't move to another thread, so posting the canvas to a worker throws a DataCloneError rather than sending a plain object with its size. Node 22 only has this from 22.10.
    if (markAsUncloneable) {
      markAsUncloneable(this)
    }
  }

  get width () {
    return this._width
  }

  // Setting the size it already has does nothing, as Chromium and Firefox do for a WebGL canvas, which Khronos's render-after-resize test checks.
  set width (value) {
    const width = toCanvasSize(value, 'width')
    if (width !== this._width) {
      this._width = width
      this._resetDrawingBuffer()
    }
  }

  get height () {
    return this._height
  }

  set height (value) {
    const height = toCanvasSize(value, 'height')
    if (height !== this._height) {
      this._height = height
      this._resetDrawingBuffer()
    }
  }

  // As a <canvas> does, it returns null for a context id it doesn't support, and for the other WebGL version once the canvas has a context, which only the first call's attributes create.
  // When the context can't be created, it fires webglcontextcreationerror with the reason, before returning null, and a later call tries again.
  getContext (contextId, attributes) {
    if (arguments.length === 0) {
      throw new TypeError('HeadlessCanvas getContext needs a context id.')
    }
    const contextType = CONTEXT_IDS.get(`${contextId}`)
    if (contextType === undefined) {
      return null
    }
    if (this._context) {
      const existingType = this._context instanceof WebGL2RenderingContext ? 'webgl2' : 'webgl'
      return existingType === contextType ? this._context : null
    }
    try {
      return this._createContext(attributes, contextType)
    } catch (error) {
      if (error.code !== 'HEADLESS_GL_CONTEXT_CREATION_FAILED') {
        throw error
      }
      this.dispatchEvent(new WebGLContextEvent('webglcontextcreationerror', { statusMessage: error.message, cancelable: true }))
      return null
    }
  }

  // Destroys the context, as STACKGL_destroy_context does, so a using declaration frees it when its block ends. Browsers' canvases don't have this.
  // A canvas without a context, or whose context is already destroyed, is left as it is, and a lost one can't be restored after this.
  [Symbol.dispose] () {
    const ctx = this._context && unwrapContext(this._context)
    if (ctx) {
      ctx.destroy()
    }
  }

  // Throws an Error with the code HEADLESS_GL_CONTEXT_CREATION_FAILED when the context can't be created. WEBGL_lose_context restores a context with the wrapper and extensions arguments, as createContextFor takes them.
  _createContext (attributes, contextType, wrapper, extensions) {
    return createContextFor(this, attributes, contextType, wrapper, extensions)
  }

  // The canvas's pixels as ImageData holds them, for texture uploads: its context's drawing buffer, or transparent black before it has a context or once that's destroyed or lost. Reading the drawing buffer back is a check point for a GPU reset, as watchForResets explains.
  [canvasImage] () {
    const ctx = this._liveContext()
    return ctx && !ctx._checkReset() ? ctx._drawingBufferImage() : transparentImage(this._width, this._height)
  }

  // The context, unless the canvas has none or it's been destroyed or lost.
  _liveContext () {
    const ctx = this._context && unwrapContext(this._context)
    return ctx && !ctx._destroyed ? ctx : null
  }

  // STACKGL_resize_drawingbuffer's resize sets the size with this, as setting width and height does, except that it throws for a width or height below 1. The context resizes its drawing buffer itself, and a lost one leaves it to the restored context.
  _resize (width, height) {
    width = width | 0
    height = height | 0
    if (!(width > 0 && height > 0)) {
      throw new Error('Invalid surface dimensions')
    }
    this._width = width
    this._height = height
  }

  _resetDrawingBuffer () {
    const ctx = this._liveContext()
    if (ctx) {
      ctx._resetDrawingBuffer(this._width, this._height)
    }
  }
}

// As in browsers, so Object.prototype.toString reports [object HeadlessCanvas] rather than EventTarget's tag.
Object.defineProperty(HeadlessCanvas.prototype, Symbol.toStringTag, { value: 'HeadlessCanvas', configurable: true })

module.exports = { HeadlessCanvas, WebGLContextEvent }
