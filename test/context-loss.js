'use strict'

// Khronos's context-lost and context-lost-restored tests check WEBGL_lose_context on WebGL2 contexts. These check what they don't: STACKGL_destroy_context and a canvas's dispose, which lose a context for good, headless-gl's own extensions through a restore, WebGL1's extensions, and losses to a GPU reset, which ANGLE simulates.
const { execFileSync } = require('node:child_process')
const path = require('node:path')
const tape = require('tape')
const createContext = require('../index')
const { unwrapContext } = require('../src/javascript/webgl-rendering-context')

// Resolves after the tasks queued so far, such as webglcontextlost.
function nextTask () {
  return new Promise(resolve => setImmediate(resolve))
}

// Loses the context with WEBGL_lose_context, cancels webglcontextlost so it can be restored, and resolves when it's lost and the event has fired.
function loseRestorably (gl) {
  return new Promise(resolve => {
    gl.canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault()
      setImmediate(resolve)
    }, { once: true })
    gl.getExtension('WEBGL_lose_context').loseContext()
  })
}

// Restores a context that loseRestorably lost, and resolves when it's restored.
function restore (gl, lose) {
  return new Promise(resolve => {
    gl.canvas.addEventListener('webglcontextrestored', resolve, { once: true })
    lose.restoreContext()
  })
}

tape('context loss: STACKGL_destroy_context loses the context for good, so calls after it do nothing', async function (t) {
  const gl = createContext(2, 2)
  const lose = gl.getExtension('WEBGL_lose_context')
  const destroy = gl.getExtension('STACKGL_destroy_context')
  const framebuffer = gl.createFramebuffer()
  const texture = gl.createTexture()
  const buffer = gl.createBuffer()
  let lostEvents = 0
  gl.canvas.addEventListener('webglcontextlost', event => {
    lostEvents++
    t.ok(event.cancelable, 'webglcontextlost is cancelable, as for any loss')
    event.preventDefault()
  })

  destroy.destroy()
  t.ok(gl.isContextLost(), 'the context is lost')
  t.equal(gl.getError(), gl.CONTEXT_LOST_WEBGL, 'getError gives CONTEXT_LOST_WEBGL once')
  t.equal(gl.getError(), gl.NO_ERROR, 'and then NO_ERROR')
  t.doesNotThrow(() => {
    gl.deleteFramebuffer(framebuffer)
    gl.deleteTexture(texture)
    gl.deleteBuffer(buffer)
  }, 'deleting objects does nothing, as for a lost context in browsers (#90)')
  t.equal(gl.getParameter(gl.MAX_TEXTURE_SIZE), null, 'getParameter returns null')
  t.equal(gl.drawingBufferWidth, 0, 'the drawing buffer is 0 wide, as browsers give it')
  t.equal(gl.getExtension('OES_vertex_array_object'), null, 'getExtension returns null for the spec\'s extensions, as while any context is lost')
  t.equal(lostEvents, 0, 'webglcontextlost doesn\'t fire yet')
  await nextTask()
  t.equal(lostEvents, 1, 'it fires after this task, as for any loss')

  lose.restoreContext()
  t.equal(gl.getError(), gl.INVALID_OPERATION, 'canceling it doesn\'t let WEBGL_lose_context restore the context')
  t.doesNotThrow(() => destroy.destroy(), 'destroying it again does nothing')
  await nextTask()
  t.equal(lostEvents, 1, 'and fires nothing')
  t.ok(gl.isContextLost(), 'it stays lost')
  t.end()
})

tape('context loss: disposing a canvas loses its context for good, as STACKGL_destroy_context does', async function (t) {
  const canvas = createContext.createCanvas(1, 1)
  const gl = canvas.getContext('webgl')
  const lose = gl.getExtension('WEBGL_lose_context')
  let lostEvents = 0
  canvas.addEventListener('webglcontextlost', event => {
    lostEvents++
    event.preventDefault()
  })

  canvas[Symbol.dispose]()
  t.ok(gl.isContextLost(), 'the context is lost')
  await nextTask()
  t.equal(lostEvents, 1, 'webglcontextlost fires after this task')
  lose.restoreContext()
  t.equal(gl.getError(), gl.CONTEXT_LOST_WEBGL)
  t.equal(gl.getError(), gl.INVALID_OPERATION, 'and canceling it doesn\'t let WEBGL_lose_context restore the context')
  canvas[Symbol.dispose]()
  await nextTask()
  t.equal(lostEvents, 1, 'disposing it again fires nothing')
  t.end()
})

