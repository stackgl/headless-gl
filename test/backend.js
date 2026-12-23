'use strict'

const { execFileSync } = require('node:child_process')
const path = require('node:path')
const tape = require('tape')
const createContext = require('../index')
const { createCanvas, HeadlessCanvas } = createContext
const { WebGLRenderingContextHelper, unwrapContext } = require('../src/javascript/webgl-rendering-context')
const { backendsToTry } = require('../src/javascript/backend')

const RENDERERS = {
  opengl: /OpenGL/,
  metal: /Metal/,
  d3d11: /Direct3D11/,
  swiftshader: /SwiftShader/,
  opengles: /OpenGL ES/
}

// The renderers that render on the CPU, which failIfMajorPerformanceCaveat refuses.
const CPU_RENDERERS = /llvmpipe|softpipe|SwiftShader|Microsoft Basic Render Driver|Apple Software Renderer/i

// CI sets HEADLESS_GL_TEST_NO_GPU on runners without a GPU, where every backend renders on the CPU. There, the tests check that CPU_RENDERERS knows each renderer's name, rather than taking its word for which ones are on the CPU.
const NO_GPU = !!process.env.HEADLESS_GL_TEST_NO_GPU

// A backend that this OS never has.
const UNAVAILABLE = process.platform === 'darwin' ? 'd3d11' : 'metal'

function renderer (gl) {
  return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
}

function destroy (gl) {
  gl.getExtension('STACKGL_destroy_context').destroy()
}

// Runs a function with HEADLESS_GL_BACKEND set to a value, or unset for undefined, and puts it back afterwards, since CI runs the suite with it set.
function withBackendVariable (value, fn) {
  const saved = process.env.HEADLESS_GL_BACKEND
  if (value === undefined) {
    delete process.env.HEADLESS_GL_BACKEND
  } else {
    process.env.HEADLESS_GL_BACKEND = value
  }
  try {
    return fn()
  } finally {
    if (saved === undefined) {
      delete process.env.HEADLESS_GL_BACKEND
    } else {
      process.env.HEADLESS_GL_BACKEND = saved
    }
  }
}

// Whether this machine should be able to create a context on a backend, as far as the tests can tell.
function shouldWork (backend) {
  switch (backend) {
    case 'metal':
      // Apple silicon always has Metal. Intel Macs may not, as GitHub's Intel runners don't.
      return process.platform === 'darwin' && process.arch === 'arm64'
    case 'opengl':
      return process.platform === 'darwin' || (process.platform === 'linux' && !!process.env.DISPLAY)
    case 'd3d11':
      return process.platform === 'win32'
    case 'swiftshader':
      // Linux builds include SwiftShader, so it should always work there. Other builds only have it when its files are copied next to the addon, as CI does on Windows and macOS for one step, which backendsToTry checks for.
      if (process.platform === 'linux') {
        return true
      }
      try {
        backendsToTry('swiftshader')
        return true
      } catch (error) {
        return false
      }
    case 'opengles':
      // It's in beta and needs Mesa's EGL, which the tests don't require, so it may or may not work on Linux.
      return false
  }
}

tape('backend: values that aren\'t backends throw a TypeError', function (t) {
  for (const backend of ['vulkan', 'Metal', '', 3, null]) {
    t.throws(() => createContext(1, 1, {}, { backend }), /The backend option must be one of auto, opengl, metal, d3d11, swiftshader, opengles/, `createGL with ${JSON.stringify(backend)}`)
    t.throws(() => createCanvas(1, 1, { backend }), TypeError, `createCanvas with ${JSON.stringify(backend)}`)
    t.throws(() => new HeadlessCanvas(1, 1, { backend }), TypeError, `new HeadlessCanvas with ${JSON.stringify(backend)}`)
  }
  t.end()
})

