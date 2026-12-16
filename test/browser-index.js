'use strict'

const tape = require('tape')
const createContext = require('../src/javascript/browser-index')

// Gives a stand-in canvas the methods createContext uses: its getContext calls createGL(type, options, canvas, listeners).
function fakeCanvas (canvas, createGL) {
  const listeners = {}
  canvas.addEventListener = function (type, listener) {
    listeners[type] = listener
  }
  canvas.removeEventListener = function (type) {
    delete listeners[type]
  }
  canvas.getContext = function (type, options) {
    return createGL(type, options, canvas, listeners)
  }
  return canvas
}

// A stand-in for the DOM.
function withDocument (createGL, test) {
  global.document = {
    createElement: function () {
      return fakeCanvas({ width: 300, height: 150 }, createGL)
    }
  }
  try {
    test()
  } finally {
    delete global.document
  }
}

// A stand-in for a worker, which has OffscreenCanvas but no document.
function withOffscreenCanvas (createGL, test) {
  global.OffscreenCanvas = class OffscreenCanvas {
    constructor (width, height) {
      this.width = width
      this.height = height
      fakeCanvas(this, createGL)
    }
  }
  try {
    test()
  } finally {
    delete global.OffscreenCanvas
  }
}

function fakeGL (type, options, canvas) {
  return {
    type,
    options,
    canvas,
    lost: false,
    isContextLost: function () {
      return this.lost
    },
    getExtension: function () {
      return null
    },
    getSupportedExtensions: function () {
      return this.lost ? null : ['OES_texture_float']
    }
  }
}

tape('browser: create context', function (t) {
  withDocument(function (type, options, canvas) {
    return fakeGL(type, options, canvas)
  }, function () {
    const gl = createContext(10, 20)
    t.equal(gl.type, 'webgl')
    t.equal(gl.canvas.width, 10)
    t.equal(gl.canvas.height, 20)
    t.deepEqual(gl.getSupportedExtensions(), ['OES_texture_float', 'STACKGL_destroy_context', 'STACKGL_resize_drawingbuffer'])
    gl.getExtension('STACKGL_resize_drawingbuffer').resize(30, 40)
    t.equal(gl.canvas.width, 30)
    t.equal(gl.canvas.height, 40)
    gl.lost = true
    t.equal(gl.getSupportedExtensions(), null, 'getSupportedExtensions returns null while the context is lost, as the browser\'s does')
    t.ok(gl.getExtension('STACKGL_destroy_context'), 'but getExtension still gives the emulated extensions, as in Node, so a lost context can still be destroyed')
    t.ok(gl.getExtension('STACKGL_resize_drawingbuffer'))
    t.doesNotThrow(() => gl.getExtension('STACKGL_destroy_context').destroy())

    const gl2 = createContext(10, 20, { alpha: false }, { contextType: 'webgl2' })
    t.equal(gl2.type, 'webgl2')
    t.deepEqual(gl2.options, { alpha: false }, 'getContext gets only the context attributes')
  })
  t.end()
})

tape('browser: create context in a worker, with an OffscreenCanvas', function (t) {
  withOffscreenCanvas(function (type, options, canvas) {
    return fakeGL(type, options, canvas)
  }, function () {
    const gl = createContext(10, 20)
    t.equal(gl.type, 'webgl')
    t.ok(gl.canvas instanceof global.OffscreenCanvas, 'the canvas is an OffscreenCanvas')
    t.equal(gl.canvas.width, 10)
    t.equal(gl.canvas.height, 20)
    gl.getExtension('STACKGL_resize_drawingbuffer').resize(30, 40)
    t.equal(gl.canvas.width, 30)
    t.equal(gl.canvas.height, 40)
    t.equal(createContext(10, 20, {}, { contextType: 'webgl2' }).type, 'webgl2')
  })
  t.end()
})

tape('browser: create context with an invalid size', function (t) {
  t.throws(() => createContext(0, 10), RangeError)
  t.throws(() => createContext(10, -1), RangeError)
  t.throws(() => createContext(NaN, 10), RangeError)
  t.end()
})