tape('context loss: headless-gl\'s extensions stay the same through a loss and work on the restored context, as WEBGL_lose_context does', async function (t) {
  const gl = createContext(2, 2)
  const lose = gl.getExtension('WEBGL_lose_context')
  const resize = gl.getExtension('STACKGL_resize_drawingbuffer')
  const destroy = gl.getExtension('STACKGL_destroy_context')

  await loseRestorably(gl)
  t.equal(gl.getExtension('STACKGL_resize_drawingbuffer'), resize, 'getExtension gives the same objects while the context is lost')
  t.equal(gl.getExtension('STACKGL_destroy_context'), destroy)
  resize.resize(5, 6)
  t.deepEqual([gl.canvas.width, gl.canvas.height], [5, 6], 'STACKGL_resize_drawingbuffer sets the canvas\'s size while it\'s lost')
  t.deepEqual([gl.drawingBufferWidth, gl.drawingBufferHeight], [0, 0], 'though the lost context has no drawing buffer')
  t.throws(() => resize.resize(0, 6), /Invalid surface dimensions/, 'and throws for a width or height below 1, as on a live context')
  gl.canvas.width = 3
  await restore(gl, lose)
  t.equal(gl.drawingBufferWidth, 3, 'the restored context has the size its canvas was given while it was lost, by either, as in browsers')
  t.equal(gl.drawingBufferHeight, 6)
  t.equal(gl.getExtension('STACKGL_resize_drawingbuffer'), resize, 'getExtension gives the restored context the same objects')
  t.equal(gl.getExtension('STACKGL_destroy_context'), destroy)

  resize.resize(5, 5)
  t.equal(gl.drawingBufferWidth, 5, 'STACKGL_resize_drawingbuffer resizes the restored context')
  destroy.destroy()
  t.ok(gl.isContextLost(), 'and STACKGL_destroy_context destroys it')
  t.end()
})

tape('context loss: STACKGL_destroy_context from before a loss stops the context from being restored', async function (t) {
  const gl = createContext(2, 2)
  const lose = gl.getExtension('WEBGL_lose_context')
  const destroy = gl.getExtension('STACKGL_destroy_context')

  await loseRestorably(gl)
  destroy.destroy()
  lose.restoreContext()
  t.equal(gl.getError(), gl.CONTEXT_LOST_WEBGL)
  t.equal(gl.getError(), gl.INVALID_OPERATION, 'restoreContext sets INVALID_OPERATION, as after disposing the canvas')
  await nextTask()
  t.ok(gl.isContextLost(), 'so it stays lost')
  t.end()
})

tape('context loss: a lost context still gives headless-gl\'s own extensions, so it can be destroyed after a library loses it', async function (t) {
  const gl = createContext(2, 2)
  const lose = gl.getExtension('WEBGL_lose_context')

  await loseRestorably(gl)
  t.equal(gl.getExtension('OES_vertex_array_object'), null, 'getExtension returns null for the spec\'s extensions')
  const resize = gl.getExtension('STACKGL_resize_drawingbuffer')
  const destroy = gl.getExtension('STACKGL_destroy_context')
  t.ok(resize && destroy, 'but gives STACKGL_resize_drawingbuffer and STACKGL_destroy_context')
  t.equal(gl.getExtension('stackgl_destroy_context'), destroy, 'the same object each time, whatever the name\'s case')
  resize.resize(5, 5)
  t.equal(gl.canvas.width, 5, 'its STACKGL_resize_drawingbuffer sets the canvas\'s size')
  t.doesNotThrow(() => destroy.destroy(), 'and its STACKGL_destroy_context can be called')
  lose.restoreContext()
  t.equal(gl.getError(), gl.CONTEXT_LOST_WEBGL)
  t.equal(gl.getError(), gl.INVALID_OPERATION, 'which stops the context from being restored, as disposing its canvas does')
  await nextTask()
  t.ok(gl.isContextLost(), 'so it stays lost')
  t.end()
})

tape('context loss: methods taken from a context, or replaced on it, stay as they are through a loss and a restore, as in browsers', async function (t) {
  const gl = createContext(1, 1)
  const lose = gl.getExtension('WEBGL_lose_context')
  const { clearColor, clear, readPixels } = gl
  const getError = function () { return 'replaced' }
  gl.getError = getError

  await loseRestorably(gl)
  t.doesNotThrow(() => clear(gl.COLOR_BUFFER_BIT), 'a method taken from the context does nothing while it\'s lost')
  t.equal(gl.getError, getError, 'a replaced method stays replaced')

  await restore(gl, lose)
  t.equal(gl.getError, getError, 'and stays replaced once the context is restored')
  clearColor(1, 0, 0, 1)
  clear(gl.COLOR_BUFFER_BIT)
  const pixel = new Uint8Array(4)
  readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
  t.deepEqual([...pixel], [255, 0, 0, 255], 'methods taken from it before the loss work on the restored context')
  gl.getExtension('STACKGL_destroy_context').destroy()
  t.end()
})