tape('backend: HEADLESS_GL_BACKEND chooses when the option is undefined', function (t) {
  withBackendVariable('metl', function () {
    t.throws(() => createCanvas(1, 1), /HEADLESS_GL_BACKEND must be one of auto, opengl, metal, d3d11, swiftshader, opengles, got metl/, 'a mistyped value throws a TypeError from createCanvas')
    t.throws(() => createContext(1, 1), TypeError, 'and from createGL')
    t.throws(() => createCanvas(1, 1, { backend: undefined }), TypeError, 'and when the option is undefined')
    t.ok(createCanvas(1, 1, { backend: 'auto' }), 'an explicit \'auto\' ignores it')
    t.ok(createCanvas(1, 1, { backend: UNAVAILABLE }), 'and so does any other explicit value')
  })
  withBackendVariable('', function () {
    const gl = createCanvas(1, 1).getContext('webgl')
    t.ok(gl, 'an empty value means \'auto\'')
    if (gl) {
      destroy(gl)
    }
  })
  withBackendVariable(UNAVAILABLE, function () {
    const canvas = createCanvas(1, 1)
    t.equal(canvas.getContext('webgl'), null, 'a backend that isn\'t available here makes getContext return null')
  })
  // The canvas keeps the backend the variable had when the canvas was created.
  const canvas = withBackendVariable(UNAVAILABLE, () => createCanvas(1, 1))
  t.equal(canvas.getContext('webgl'), null, 'a later change to the variable doesn\'t change a canvas\'s backend')
  t.end()
})

tape('backend: a backend that can\'t work here is a creation failure', function (t) {
  try {
    createContext(1, 1, {}, { backend: UNAVAILABLE })
    t.fail('createGL should throw')
  } catch (error) {
    t.equal(error.code, 'HEADLESS_GL_CONTEXT_CREATION_FAILED', 'createGL throws a creation error')
    t.ok(error.message.startsWith(`Couldn't create a WebGL context: the ${UNAVAILABLE} backend isn't available on ${process.platform}.`), `which names the backend: ${error.message}`)
    // Windows builds support only auto and d3d11, a list of two, with no commas.
    t.ok(/This build supports auto(, .+,)? and \w+\.$/.test(error.message), 'and lists the backends this build supports')
  }

  const canvas = createCanvas(1, 1, { backend: UNAVAILABLE })
  let statusMessage = null
  canvas.addEventListener('webglcontextcreationerror', event => {
    statusMessage = event.statusMessage
  })
  t.equal(canvas.getContext('webgl2'), null, 'getContext returns null')
  t.ok(statusMessage && statusMessage.includes(`the ${UNAVAILABLE} backend isn't available`), 'after firing webglcontextcreationerror with the reason')
  t.end()
})

tape('backend: each backend renders on what it names', function (t) {
  for (const backend of Object.keys(RENDERERS)) {
    let gl = null
    let error = null
    try {
      gl = createContext(1, 1, {}, { backend })
    } catch (e) {
      error = e
    }
    if (gl) {
      t.match(renderer(gl), RENDERERS[backend], `${backend}: ${renderer(gl)}`)
      gl.clearColor(0, 1, 0, 1)
      gl.clear(gl.COLOR_BUFFER_BIT)
      const pixel = new Uint8Array(4)
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
      t.deepEqual(Array.from(pixel), [0, 255, 0, 255], `${backend} draws`)
      destroy(gl)
    } else if (shouldWork(backend)) {
      t.fail(`${backend} should work here: ${error.message}`)
    } else {
      t.equal(error.code, 'HEADLESS_GL_CONTEXT_CREATION_FAILED', `${backend} isn't available here: ${error.message}`)
    }
  }
  t.end()
})

// The tests run in one process, so a test that can't create a context fails an assertion rather than throwing, which would end the whole run.
tape('backend: \'auto\' tries the system backend first', function (t) {
  let gl
  try {
    gl = createContext(1, 1, {}, { backend: 'auto' })
  } catch (error) {
    t.fail(error.message)
    t.end()
    return
  }
  const expected = process.platform === 'darwin'
    ? (process.arch === 'arm64' ? RENDERERS.metal : /Metal|OpenGL/)
    : process.platform === 'win32'
      ? RENDERERS.d3d11
      : (process.env.DISPLAY ? RENDERERS.opengl : RENDERERS.swiftshader)
  t.match(renderer(gl), expected, renderer(gl))
  t.doesNotMatch(renderer(gl), RENDERERS.opengles, 'and not the beta opengles')
  destroy(gl)
  t.end()
})

