'use strict'

// test/context-loss.js runs this in a process of its own, since it terminates the display that every context on the process's backend is on, as headless-gl does after the GPU device is lost, which would lose the contexts that other tests create when they're loaded.
// It simulates that loss with two contexts on the display, and prints what follows as JSON.
const createContext = require('../../index')
const { unwrapContext } = require('../../src/javascript/webgl-rendering-context')

// The color of gl's drawing buffer's first pixel after clearing it to color.
function clearAndRead (gl, color) {
  gl.clearColor(...color)
  gl.clear(gl.COLOR_BUFFER_BIT)
  const pixel = new Uint8Array(4)
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
  return [...pixel]
}

async function main () {
  const gl = createContext(2, 2)
  const other = createContext(2, 2, {}, { contextType: 'webgl2' })
  const restored = [gl, other].map(context => new Promise(resolve => {
    context.canvas.addEventListener('webglcontextlost', event => event.preventDefault())
    context.canvas.addEventListener('webglcontextrestored', resolve)
  }))
  clearAndRead(other, [1, 0, 0, 1])

  const result = { simulated: unwrapContext(gl)._simulateResetForTesting(true) }
  if (result.simulated) {
    try {
      other.clearColor(0, 0, 1, 1)
      other.clear(other.COLOR_BUFFER_BIT)
      other.createTexture()
      result.otherCallsThrew = null
    } catch (error) {
      result.otherCallsThrew = error.message
    }
    result.otherWidthBeforeCheckPoint = other.drawingBufferWidth
    result.otherLost = other.isContextLost()
    result.lost = gl.isContextLost()
    const start = Date.now()
    await Promise.all(restored)
    result.restoreTime = Date.now() - start
    result.drawn = [clearAndRead(gl, [0, 1, 0, 1]), clearAndRead(other, [0, 1, 0, 1])]
  }
  gl.getExtension('STACKGL_destroy_context').destroy()
  other.getExtension('STACKGL_destroy_context').destroy()
  process.stdout.write(JSON.stringify(result))
}

main()