tape('context loss: an error while restoring a context fires webglcontextcreationerror, and the context stays lost', async function (t) {
  const gl = createContext(1, 1)
  const lose = gl.getExtension('WEBGL_lose_context')
  await loseRestorably(gl)
  // Any error, not only a failure to create the context, which the process can't catch, since the restore runs in a task of its own.
  gl.canvas._createContext = () => { throw new Error('Something went wrong.') }
  const event = await new Promise(resolve => {
    gl.canvas.addEventListener('webglcontextcreationerror', resolve, { once: true })
    lose.restoreContext()
  })
  t.equal(event.statusMessage, 'Something went wrong.', 'the event gives the error\'s message')
  t.ok(gl.isContextLost(), 'and the context stays lost')
  t.end()
})

tape('context loss: a lost WebGL2 context\'s clientWaitSync returns WAIT_FAILED, as in Chromium', async function (t) {
  const gl = createContext(1, 1, {}, { contextType: 'webgl2' })
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
  gl.getExtension('WEBGL_lose_context').loseContext()
  t.equal(gl.clientWaitSync(sync, 0, 0), gl.WAIT_FAILED)
  await nextTask()
  t.end()
})

tape('context loss: WebGL1 extensions from before a loss do nothing', async function (t) {
  const gl = createContext(1, 1)
  const lose = gl.getExtension('WEBGL_lose_context')
  const vertexArrays = gl.getExtension('OES_vertex_array_object')
  const instancing = gl.getExtension('ANGLE_instanced_arrays')
  const vao = vertexArrays.createVertexArrayOES()
  vertexArrays.bindVertexArrayOES(vao)
  vertexArrays.bindVertexArrayOES(null)

  await loseRestorably(gl)
  t.equal(gl.getError(), gl.CONTEXT_LOST_WEBGL)
  const lostVao = vertexArrays.createVertexArrayOES()
  t.ok(lostVao, 'createVertexArrayOES still returns an object')
  t.notOk(vertexArrays.isVertexArrayOES(lostVao), 'which isn\'t a vertex array')
  t.doesNotThrow(() => {
    vertexArrays.bindVertexArrayOES(vao)
    vertexArrays.deleteVertexArrayOES(vao)
    instancing.vertexAttribDivisorANGLE(0, 1)
    instancing.drawArraysInstancedANGLE(gl.POINTS, 0, 1, 1)
  }, 'and the other methods do nothing')

  await restore(gl, lose)
  t.notOk(vertexArrays.isVertexArrayOES(vertexArrays.createVertexArrayOES()), 'they still do nothing once it\'s restored, since the spec disables a lost context\'s extensions')
  const restored = gl.getExtension('OES_vertex_array_object')
  t.notEqual(restored, vertexArrays, 'getExtension enables it again as a new object')
  const newVao = restored.createVertexArrayOES()
  restored.bindVertexArrayOES(newVao)
  t.ok(restored.isVertexArrayOES(newVao), 'which works')
  restored.bindVertexArrayOES(vao)
  t.equal(gl.getError(), gl.INVALID_OPERATION, 'and sets INVALID_OPERATION for a vertex array from before the loss')
  gl.getExtension('STACKGL_destroy_context').destroy()
  t.end()
})

tape('context loss: disposing the canvas of a lost context stops it from being restored', async function (t) {
  const canvas = createContext.createCanvas(1, 1)
  const gl = canvas.getContext('webgl')
  const lose = gl.getExtension('WEBGL_lose_context')
  let restoredEvents = 0
  canvas.addEventListener('webglcontextrestored', () => { restoredEvents++ })

  await loseRestorably(gl)
  canvas[Symbol.dispose]()
  lose.restoreContext()
  t.equal(gl.getError(), gl.CONTEXT_LOST_WEBGL)
  t.equal(gl.getError(), gl.INVALID_OPERATION, 'restoreContext sets INVALID_OPERATION')
  await nextTask()
  t.equal(restoredEvents, 0, 'and webglcontextrestored doesn\'t fire')
  t.ok(gl.isContextLost())
  t.end()
})

// Calls fn while there's no global setImmediate, as in browsers and Jest's jsdom environment, and puts it back after.
function withoutGlobalSetImmediate (fn) {
  const saved = globalThis.setImmediate
  delete globalThis.setImmediate
  try {
    fn()
  } finally {
    globalThis.setImmediate = saved
  }
}

tape('context loss: losing, restoring, and destroying a context work without a global setImmediate', async function (t) {
  const gl = createContext(2, 2)
  const lose = gl.getExtension('WEBGL_lose_context')
  let lostEvents = 0
  gl.canvas.addEventListener('webglcontextlost', event => {
    lostEvents++
    event.preventDefault()
  })

  t.doesNotThrow(() => withoutGlobalSetImmediate(() => lose.loseContext()), 'loseContext doesn\'t throw')
  await nextTask()
  t.equal(lostEvents, 1, 'and webglcontextlost fires after this task')

  const restored = new Promise(resolve => gl.canvas.addEventListener('webglcontextrestored', resolve, { once: true }))
  t.doesNotThrow(() => withoutGlobalSetImmediate(() => lose.restoreContext()), 'restoreContext doesn\'t throw')
  await restored
  t.notOk(gl.isContextLost(), 'and the context is restored')

  const destroy = gl.getExtension('STACKGL_destroy_context')
  t.doesNotThrow(() => withoutGlobalSetImmediate(() => destroy.destroy()), 'STACKGL_destroy_context doesn\'t throw')
  await nextTask()
  t.equal(lostEvents, 2, 'and webglcontextlost fires after this task')
  t.ok(gl.isContextLost())
  t.end()
})

