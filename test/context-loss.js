'use strict'

// Khronos's context-lost and context-lost-restored tests check WEBGL_lose_context on WebGL2 contexts. These check what they don't: STACKGL_destroy_context and a canvas's dispose, which lose a context for good, headless-gl's own extensions through a restore, and WebGL1's extensions.
const tape = require('tape')
const createContext = require('../index')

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
