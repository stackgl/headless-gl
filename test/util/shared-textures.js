'use strict'

// test/context-loss.js runs this in a process of its own, as it does device-loss.js, since it simulates GPU resets.
// Contexts on a backend share their textures, so that uploads can copy one's drawing buffer into another's texture on the GPU, and a context's textures stay until it deletes them. This checks that destroying a context, lost or not, deletes them, and prints what it finds as JSON.
const createContext = require('../../index')
const { WebGLRenderingContextHelper, unwrapContext } = require('../../src/javascript/webgl-rendering-context')

// Whether a texture name is a texture in the display's share group, asked through gl, which a WebGLTexture of another context can't be.
const nativeIsTexture = Object.getPrototypeOf(WebGLRenderingContextHelper.prototype).isTexture
function isTexture (gl, name) {
  return nativeIsTexture.call(unwrapContext(gl), name)
}

// A context with a texture, which only exists once it's bound, and the texture's name.
function withTexture () {
  const gl = createContext(1, 1)
  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  return { gl, name: texture._ }
}

function destroy (gl) {
  gl.getExtension('STACKGL_destroy_context').destroy()
}

// Resolves after the tasks queued so far. A context that a GPU reset lost is destroyed after the task that found the loss.
function nextTask () {
  return new Promise(resolve => setImmediate(resolve))
}

async function main () {
  const result = {}
  const other = createContext(1, 1)

  const shared = withTexture()
  result.shared = isTexture(other, shared.name)
  destroy(shared.gl)
  result.deletedWhenDestroyed = !isTexture(other, shared.name)

  // WEBGL_lose_context destroys the native context at once, which deletes its textures, as destroying it does.
  const lost = withTexture()
  lost.gl.getExtension('WEBGL_lose_context').loseContext()
  destroy(lost.gl)
  result.deletedAfterLoseContext = !isTexture(other, lost.name)

  // A GPU reset loses the context in ANGLE too, which runs its calls again once it's made current, so that it deletes its textures itself after all.
  const reset = withTexture()
  result.simulated = unwrapContext(reset.gl)._simulateResetForTesting()
  if (result.simulated) {
    reset.gl.isContextLost()
    destroy(reset.gl)
    await nextTask()
    result.deletedAfterReset = !isTexture(other, reset.name)
  }
  destroy(other)
  process.stdout.write(JSON.stringify(result))
}

main()