// Calls fn with the global setImmediate replaced, as fake timers such as Jest's replace it, and returns the callbacks it was given.
function withFakeSetImmediate (fn) {
  const saved = globalThis.setImmediate
  const callbacks = []
  globalThis.setImmediate = callback => callbacks.push(callback)
  try {
    fn()
  } finally {
    globalThis.setImmediate = saved
  }
  return callbacks
}

tape('context loss: losses and restores are scheduled with the global setImmediate, so fake timers control them', async function (t) {
  const gl = createContext(2, 2)
  const lose = gl.getExtension('WEBGL_lose_context')
  let lostEvents = 0
  let restoredEvents = 0
  gl.canvas.addEventListener('webglcontextlost', event => {
    lostEvents++
    event.preventDefault()
  })
  gl.canvas.addEventListener('webglcontextrestored', () => restoredEvents++)

  const lost = withFakeSetImmediate(() => lose.loseContext())
  await nextTask()
  t.equal(lostEvents, 0, 'webglcontextlost waits for the fake setImmediate')
  lost.forEach(callback => callback())
  t.equal(lostEvents, 1, 'and fires when its callback runs')

  const restored = withFakeSetImmediate(() => lose.restoreContext())
  await nextTask()
  t.equal(restoredEvents, 0, 'so does webglcontextrestored')
  restored.forEach(callback => callback())
  t.equal(restoredEvents, 1, 'which fires when its callback runs')
  t.notOk(gl.isContextLost(), 'and the context is restored')
  gl.getExtension('STACKGL_destroy_context').destroy()
  t.end()
})

// Simulates a GPU reset of gl's context, through ANGLE's GL_CHROMIUM_lose_context, which loses it as a reset does, and with deviceWide, a loss of its device, which loses every context on its display. Returns false where the backend has no reset notification, as macOS's OpenGL hasn't, so a context can't find out about a reset.
function simulateReset (gl, deviceWide = false) {
  return unwrapContext(gl)._simulateResetForTesting(deviceWide)
}

const hasResetNotification = (() => {
  const probe = createContext(1, 1)
  const simulated = simulateReset(probe)
  probe.getExtension('STACKGL_destroy_context').destroy()
  return simulated
})()
const resetOptions = { skip: !hasResetNotification }

// Loses gl's context in ANGLE, as newer ANGLE does itself after an error from the driver, with or without reset notification.
function loseInANGLE (gl) {
  unwrapContext(gl)._loseInANGLEForTesting()
}

// Replaces the global setTimeout and clearTimeout, as fake timers do, until restore is called. Gives the timers set until then, each with its callback and delay, and whether it was cleared.
function fakeTimeouts () {
  const saved = { setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout }
  const timeouts = []
  globalThis.setTimeout = (callback, delay) => {
    const timeout = { callback, delay, cleared: false }
    timeouts.push(timeout)
    return timeout
  }
  globalThis.clearTimeout = timeout => {
    timeout.cleared = true
  }
  timeouts.restore = () => Object.assign(globalThis, saved)
  return timeouts
}

// Resolves after webglcontextlost has fired, with the timers set while it did.
async function lostEventTimeouts () {
  const timeouts = fakeTimeouts()
  try {
    await nextTask()
  } finally {
    timeouts.restore()
  }
  return timeouts
}

// The color of gl's drawing buffer's first pixel after clearing it to color.
function clearAndRead (gl, color) {
  gl.clearColor(...color)
  gl.clear(gl.COLOR_BUFFER_BIT)
  const pixel = new Uint8Array(4)
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
  return [...pixel]
}