tape('browser: create context with an invalid contextType', function (t) {
  const contextIds = []
  withDocument(function (type) {
    contextIds.push(type)
    return null
  }, function () {
    t.throws(() => createContext(10, 20, {}, { contextType: 'experimental-webgl' }), TypeError, 'the legacy \'experimental-webgl\' throws a TypeError')
    t.throws(() => createContext(10, 20, {}, { contextType: '2d' }), TypeError, 'as does another context id')
  })
  t.deepEqual(contextIds, [], 'without calling getContext')
  t.end()
})

tape('browser: the backend option is checked and otherwise ignored', function (t) {
  const contextIds = []
  withDocument(function (type, options, canvas) {
    contextIds.push(type)
    return fakeGL(type, options, canvas)
  }, function () {
    t.throws(() => createContext(10, 20, {}, { backend: 'vulkan' }), TypeError, 'a value that isn\'t a backend throws a TypeError from createGL')
    t.throws(() => createContext.createCanvas(10, 20, { backend: 'vulkan' }), TypeError, 'and from createCanvas')
    t.deepEqual(contextIds, [], 'without calling getContext')
    t.equal(createContext(10, 20, {}, { backend: 'swiftshader' }).type, 'webgl', 'a backend creates the browser\'s own context')
    t.ok(createContext.createCanvas(10, 20, { backend: 'metal' }), 'and createCanvas takes one too')
  })
  t.end()
})

