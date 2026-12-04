const { markAsUncloneable } = require('worker_threads')
const { requestedBackend } = require('./backend')
const { createContextFor } = require('./create-context')
const { encodePNG, encodePNGAsync } = require('./png')
const { WebGL2RenderingContext, canvasImage, transparentImage, unwrapContext } = require('./webgl-rendering-context')

// The context ids getContext takes, as a <canvas> does, and the type of context each creates, as createGL's contextType names it.
const CONTEXT_IDS = new Map([['webgl', 'webgl'], ['experimental-webgl', 'webgl'], ['webgl2', 'webgl2']])

// Converts a size as WebIDL's [EnforceRange] unsigned long long does, which is how OffscreenCanvas takes them: NaN, the infinities and sizes out of range throw a TypeError, and other numbers are truncated.
function toCanvasSize (value, name) {
  const size = Math.trunc(+value)
  if (!(size >= 0 && size <= Number.MAX_SAFE_INTEGER)) {
    throw new TypeError(`HeadlessCanvas ${name} must be an integer from 0 to ${Number.MAX_SAFE_INTEGER}, got ${String(value)}.`)
  }
  // Truncating -0.5 gives -0.
  return size + 0
}

// Encodes an image as a PNG Blob, off the event loop.
async function pngBlob (image) {
  return new Blob([await encodePNGAsync(image.width, image.height, image.data)], { type: 'image/png' })
}

// The event a canvas fires when getContext can't create a context, as browsers' WebGLContextEvent.
class WebGLContextEvent extends Event {
  constructor (type, eventInit) {
    super(type, eventInit)
    this._statusMessage = eventInit && eventInit.statusMessage !== undefined ? `${eventInit.statusMessage}` : ''
  }

  get statusMessage () {
    return this._statusMessage
  }
}

// A canvas for a WebGL context, from createCanvas, or a context's canvas, which gl.canvas returns. As in browsers, setting its width or height resizes the context's drawing buffer and clears it.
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

  set width (value) {
    this._width = toCanvasSize(value, 'width')
    this._resetDrawingBuffer()
  }

  get height () {
    return this._height
  }

  set height (value) {
    this._height = toCanvasSize(value, 'height')
    this._resetDrawingBuffer()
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

  // The image exports are always PNGs, which browsers also give for an image type they don't support, so the type and quality are ignored.
  // As in browsers, a canvas without pixels gives "data:," here, and so does one too large to hold in memory.
  toDataURL (type, quality) {
    const image = this._snapshot()
    if (!image) {
      return 'data:,'
    }
    return `data:image/png;base64,${encodePNG(image.width, image.height, image.data).toString('base64')}`
  }

  // As a <canvas>'s, it calls back on a later turn of the event loop with the canvas as it was when called, or with null where toDataURL gives "data:,".
  toBlob (callback, type, quality) {
    if (typeof callback !== 'function') {
      throw new TypeError('HeadlessCanvas toBlob needs a callback.')
    }
    const image = this._snapshot()
    const blob = image ? pngBlob(image).catch(() => null) : Promise.resolve(null)
    // A callback that throws is reported as an uncaught exception, rather than rejecting a promise nobody handles.
    blob.then(blob => setImmediate(callback, blob))
  }

  // As an OffscreenCanvas's, it resolves to the canvas as it was when called, and rejects with an IndexSizeError where toDataURL gives "data:,".
  async convertToBlob (options) {
    const image = this._snapshot()
    if (!image) {
      throw new DOMException('The canvas has no pixels to encode.', 'IndexSizeError')
    }
    return pngBlob(image)
  }

  // The canvas's pixels for the image exports, or null when it has none or too many to hold in memory.
  _snapshot () {
    if (this._width === 0 || this._height === 0) {
      return null
    }
    try {
      return this[canvasImage]()
    } catch (error) {
      if (error instanceof RangeError) {
        return null
      }
      throw error
    }
  }

  // Destroys the context, as STACKGL_destroy_context does, so a using declaration frees it when its block ends. Browsers' canvases don't have this.
  // A canvas without a context, or whose context is already destroyed, is left as it is.
  [Symbol.dispose] () {
    const ctx = this._liveContext()
    if (ctx) {
      ctx.destroy()
    }
  }

  // Throws an Error with the code HEADLESS_GL_CONTEXT_CREATION_FAILED when the context can't be created.
  _createContext (attributes, contextType) {
    return createContextFor(this, attributes, contextType)
  }

  // The canvas's pixels as ImageData holds them, for the image exports and texture uploads: its context's drawing buffer, or transparent black before it has a context or once that's destroyed.
  [canvasImage] () {
    const ctx = this._liveContext()
    return ctx ? ctx._drawingBufferImage() : transparentImage(this._width, this._height)
  }

  // The context, unless the canvas has none or it's been destroyed, after which its native calls throw.
  _liveContext () {
    const ctx = this._context && unwrapContext(this._context)
    return ctx && !ctx._destroyed ? ctx : null
  }

  _resetDrawingBuffer () {
    const ctx = this._liveContext()
    if (ctx) {
      ctx._resetDrawingBuffer(this._width, this._height)
    }
  }
}

// As in browsers, so Object.prototype.toString reports [object HeadlessCanvas] and [object WebGLContextEvent] rather than EventTarget's and Event's tags.
for (const Class of [HeadlessCanvas, WebGLContextEvent]) {
  Object.defineProperty(Class.prototype, Symbol.toStringTag, { value: Class.name, configurable: true })
}

module.exports = { HeadlessCanvas, WebGLContextEvent }