tape('context loss: a GPU reset loses the context at the next check point, such as readPixels, as browsers lose it', resetOptions, async function (t) {
  const gl = createContext(2, 2)
  let lostEvent = null
  gl.canvas.addEventListener('webglcontextlost', event => {
    lostEvent = event
  })
  clearAndRead(gl, [1, 0, 0, 1])

  simulateReset(gl)
  gl.clear(gl.COLOR_BUFFER_BIT)
  t.equal(gl.drawingBufferWidth, 2, 'a call that isn\'t a check point, such as clear, doesn\'t find it')
  const pixel = new Uint8Array(4).fill(7)
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
  t.deepEqual([...pixel], [7, 7, 7, 7], 'readPixels finds it, and reads nothing, as for a lost context')
  t.equal(gl.drawingBufferWidth, 0, 'the context is lost then')
  t.ok(gl.isContextLost(), 'isContextLost says so')
  t.equal(gl.getError(), gl.CONTEXT_LOST_WEBGL, 'getError gives CONTEXT_LOST_WEBGL once')
  t.equal(gl.getError(), gl.NO_ERROR, 'and then NO_ERROR')
  t.equal(gl.getExtension('OES_vertex_array_object'), null, 'getExtension returns null for the spec\'s extensions')
  t.equal(lostEvent, null, 'webglcontextlost doesn\'t fire yet')
  await nextTask()
  t.ok(lostEvent && lostEvent.cancelable, 'it fires after this task, and is cancelable')
  t.equal(lostEvent && lostEvent.statusMessage, '', 'with no status message, as in Chrome')
  t.end()
})

tape('context loss: a context that ANGLE loses itself, as newer ANGLE does after an error from the driver, is lost at the next check point, with or without reset notification', async function (t) {
  const gl = createContext(2, 2)
  let lostEvent = null
  gl.canvas.addEventListener('webglcontextlost', event => {
    lostEvent = event
  })
  clearAndRead(gl, [1, 0, 0, 1])

  loseInANGLE(gl)
  gl.clear(gl.COLOR_BUFFER_BIT)
  t.equal(gl.drawingBufferWidth, 2, 'a call that isn\'t a check point, such as clear, doesn\'t find it')
  const pixel = new Uint8Array(4).fill(7)
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
  t.deepEqual([...pixel], [7, 7, 7, 7], 'readPixels finds it, and reads nothing, as for a lost context')
  t.equal(gl.drawingBufferWidth, 0, 'the context is lost then')
  t.ok(gl.isContextLost(), 'isContextLost says so')
  t.equal(gl.getError(), gl.CONTEXT_LOST_WEBGL, 'getError gives CONTEXT_LOST_WEBGL once')
  t.equal(gl.getError(), gl.NO_ERROR, 'and then NO_ERROR')
  await nextTask()
  t.ok(lostEvent && lostEvent.cancelable, 'webglcontextlost fires after this task, and is cancelable')
  t.end()
})

tape('context loss: a check point finds a context that ANGLE loses itself, with or without reset notification, after calls that read GL\'s errors, and after no calls at all', function (t) {
  const between = {
    'no call': () => {},
    // headless-gl reads GL's errors around its own calls, as for bindTexture, so the CONTEXT_LOST of ANGLE's call is no longer in GL.
    bindTexture: gl => gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  }
  // A poll as well as isContextLost, since code that polls can wait forever if the poll doesn't find the loss.
  const checkPoints = {
    isContextLost: gl => gl.isContextLost(),
    getQueryParameter: (gl, query) => gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)
  }
  for (const [calls, call] of Object.entries(between)) {
    for (const [checkPoint, check] of Object.entries(checkPoints)) {
      const gl = createContext(2, 2, {}, { contextType: 'webgl2' })
      const query = gl.createQuery()
      loseInANGLE(gl)
      call(gl)
      check(gl, query)
      t.equal(gl.drawingBufferWidth, 0, `after ${calls}, ${checkPoint} finds it`)
      t.equal(gl.getError(), gl.CONTEXT_LOST_WEBGL, 'and getError gives CONTEXT_LOST_WEBGL once')
      t.equal(gl.getError(), gl.NO_ERROR, 'and then NO_ERROR')
    }
  }
  t.end()
})

tape('context loss: the errors that a check point reads from GL stay for getError', function (t) {
  const gl = createContext(2, 2)
  // ANGLE sets these errors, not headless-gl.
  gl.enable(0x1234)
  gl.lineWidth(0)
  t.notOk(gl.isContextLost(), 'isContextLost, which is a check point, says the context isn\'t lost')
  const errors = [gl.getError(), gl.getError()].sort((a, b) => a - b)
  t.deepEqual(errors, [gl.INVALID_ENUM, gl.INVALID_VALUE], 'getError still gives the errors of the calls before it')
  t.equal(gl.getError(), gl.NO_ERROR, 'once each')
  gl.getExtension('STACKGL_destroy_context').destroy()
  t.end()
})

