const timers = require('node:timers')
const { gl } = require('./native-gl')
const { webgl1Methods, webgl2OnlyMethods } = require('./webgl-methods')
const { WebGLContextEvent } = require('./webgl-context-event')
const { WebGLBuffer } = require('./webgl-buffer')
const { WebGLFramebuffer } = require('./webgl-framebuffer')
const { WebGLProgram } = require('./webgl-program')
const { WebGLQuery } = require('./webgl-query')
const { WebGLRenderbuffer } = require('./webgl-renderbuffer')
const { WebGLSampler } = require('./webgl-sampler')
const { WebGLShader } = require('./webgl-shader')
const { WebGLTexture } = require('./webgl-texture')
const { WebGLTransformFeedback } = require('./webgl-transform-feedback')
const { WebGLVertexArrayObject } = require('./webgl-vertex-array-object')
const { getSTACKGLDestroyContext } = require('./extensions/stackgl-destroy-context')
const { getSTACKGLResizeDrawingBuffer } = require('./extensions/stackgl-resize-drawing-buffer')
const { COMPLETION_STATUS_KHR } = require('./extensions/khr-parallel-shader-compile')

// Runs callback after the current task, as browsers fire context loss events. It uses the global setImmediate, which fake timers such as Jest's replace, when there's one, and node:timers' where there isn't, such as in Jest's jsdom environment.
function afterTask (callback) {
  const setImmediate = typeof globalThis.setImmediate === 'function' ? globalThis.setImmediate : timers.setImmediate
  setImmediate(callback)
}

// WebGL2's WAIT_FAILED, which the native context, with only WebGL1's constants, doesn't have.
const WAIT_FAILED = 0x911D

// What a lost context's methods return where it isn't null or nothing: the WebGL spec's values, and Chromium's for clientWaitSync and getUniformBlockIndex, which the spec doesn't give.
const LOST_RESULTS = {
  isContextLost: () => true,
  checkFramebufferStatus: () => gl.FRAMEBUFFER_UNSUPPORTED,
  getAttribLocation: () => -1,
  getFragDataLocation: () => -1,
  getVertexAttribOffset: () => 0,
  getUniformBlockIndex: () => 0,
  clientWaitSync: () => WAIT_FAILED
}

// The classes of the objects that a lost context's create methods return.
const CREATED_CLASSES = {
  createBuffer: WebGLBuffer,
  createFramebuffer: WebGLFramebuffer,
  createProgram: WebGLProgram,
  createQuery: WebGLQuery,
  createRenderbuffer: WebGLRenderbuffer,
  createSampler: WebGLSampler,
  createShader: WebGLShader,
  createTexture: WebGLTexture,
  createTransformFeedback: WebGLTransformFeedback,
  createVertexArray: WebGLVertexArrayObject
}

// The one spec extension that stays enabled through a loss, as the spec says, and that a restored context keeps. The spec disables the others.
const LOSE_CONTEXT_EXTENSION = 'webgl_lose_context'

// headless-gl's own extensions, which stay enabled through a loss too, and which getExtension still gives for a lost context, though the spec says it gives null, so that code which destroys a context when it's done with it, as gl.getExtension('STACKGL_destroy_context').destroy(), still works after a library has lost the context, as PixiJS does when it's destroyed.
const OWN_EXTENSIONS = {
  stackgl_destroy_context: getSTACKGLDestroyContext,
  stackgl_resize_drawingbuffer: getSTACKGLResizeDrawingBuffer
}

// The extensions a lost context takes from the live one, and that a restored context keeps.
const KEPT_EXTENSIONS = [LOSE_CONTEXT_EXTENSION, ...Object.keys(OWN_EXTENSIONS)]

// An object that a create method returns while its context is lost, which the spec says is invalidated. A lost context's methods ignore it, and a restored context's set INVALID_OPERATION for it, as for an object from another context, since no context owns it. Its name isn't 0, a deleted object's name, for which they'd set INVALID_VALUE.
function invalidatedObject (Class, ctx) {
  const object = Object.create(Class.prototype)
  object._ = -1
  object._ctx = ctx
  return object
}