tape('backend: when ANGLE can\'t set up a backend, the error gives ANGLE\'s reason', function (t) {
  // createGL never asks ANGLE for a backend that this OS doesn't have, so this asks the native context for one directly. ANGLE rejects it, and says why through EGL_KHR_debug.
  try {
    // eslint-disable-next-line no-new
    new WebGLRenderingContextHelper('webgl', UNAVAILABLE)
    t.fail('the native context should throw')
  } catch (error) {
    t.ok(/^.+ \(egl(GetPlatformDisplay|Initialize): EGL_[A-Z_]+\)$/.test(error.message), `the native context throws with ANGLE's reason, then the EGL call and its error: ${error.message}`)
    t.notOk(/^Couldn't/.test(error.message), 'where the reason is ANGLE\'s, not what the call does')
  }
  t.end()
})

tape('backend: \'opengles\' is only on Linux', { skip: process.platform === 'linux' }, function (t) {
  try {
    destroy(createContext(1, 1, {}, { backend: 'opengles' }))
    t.fail('createGL should throw')
  } catch (error) {
    t.equal(error.code, 'HEADLESS_GL_CONTEXT_CREATION_FAILED', 'createGL throws a creation error')
    t.ok(error.message.startsWith(`Couldn't create a WebGL context: the opengles backend isn't available on ${process.platform}.`), error.message)
  }
  t.end()
})

// Whether each backend renders on the CPU depends on the machine, so the expectations come from the renderer it gets without the attribute.
tape('backend: failIfMajorPerformanceCaveat refuses a backend that renders on the CPU', function (t) {
  const attributes = { failIfMajorPerformanceCaveat: true }
  for (const backend of Object.keys(RENDERERS)) {
    let gl
    try {
      gl = createContext(1, 1, {}, { backend })
    } catch (error) {
      continue
    }
    const name = renderer(gl)
    destroy(gl)
    if (NO_GPU) {
      t.match(name, CPU_RENDERERS, `${backend} renders on the CPU on this machine without a GPU, so its renderer should count as a CPU renderer: ${name}`)
    }
    if (!CPU_RENDERERS.test(name)) {
      let withCaveat
      try {
        withCaveat = createContext(1, 1, attributes, { backend })
      } catch (error) {
        t.fail(`${backend}, on ${name}, should still create a context: ${error.message}`)
        continue
      }
      t.equal(renderer(withCaveat), name, `${backend}, on ${name}: the context is created as without it`)
      t.equal(withCaveat.getContextAttributes().failIfMajorPerformanceCaveat, true, 'and reports the attribute')
      destroy(withCaveat)
      continue
    }
    try {
      createContext(1, 1, attributes, { backend })
      t.fail(`${backend} renders on the CPU, with ${name}, so createGL should throw`)
    } catch (error) {
      t.equal(error.code, 'HEADLESS_GL_CONTEXT_CREATION_FAILED', `${backend}, on the CPU with ${name}: createGL throws a creation error`)
      t.equal(error.message, `Couldn't create a WebGL context:\n- ${backend}: Renders on the CPU, with ${name}\nfailIfMajorPerformanceCaveat is true, which refuses backends that render on the CPU.`, 'which says why')
    }
    const canvas = createCanvas(1, 1, { backend })
    let statusMessage = null
    canvas.addEventListener('webglcontextcreationerror', event => {
      statusMessage = event.statusMessage
    })
    t.equal(canvas.getContext('webgl', attributes), null, 'getContext returns null')
    t.ok(statusMessage && statusMessage.includes('failIfMajorPerformanceCaveat'), 'after firing webglcontextcreationerror with the reason')
  }
  t.end()
})