tape('context loss: after a GPU reset that no check point has found yet, create methods and fenceSync return objects, as in Chrome, and the calls that use them do nothing', resetOptions, function (t) {
  const gl = createContext(2, 2, {}, { contextType: 'webgl2' })
  const gl1 = createContext(2, 2)
  const timer = gl1.getExtension('EXT_disjoint_timer_query')
  const vertexArrays = gl1.getExtension('OES_vertex_array_object')
  const timerQueryPrototype = timer && Object.getPrototypeOf(timer.createQueryEXT())
  const vertexArrayPrototype = Object.getPrototypeOf(vertexArrays.createVertexArrayOES())
  simulateReset(gl)
  simulateReset(gl1)

  const created = {
    createBuffer: createContext.WebGLBuffer,
    createFramebuffer: createContext.WebGLFramebuffer,
    createProgram: createContext.WebGLProgram,
    createQuery: createContext.WebGLQuery,
    createRenderbuffer: createContext.WebGLRenderbuffer,
    createSampler: createContext.WebGLSampler,
    createTexture: createContext.WebGLTexture,
    createTransformFeedback: createContext.WebGLTransformFeedback,
    createVertexArray: createContext.WebGLVertexArrayObject
  }
  for (const [name, Class] of Object.entries(created)) {
    t.ok(gl[name]() instanceof Class, `${name} returns a ${Class.name}`)
  }
  t.ok(gl.createShader(gl.VERTEX_SHADER) instanceof createContext.WebGLShader, 'createShader returns a WebGLShader')
  t.ok(gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) instanceof createContext.WebGLSync, 'and so does fenceSync, with a WebGLSync')
  t.equal(Object.getPrototypeOf(vertexArrays.createVertexArrayOES()), vertexArrayPrototype, 'createVertexArrayOES returns a WebGLVertexArrayObjectOES')
  if (timer) {
    t.equal(Object.getPrototypeOf(timer.createQueryEXT()), timerQueryPrototype, 'createQueryEXT returns a WebGLTimerQueryEXT')
  }

  t.doesNotThrow(() => {
    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, 16, gl.STATIC_DRAW)
    gl.deleteBuffer(buffer)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.bindVertexArray(gl.createVertexArray())
    vertexArrays.bindVertexArrayOES(vertexArrays.createVertexArrayOES())
    if (timer) {
      // regl's profiler starts a query as soon as it has created it.
      timer.beginQueryEXT(timer.TIME_ELAPSED_EXT, timer.createQueryEXT())
      timer.endQueryEXT(timer.TIME_ELAPSED_EXT)
    }
  }, 'and the calls that use them do nothing')
  t.equal(gl.drawingBufferWidth, 2, 'the create methods aren\'t check points, so the context isn\'t lost yet')
  t.ok(gl.isContextLost(), 'until a check point finds the reset')
  t.ok(gl1.isContextLost(), 'in either context')
  gl.getExtension('STACKGL_destroy_context').destroy()
  gl1.getExtension('STACKGL_destroy_context').destroy()
  t.end()
})

tape('context loss: after a GPU reset that no check point has found yet, getExtension, resizing, and uploads neither crash nor throw', resetOptions, function (t) {
  // Extensions that ANGLE enables when they're asked for. It gave no extension string then, which crashed the process.
  const extensions = { webgl: 'OES_vertex_array_object', webgl2: 'EXT_color_buffer_float' }
  for (const [contextType, extension] of Object.entries(extensions)) {
    const gl = createContext(2, 2, {}, { contextType })
    simulateReset(gl)
    t.ok(gl.getExtension(extension), `${contextType}: getExtension gives ${extension}`)
    gl.canvas.width = 4
    t.equal(gl.drawingBufferWidth, 4, `${contextType}: setting the canvas's width resizes the drawing buffer`)
    gl.getExtension('STACKGL_resize_drawingbuffer').resize(8, 8)
    t.equal(gl.drawingBufferWidth, 8, `${contextType}: and so does STACKGL_resize_drawingbuffer`)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    t.doesNotThrow(() => {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 0, 0, 1, 1, 0)
    }, `${contextType}: texImage2D and copyTexImage2D do nothing`)
    t.ok(gl.isContextLost(), `${contextType}: and the next check point finds the reset`)
    gl.getExtension('STACKGL_destroy_context').destroy()
  }
  t.end()
})

tape('context loss: canceling webglcontextlost after a GPU reset restores the context a second later, without restoreContext, as in Chrome', resetOptions, async function (t) {
  const gl = createContext(2, 2, {}, { contextType: 'webgl2' })
  const lose = gl.getExtension('WEBGL_lose_context')
  let restoredEvents = 0
  gl.canvas.addEventListener('webglcontextlost', event => event.preventDefault())
  gl.canvas.addEventListener('webglcontextrestored', () => restoredEvents++)

  simulateReset(gl)
  t.ok(gl.isContextLost(), 'isContextLost finds the reset')
  const timeouts = await lostEventTimeouts()
  t.deepEqual(timeouts.map(timeout => timeout.delay), [1000], 'canceling webglcontextlost sets a timer for a second')
  t.equal(gl.getError(), gl.CONTEXT_LOST_WEBGL)
  lose.restoreContext()
  t.equal(gl.getError(), gl.NO_ERROR, 'restoreContext sets no error while it waits')
  await nextTask()
  t.ok(gl.isContextLost(), 'and doesn\'t restore the context sooner, as in Chrome')

  timeouts[0].callback()
  t.equal(restoredEvents, 1, 'when the timer fires, the context is restored, and webglcontextrestored fires')
  t.notOk(gl.isContextLost(), 'the context isn\'t lost')
  t.deepEqual(clearAndRead(gl, [0, 1, 0, 1]), [0, 255, 0, 255], 'and draws')
  gl.getExtension('STACKGL_destroy_context').destroy()
  t.end()
})