tape('browser: create context when the browser refuses', function (t) {
  withDocument(function (type, options, canvas, listeners) {
    listeners.webglcontextcreationerror({ statusMessage: 'WebGL is disabled.' })
    return null
  }, function () {
    try {
      createContext(10, 10)
      t.fail('should throw')
    } catch (error) {
      t.equal(error.code, 'HEADLESS_GL_CONTEXT_CREATION_FAILED')
      t.equal(error.message, 'Couldn\'t create a WebGL context: WebGL is disabled.')
    }
  })

  withDocument(function () {
    return null
  }, function () {
    t.throws(() => createContext(10, 10), /^Error: Couldn't create a WebGL context$/)
  })
  t.end()
})

tape('browser: createCanvas returns the browser\'s canvas without a context', function (t) {
  withDocument(function (type, options, canvas) {
    return fakeGL(type, options, canvas)
  }, function () {
    const canvas = createContext.createCanvas(10, 20)
    t.deepEqual([canvas.width, canvas.height], [10, 20], 'a <canvas> of the size it\'s given')
    t.equal(canvas.getContext('webgl2').type, 'webgl2', 'whose getContext gives the browser\'s context')
  })
  withOffscreenCanvas(function (type, options, canvas) {
    return fakeGL(type, options, canvas)
  }, function () {
    const canvas = createContext.createCanvas(10, 20)
    t.ok(canvas instanceof global.OffscreenCanvas, 'or an OffscreenCanvas in a worker')
    t.deepEqual([canvas.width, canvas.height], [10, 20], 'of the size it\'s given')
  })
  t.end()
})

const NO_ERROR = 0
const INVALID_OPERATION = 0x0502
const CONTEXT_LOST_WEBGL = 0x9242

// A stand-in for a browser's context, on a canvas that's an EventTarget, whose WEBGL_lose_context loses and restores it as Chrome does: the events fire after the current task, canceling webglcontextlost lets restoreContext restore it, and either method sets INVALID_OPERATION when it can't do anything.
function createLosableContext () {
  global.document = {
    createElement: function () {
      const canvas = new EventTarget()
      canvas.getContext = function () {
        return fakeLosableGL(canvas)
      }
      return canvas
    }
  }
  try {
    return createContext(2, 2)
  } finally {
    delete global.document
  }
}

function fakeLosableGL (canvas) {
  const errors = []
  let lost = false
  let restoreAllowed = false
  let restorePending = false
  const lose = {
    loseContext () {
      if (lost) {
        errors.push(INVALID_OPERATION)
        return
      }
      lost = true
      restoreAllowed = false
      errors.push(CONTEXT_LOST_WEBGL)
      setTimeout(() => {
        const event = new Event('webglcontextlost', { cancelable: true })
        canvas.dispatchEvent(event)
        restoreAllowed = event.defaultPrevented
      })
    },
    restoreContext () {
      if (!lost || !restoreAllowed) {
        errors.push(INVALID_OPERATION)
      } else if (!restorePending) {
        restorePending = true
        setTimeout(() => {
          restorePending = false
          lost = false
          canvas.dispatchEvent(new Event('webglcontextrestored'))
        })
      }
    }
  }
  return {
    canvas,
    isContextLost: () => lost,
    getError: () => errors.length > 0 ? errors.shift() : NO_ERROR,
    getExtension: name => !lost && name === 'WEBGL_lose_context' ? lose : null,
    getSupportedExtensions: () => lost ? null : ['WEBGL_lose_context']
  }
}

// Resolves after the events the stand-in has queued, and the ones those queue.
async function settle () {
  for (let i = 0; i < 5; i++) {
    await new Promise(resolve => setTimeout(resolve))
  }
}

function takeErrors (gl) {
  const errors = []
  for (let error = gl.getError(); error !== NO_ERROR; error = gl.getError()) {
    errors.push(error)
  }
  return errors
}

// Counts the events that reach the canvas's listeners, canceling webglcontextlost so that the context can be restored.
function countEvents (gl) {
  const events = { lost: 0, restored: 0 }
  gl.canvas.addEventListener('webglcontextlost', event => {
    events.lost++
    event.preventDefault()
  })
  gl.canvas.addEventListener('webglcontextrestored', () => { events.restored++ })
  return events
}

tape('browser: STACKGL_destroy_context loses the context for good, as in Node', async function (t) {
  const gl = createLosableContext()
  const lose = gl.getExtension('WEBGL_lose_context')
  const destroy = gl.getExtension('STACKGL_destroy_context')
  const events = countEvents(gl)

  destroy.destroy()
  t.ok(gl.isContextLost(), 'the context is lost')
  t.deepEqual(takeErrors(gl), [CONTEXT_LOST_WEBGL])
  await settle()
  t.equal(events.lost, 1, 'webglcontextlost fires, as for any loss')
  lose.restoreContext()
  t.deepEqual(takeErrors(gl), [INVALID_OPERATION], 'but canceling it doesn\'t let WEBGL_lose_context restore the context')
  destroy.destroy()
  t.deepEqual(takeErrors(gl), [], 'destroying it again does nothing')
  await settle()
  t.deepEqual(events, { lost: 1, restored: 0 }, 'and fires nothing')
  t.ok(gl.isContextLost(), 'it stays lost')
  t.end()
})

tape('browser: STACKGL_destroy_context stops a lost context from being restored, as in Node', async function (t) {
  let gl = createLosableContext()
  let lose = gl.getExtension('WEBGL_lose_context')
  let events = countEvents(gl)
  lose.loseContext()
  await settle()
  gl.getExtension('STACKGL_destroy_context').destroy()
  lose.restoreContext()
  t.deepEqual(takeErrors(gl), [CONTEXT_LOST_WEBGL, INVALID_OPERATION], 'restoreContext sets INVALID_OPERATION after webglcontextlost was canceled')
  await settle()
  t.deepEqual(events, { lost: 1, restored: 0 })
  t.ok(gl.isContextLost(), 'so it stays lost')

  gl = createLosableContext()
  lose = gl.getExtension('WEBGL_lose_context')
  events = countEvents(gl)
  lose.loseContext()
  await settle()
  lose.restoreContext()
  gl.getExtension('STACKGL_destroy_context').destroy()
  await settle()
  t.ok(gl.isContextLost(), 'a restore already under way leaves it lost')
  t.deepEqual(events, { lost: 1, restored: 0 }, 'without firing events at the canvas\'s listeners')
  takeErrors(gl)
  lose.restoreContext()
  t.deepEqual(takeErrors(gl), [INVALID_OPERATION], 'and restoreContext can\'t restore it after that')
  await settle()
  t.ok(gl.isContextLost())
  t.end()
})

tape('browser: WEBGL_lose_context still restores a context that wasn\'t destroyed', async function (t) {
  const gl = createLosableContext()
  const lose = gl.getExtension('WEBGL_lose_context')
  const destroy = gl.getExtension('STACKGL_destroy_context')
  const events = countEvents(gl)
  lose.loseContext()
  await settle()
  lose.restoreContext()
  await settle()
  t.notOk(gl.isContextLost(), 'the context is restored')
  t.deepEqual(events, { lost: 1, restored: 1 }, 'and the canvas gets both events')
  t.equal(gl.getExtension('STACKGL_destroy_context'), destroy, 'STACKGL_destroy_context stays the same object')
  destroy.destroy()
  t.ok(gl.isContextLost(), 'and destroys the restored context')
  t.end()
})