tape('backend: \'auto\' with failIfMajorPerformanceCaveat skips the backends that render on the CPU', function (t) {
  let gl
  try {
    gl = createContext(1, 1, { failIfMajorPerformanceCaveat: true }, { backend: 'auto' })
  } catch (error) {
    t.equal(error.code, 'HEADLESS_GL_CONTEXT_CREATION_FAILED', 'createGL throws a creation error')
    t.ok(error.message.includes(': Renders on the CPU, with '), `when what 'auto' tries renders on the CPU here: ${error.message}`)
    t.end()
    return
  }
  t.doesNotMatch(renderer(gl), CPU_RENDERERS, `or gives a context that doesn't: ${renderer(gl)}`)
  t.notOk(NO_GPU, 'which can\'t happen on a machine without a GPU')
  destroy(gl)
  t.end()
})

tape('backend: \'auto\' on Linux without an X server is SwiftShader', { skip: process.platform !== 'linux' }, function (t) {
  const env = Object.assign({}, process.env)
  delete env.DISPLAY
  delete env.HEADLESS_GL_BACKEND
  const script = 'const gl = require(process.argv[1])(1, 1); process.stdout.write(gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL))'
  const output = execFileSync(process.execPath, ['-e', script, path.join(__dirname, '..')], { env, encoding: 'utf8' })
  t.match(output, RENDERERS.swiftshader, output)
  t.end()
})