tape('context loss: after a GPU reset whose webglcontextlost isn\'t canceled, the context stays lost, and restoreContext sets no error, as in Chrome', resetOptions, async function (t) {
  const gl = createContext(2, 2)
  const lose = gl.getExtension('WEBGL_lose_context')

  simulateReset(gl)
  t.ok(gl.isContextLost())
  t.equal(gl.getError(), gl.CONTEXT_LOST_WEBGL)
  const timeouts = await lostEventTimeouts()
  t.equal(timeouts.length, 0, 'nothing waits to restore it')
  lose.restoreContext()
  t.equal(gl.getError(), gl.NO_ERROR, 'restoreContext sets no error, where it sets INVALID_OPERATION for a context that WEBGL_lose_context lost')
  await nextTask()
  t.ok(gl.isContextLost(), 'and the context stays lost')
  t.end()
})

tape('context loss: a restore after a GPU reset that fails is attempted again a second later, as in Chrome, and fires nothing', resetOptions, async function (t) {
  const gl = createContext(2, 2)
  let creationErrors = 0
  let restoredEvents = 0
  gl.canvas.addEventListener('webglcontextlost', event => event.preventDefault())
  gl.canvas.addEventListener('webglcontextcreationerror', () => creationErrors++)
  gl.canvas.addEventListener('webglcontextrestored', () => restoredEvents++)

  simulateReset(gl)
  gl.isContextLost()
  const timeouts = await lostEventTimeouts()
  gl.canvas._createContext = () => { throw new Error('The GPU isn\'t back yet.') }
  const retries = fakeTimeouts()
  try {
    timeouts[0].callback()
  } finally {
    retries.restore()
  }
  t.deepEqual(retries.map(timeout => timeout.delay), [1000], 'a failed attempt sets another timer for a second')
  t.equal(creationErrors, 0, 'and fires no webglcontextcreationerror')
  t.ok(gl.isContextLost(), 'the context stays lost until then')

  delete gl.canvas._createContext
  retries[0].callback()
  t.equal(restoredEvents, 1, 'the next attempt restores it')
  t.notOk(gl.isContextLost())
  gl.getExtension('STACKGL_destroy_context').destroy()
  t.end()
})

tape('context loss: destroying a context that a GPU reset lost stops it from being restored', resetOptions, async function (t) {
  const gl = createContext(2, 2)
  gl.canvas.addEventListener('webglcontextlost', event => event.preventDefault())

  simulateReset(gl)
  gl.isContextLost()
  const timeouts = await lostEventTimeouts()
  const restore = fakeTimeouts()
  try {
    gl.getExtension('STACKGL_destroy_context').destroy()
  } finally {
    restore.restore()
  }
  t.ok(timeouts[0].cleared, 'STACKGL_destroy_context clears the timer, so it doesn\'t keep the process alive')
  t.ok(gl.isContextLost(), 'and the context stays lost')
  t.end()
})