// Returns a function that gives what a method of a lost context, or of one of its extensions, returns, as the WebGL spec says: the values above, an invalidated object from a create method, false from an is method, null from the other methods that return a value, and nothing from the rest. created gives the classes of the objects the create methods return.
function lostResult (name, created) {
  if (name in LOST_RESULTS) {
    return LOST_RESULTS[name]
  }
  const Class = created[name]
  if (Class) {
    return ctx => invalidatedObject(Class, ctx)
  }
  if (/^is[A-Z]/.test(name)) {
    return () => false
  }
  if ((/^get[A-Z]/.test(name) && name !== 'getBufferSubData') || name === 'fenceSync') {
    return () => null
  }
  return () => undefined
}

// Makes an extension's methods do nothing once its context is lost, and return what lostResult gives, as the spec says, even after the context is restored, since the spec disables a lost context's extensions. contextKey names the property that holds the extension's context, and created gives the classes of the objects its create methods return.
function guardExtensionMethods (Class, contextKey, created = {}) {
  for (const name of Object.getOwnPropertyNames(Class.prototype)) {
    const method = Class.prototype[name]
    if (name === 'constructor' || name.startsWith('_') || typeof method !== 'function') {
      continue
    }
    const result = lostResult(name, created)
    Class.prototype[name] = {
      [name] () {
        const ctx = this[contextKey]
        return ctx._destroyed ? result(ctx) : method.apply(this, arguments)
      }
    }[name]
  }
}

// Fires a WebGLContextEvent at the canvas the wrapper's canvas property gives, which is the context's own unless a library has replaced it with its own canvas, as gl-conformance does. It's not fired at a replacement that isn't an EventTarget.
function fireContextEvent (wrapper, type, eventInit) {
  const event = new WebGLContextEvent(type, eventInit)
  const canvas = wrapper.canvas
  if (canvas && typeof canvas.dispatchEvent === 'function') {
    canvas.dispatchEvent(event)
  }
  return event
}

// What a context becomes when it's lost, by STACKGL_destroy_context's destroy or WEBGL_lose_context's loseContext, as the WebGL spec's lost context: its wrapper's methods become this object's, which do nothing and return what lostResult gives, until WEBGL_lose_context restores it with a new context.
class LostContext {
  // restorable says whether WEBGL_lose_context lost it, so that it can be restored once the canvas's webglcontextlost has been canceled. currentContext gives the context the wrapper has now, for the extensions from OWN_EXTENSIONS that getExtension creates.
  constructor (ctx, restorable, currentContext) {
    this._webgl2 = ctx._isWebGL2()
    this._canvas = ctx._canvas
    this._contextAttributes = ctx._contextAttributes
    // Not enumerable, as on a live context, which webgl-rendering-context.js explains.
    Object.defineProperty(this, '_wrapper', { value: ctx._wrapper, writable: true, configurable: true })
    this._currentContext = currentContext
    // A restored context gets these.
    this._extensions = {}
    for (const name of KEPT_EXTENSIONS) {
      if (name in ctx._extensions) {
        this._extensions[name] = ctx._extensions[name]
      }
    }
    // getError gives CONTEXT_LOST_WEBGL once, then the errors WEBGL_lose_context sets.
    this._errors = [gl.CONTEXT_LOST_WEBGL]
    this._restorable = restorable
    this._restoreAllowed = false
    this._restorePending = false
    // The canvas and texture uploads check this, as they do for a destroyed context.
    this._destroyed = true
    // As Chromium gives them for a lost context.
    this.drawingBufferWidth = 0
    this.drawingBufferHeight = 0
  }

  _isWebGL2 () {
    return this._webgl2
  }

  getError () {
    return this._errors.length > 0 ? this._errors.shift() : gl.NO_ERROR
  }