tape('backend: two backends in one process', function (t) {
  const working = Object.keys(RENDERERS).filter(shouldWork)
  if (working.length < 2) {
    t.skip(`only ${working.join(', ')} works here`)
    t.end()
    return
  }
  const [first, second] = working
  const a = createCanvas(2, 2, { backend: first }).getContext('webgl')
  const b = createCanvas(2, 2, { backend: second }).getContext('webgl2')
  if (!a || !b) {
    t.fail(`couldn't create a context on ${!a ? first : second}`)
    for (const gl of [a, b]) {
      if (gl) {
        destroy(gl)
      }
    }
    t.end()
    return
  }
  t.match(renderer(a), RENDERERS[first], `the first context is on ${first}`)
  t.match(renderer(b), RENDERERS[second], `the second context is on ${second}`)

  function draw (gl, r, g, b) {
    gl.clearColor(r, g, b, 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
    const pixel = new Uint8Array(4)
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
    return Array.from(pixel)
  }
  let interleaved = true
  for (let i = 0; i < 10; i++) {
    interleaved = interleaved &&
      draw(a, 1, 0, 0).join() === '255,0,0,255' &&
      draw(b, 0, 0, 1).join() === '0,0,255,255'
  }
  t.ok(interleaved, 'draws on each, interleaved, land on each')

  // An upload from the other backend's canvas copies its pixels.
  draw(a, 0, 1, 0)
  const texture = b.createTexture()
  b.bindTexture(b.TEXTURE_2D, texture)
  b.texImage2D(b.TEXTURE_2D, 0, b.RGBA, b.RGBA, b.UNSIGNED_BYTE, a.canvas)
  const framebuffer = b.createFramebuffer()
  b.bindFramebuffer(b.FRAMEBUFFER, framebuffer)
  b.framebufferTexture2D(b.FRAMEBUFFER, b.COLOR_ATTACHMENT0, b.TEXTURE_2D, texture, 0)
  const pixel = new Uint8Array(4)
  b.readPixels(0, 0, 1, 1, b.RGBA, b.UNSIGNED_BYTE, pixel)
  t.deepEqual(Array.from(pixel), [0, 255, 0, 255], `a texture on ${second} from ${first}'s canvas`)
  t.equal(b.getError(), b.NO_ERROR, 'no GL errors')

  destroy(a)
  b.bindFramebuffer(b.FRAMEBUFFER, null)
  t.deepEqual(draw(b, 1, 1, 0), [255, 255, 0, 255], 'destroying one leaves the other working')
  destroy(b)
  t.end()
})

// The d3d11 display is set up once per process, for its first d3d11 context, so this runs in a process of its own. On a machine without a GPU, such as GitHub's runners, d3d11 renders with WARP anyway, so there it shows that ANGLE takes the attribute.
// Whether two contexts share their textures, which contexts on one display do.
function sharesTextures (a, b) {
  return unwrapContext(a)._sharesTexturesWith(unwrapContext(b))
}

tape('backend: powerPreference \'high-performance\' puts a Metal context on a display of its own, which asks for a discrete GPU, and the other backends ignore it', async function (t) {
  for (const backend of Object.keys(RENDERERS)) {
    let fast
    try {
      fast = createContext(2, 2, { powerPreference: 'high-performance' }, { backend })
    } catch (error) {
      if (shouldWork(backend)) {
        t.fail(`${backend} should work here: ${error.message}`)
      }
      continue
    }
    const other = createContext(2, 2, {}, { backend })
    const fast2 = createContext(2, 2, { powerPreference: 'high-performance' }, { backend })
    const ownDisplay = backend === 'metal'
    t.match(renderer(fast), RENDERERS[backend], `${backend}: a high-performance context renders on ${renderer(fast)}`)
    t.equal(sharesTextures(fast, other), !ownDisplay, ownDisplay
      ? 'metal: it\'s on another display than a default context, so they don\'t share textures'
      : `${backend}: it's on the same display as a default context`)
    t.ok(sharesTextures(fast, fast2), `${backend}: and on the same display as another high-performance context`)

    // Uploading its canvas into the other context reads it back where they don't share textures.
    fast.clearColor(0, 1, 0, 1)
    fast.clear(fast.COLOR_BUFFER_BIT)
    other.bindTexture(other.TEXTURE_2D, other.createTexture())
    other.texImage2D(other.TEXTURE_2D, 0, other.RGBA, other.RGBA, other.UNSIGNED_BYTE, fast.canvas)
    other.bindFramebuffer(other.FRAMEBUFFER, other.createFramebuffer())
    other.framebufferTexture2D(other.FRAMEBUFFER, other.COLOR_ATTACHMENT0, other.TEXTURE_2D, other.getParameter(other.TEXTURE_BINDING_2D), 0)
    const pixel = new Uint8Array(4)
    other.readPixels(0, 0, 1, 1, other.RGBA, other.UNSIGNED_BYTE, pixel)
    t.deepEqual(Array.from(pixel), [0, 255, 0, 255], `${backend}: its canvas uploads into a default context`)

    if (ownDisplay) {
      // A restored context gets the attributes the lost one had, and so its display.
      const lose = fast.getExtension('WEBGL_lose_context')
      fast.canvas.addEventListener('webglcontextlost', event => event.preventDefault(), { once: true })
      lose.loseContext()
      await new Promise(resolve => setImmediate(resolve))
      await new Promise(resolve => {
        fast.canvas.addEventListener('webglcontextrestored', resolve, { once: true })
        lose.restoreContext()
      })
      t.equal(fast.getContextAttributes().powerPreference, 'high-performance', 'metal: a restored context is still high-performance')
      t.ok(sharesTextures(fast, fast2) && !sharesTextures(fast, other), 'metal: and on the high-performance display')
    }
    for (const gl of [fast, other, fast2]) {
      destroy(gl)
    }
  }
  t.end()
})

tape('backend: HEADLESS_GL_FORCE_WARP=1 makes d3d11 render with WARP', { skip: process.platform !== 'win32' }, function (t) {
  const env = Object.assign({}, process.env, { HEADLESS_GL_FORCE_WARP: '1' })
  const script = 'const gl = require(process.argv[1])(1, 1, {}, { backend: "d3d11" }); gl.clearColor(0, 1, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); const pixel = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); process.stdout.write(gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL) + "\\n" + pixel.join())'
  const [name, pixel] = execFileSync(process.execPath, ['-e', script, path.join(__dirname, '..')], { env, encoding: 'utf8' }).split('\n')
  t.match(name, /Microsoft Basic Render Driver/, name)
  t.equal(pixel, '0,255,0,255', 'and draws')
  t.end()
})