tape('context loss: every check point finds a GPU reset, and returns what a lost context\'s method does', resetOptions, async function (t) {
  const COMPLETION_STATUS_KHR = 0x91B1
  // Each gives what to set up before the reset, the call, and what it should return.
  const checkPoints = {
    isContextLost: [() => {}, gl => gl.isContextLost(), true],
    'getError after a call': [() => {}, gl => { gl.clear(gl.COLOR_BUFFER_BIT); return gl.getError() }, 'CONTEXT_LOST_WEBGL'],
    readPixels: [() => {}, gl => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)), undefined],
    finish: [() => {}, gl => gl.finish(), undefined],
    flush: [() => {}, gl => gl.flush(), undefined],
    clientWaitSync: [gl => gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), (gl, sync) => gl.clientWaitSync(sync, 0, 0), 'WAIT_FAILED'],
    getSyncParameter: [gl => gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), (gl, sync) => gl.getSyncParameter(sync, gl.SYNC_STATUS), null],
    getQueryParameter: [gl => {
      const query = gl.createQuery()
      gl.beginQuery(gl.ANY_SAMPLES_PASSED, query)
      gl.endQuery(gl.ANY_SAMPLES_PASSED)
      return query
    }, (gl, query) => gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE), null],
    getBufferSubData: [gl => {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
      gl.bufferData(gl.ARRAY_BUFFER, 4, gl.STATIC_DRAW)
    }, gl => gl.getBufferSubData(gl.ARRAY_BUFFER, 0, new Uint8Array(4)), undefined],
    'getShaderParameter with COMPLETION_STATUS_KHR': [gl => gl.createShader(gl.VERTEX_SHADER), (gl, shader) => gl.getShaderParameter(shader, COMPLETION_STATUS_KHR), true],
    'getProgramParameter with COMPLETION_STATUS_KHR': [gl => gl.createProgram(), (gl, program) => gl.getProgramParameter(program, COMPLETION_STATUS_KHR), true]
  }
  for (const [name, [setUp, call, expected]] of Object.entries(checkPoints)) {
    const gl = createContext(2, 2, {}, { contextType: 'webgl2' })
    const object = setUp(gl)
    simulateReset(gl)
    const result = call(gl, object)
    t.equal(gl.drawingBufferWidth, 0, `${name} finds the reset`)
    t.equal(result, typeof expected === 'string' ? gl[expected] : expected, `and returns ${typeof expected === 'string' ? expected : expected}`)
  }

  // A HeadlessCanvas, and another library's canvas that wraps a headless-gl context, which texture uploads read through getContext.
  const canvases = {
    'a HeadlessCanvas': gl => gl.canvas,
    'another library\'s canvas': gl => ({ width: 2, height: 2, getContext: type => type === 'webgl' ? gl : null })
  }
  const other = createContext(2, 2, {}, { contextType: 'webgl2' })
  const texture = other.createTexture()
  other.bindTexture(other.TEXTURE_2D, texture)
  other.bindFramebuffer(other.FRAMEBUFFER, other.createFramebuffer())
  for (const [name, canvasOf] of Object.entries(canvases)) {
    const gl = createContext(2, 2)
    clearAndRead(gl, [1, 0, 0, 1])
    simulateReset(gl)
    other.texImage2D(other.TEXTURE_2D, 0, other.RGBA, other.RGBA, other.UNSIGNED_BYTE, canvasOf(gl))
    t.equal(gl.drawingBufferWidth, 0, `uploading ${name} finds the reset of its context`)
    other.framebufferTexture2D(other.FRAMEBUFFER, other.COLOR_ATTACHMENT0, other.TEXTURE_2D, texture, 0)
    const pixel = new Uint8Array(4).fill(7)
    other.readPixels(0, 0, 1, 1, other.RGBA, other.UNSIGNED_BYTE, pixel)
    t.deepEqual([...pixel], [0, 0, 0, 0], 'and uploads transparent black, as for a lost context')
  }
  other.getExtension('STACKGL_destroy_context').destroy()

  const gl1 = createContext(2, 2)
  const timer = gl1.getExtension('EXT_disjoint_timer_query')
  if (timer) {
    const query = timer.createQueryEXT()
    timer.beginQueryEXT(timer.TIME_ELAPSED_EXT, query)
    timer.endQueryEXT(timer.TIME_ELAPSED_EXT)
    simulateReset(gl1)
    t.equal(timer.getQueryObjectEXT(query, timer.QUERY_RESULT_AVAILABLE_EXT), null, 'EXT_disjoint_timer_query\'s getQueryObjectEXT finds the reset too, and returns null')
    t.equal(gl1.drawingBufferWidth, 0)
  }
  await nextTask()
  t.end()
})

tape('context loss: destroying a context deletes its textures, which the other contexts on its backend share, even after a GPU reset', function (t) {
  const result = JSON.parse(execFileSync(process.execPath, [path.join(__dirname, 'util', 'shared-textures.js')], { encoding: 'utf8' }))
  if (!result.shared) {
    t.skip('this backend\'s contexts don\'t share textures')
    t.end()
    return
  }
  t.ok(result.shared, 'another context on the backend has a context\'s texture, in a process of its own')
  t.ok(result.deletedWhenDestroyed, 'until it\'s destroyed')
  t.ok(result.deletedAfterLoseContext, 'or lost with WEBGL_lose_context and destroyed')
  if (result.simulated) {
    t.ok(result.deletedAfterReset, 'or lost to a GPU reset, which ANGLE simulates, and destroyed')
  }
  t.end()
})

tape('context loss: a loss of the device loses every context on it, whose calls do nothing until a check point finds it, and canceling webglcontextlost restores them', resetOptions, function (t) {
  const output = execFileSync(process.execPath, [path.join(__dirname, 'util', 'device-loss.js')], { encoding: 'utf8' })
  const result = JSON.parse(output)
  t.ok(result.simulated, 'the loss is simulated, in a process of its own, since it loses every context on the display')
  t.equal(result.otherCallsThrew, null, 'the other context\'s calls don\'t throw')
  t.equal(result.otherWidthBeforeCheckPoint, 2, 'nor find the loss, unless they\'re check points')
  t.ok(result.otherLost, 'isContextLost finds it')
  t.ok(result.lost, 'as it does for the context whose device loss was simulated')
  t.ok(result.restoreTime >= 900, `both are restored a second later, on the display initialized again: ${result.restoreTime} ms`)
  t.deepEqual(result.drawn, [[0, 255, 0, 255], [0, 255, 0, 255]], 'and draw')
  t.end()
})