  setError (error) {
    if (!this._errors.includes(error)) {
      this._errors.push(error)
    }
  }

  // null, as the spec says for a lost context, but for headless-gl's own extensions, which OWN_EXTENSIONS explains. Those are the same objects the live context gave, if it gave them, and the restored context keeps them. While the context is lost, STACKGL_destroy_context stops it from being restored, as disposing its canvas does, and STACKGL_resize_drawingbuffer sets the size the restored context gets, as resizing its canvas does.
  getExtension (name) {
    const str = String(name).toLowerCase()
    if (!(str in OWN_EXTENSIONS)) {
      return null
    }
    if (!(str in this._extensions)) {
      this._extensions[str] = OWN_EXTENSIONS[str](this._currentContext)
    }
    return this._extensions[str]
  }

  // COMPLETION_STATUS_KHR is true, so that code waiting for a compile or link to finish stops waiting, as KHR_parallel_shader_compile's spec says, and as Chrome gives whether or not the extension was enabled. Anything else is null.
  getShaderParameter (shader, pname) {
    return (pname | 0) === COMPLETION_STATUS_KHR ? true : null
  }

  getProgramParameter (program, pname) {
    return (pname | 0) === COMPLETION_STATUS_KHR ? true : null
  }

  // STACKGL_resize_drawingbuffer's resize sets the canvas's size, which a restored context gets, as setting the canvas's width and height does, and as in browsers.
  resize (width, height) {
    this._canvas._resize(width, height)
  }

  // Disposing a lost context's canvas only stops the context from being restored, and fires nothing, since the context is already lost.
  destroy () {
    this._restorable = false
    this._restoreAllowed = false
  }

  // Fires webglcontextlost at the canvas. Canceling it makes a context that WEBGL_lose_context lost restorable, unless the canvas has been disposed since.
  _fireContextLost () {
    const event = fireContextEvent(this._wrapper, 'webglcontextlost', { cancelable: true })
    if (event.defaultPrevented && this._restorable) {
      this._restoreAllowed = true
    }
  }

  // WEBGL_lose_context's loseContext, which sets INVALID_OPERATION for a lost context.
  _loseContext () {
    this.setError(gl.INVALID_OPERATION)
  }

  // WEBGL_lose_context's restoreContext: it sets INVALID_OPERATION unless WEBGL_lose_context lost the context and the canvas's webglcontextlost was canceled. Otherwise it creates a new context for the wrapper after this task, with the same attributes, and then fires webglcontextrestored, so the context stays lost until then. Calling it again before then does nothing.
  _restoreContext () {
    if (!this._restoreAllowed) {
      this.setError(gl.INVALID_OPERATION)
    } else if (!this._restorePending) {
      this._restorePending = true
      afterTask(() => this._restore())
    }
  }

  _restore () {
    this._restorePending = false
    // Destroying the context since restoreContext stops it.
    if (!this._restoreAllowed) {
      return
    }
    this._restoreAllowed = false
    try {
      this._canvas._createContext(this._contextAttributes, this._webgl2 ? 'webgl2' : 'webgl', this._wrapper, this._extensions)
    } catch (error) {
      // The context stays lost, as Chromium leaves it when it can't create a new one. This runs in a task of its own, so any error, not only a failure to create the context, is reported this way, since one thrown here would end the process.
      fireContextEvent(this._wrapper, 'webglcontextcreationerror', { statusMessage: error.message })
      return
    }
    fireContextEvent(this._wrapper, 'webglcontextrestored')
  }
}

// The methods LostContext defines itself, such as getError and getExtension, are kept.
for (const name of new Set(webgl1Methods.concat(webgl2OnlyMethods))) {
  if (Object.prototype.hasOwnProperty.call(LostContext.prototype, name)) {
    continue
  }
  const result = lostResult(name, CREATED_CLASSES)
  LostContext.prototype[name] = {
    [name] () {
      return result(this)
    }
  }[name]
}

module.exports = { LostContext, afterTask, guardExtensionMethods }
