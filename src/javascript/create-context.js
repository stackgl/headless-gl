const bits = require('bit-twiddle')
const { backendsToTry, withSwiftShaderDriverFiles } = require('./backend')
const { NativeWebGLRenderingContext, debug } = require('./native-gl')
const { WebGLContextAttributes } = require('./webgl-context-attributes')
const { WebGLRenderingContextHelper, wrapContext } = require('./webgl-rendering-context')
const { WebGLTextureUnit } = require('./webgl-texture-unit')
const { WebGLVertexArrayObjectState, WebGLVertexArrayGlobalState } = require('./webgl-vertex-attribute')

let CONTEXT_COUNTER = 0

// Context attributes are a WebIDL dictionary in browsers, so an attribute that's undefined gets its default, as a missing one does, and any other value is converted to a boolean.
function flag (options, name, dflt) {
  if (!options || typeof options !== 'object' || options[name] === undefined) {
    return dflt
  }
  return !!options[name]
}

const POWER_PREFERENCES = ['default', 'low-power', 'high-performance']

// powerPreference is a WebIDL enum, so a value that isn't one of its strings throws a TypeError, as in browsers. createGL's contextType is checked the same way, and both default to their first value.
function enumOption (options, name, values) {
  if (!options || typeof options !== 'object' || options[name] === undefined) {
    return values[0]
  }
  const value = String(options[name])
  if (!values.includes(value)) {
    throw new TypeError(`Couldn't create a WebGL context: ${name} must be one of ${values.join(', ')}, got ${value}.`)
  }
  return value
}

function creationError (message) {
  const error = new Error(message)
  error.code = 'HEADLESS_GL_CONTEXT_CREATION_FAILED'
  return error
}

// The renderers that render on the CPU, which failIfMajorPerformanceCaveat refuses, as browsers do: Mesa's llvmpipe and softpipe, SwiftShader, Windows's WARP, and Apple's software renderer.
const CPU_RENDERERS = /llvmpipe|softpipe|SwiftShader|Microsoft Basic Render Driver|Apple Software Renderer/i

// ANGLE's renderer string for a native context, which names the driver. The context's own getParameter gives a fixed RENDERER.
function nativeRenderer (ctx) {
  return NativeWebGLRenderingContext.prototype.getParameter.call(ctx, ctx.RENDERER)
}

// Creates the native context on the first of the backends that the canvas's backend allows that works, which for 'auto' can be one of several.
// With failIfMajorPerformanceCaveat, a backend whose context would render on the CPU doesn't count as working.
// When none works, the error lists each backend with its reason, including those 'auto' couldn't try here. With NODE_DEBUG=gl, each one's reason is printed as it fails, after what ANGLE logged, and so is the backend that works.
// highPerformance says whether the context's powerPreference is 'high-performance', which asks Metal for a discrete GPU, on a Mac that has one.
function createNativeContext (canvas, contextType, failIfMajorPerformanceCaveat, highPerformance) {
  let backends
  try {
    backends = backendsToTry(canvas._backend || 'auto')
  } catch (error) {
    throw creationError(`Couldn't create a WebGL context: ${error.message}`)
  }
  // Each backend that couldn't be used, with the reason, for the message. NODE_DEBUG=gl prints the reason as each one fails.
  const failures = []
  const fail = (backend, reason) => {
    failures.push({ backend, reason })
    debug('%s failed: %s', backend, reason)
  }
  let refusedCPU = false
  for (const { backend, reason } of backends) {
    if (reason) {
      failures.push({ backend, reason })
      continue
    }
    let ctx
    try {
      ctx = withSwiftShaderDriverFiles(backend, () => new WebGLRenderingContextHelper(contextType, backend, highPerformance))
    } catch (error) {
      fail(backend, error.message)
      continue
    }
    if (failIfMajorPerformanceCaveat) {
      let renderer
      try {
        renderer = nativeRenderer(ctx)
      } catch (error) {
        ctx.destroy()
        fail(backend, `Couldn't get its renderer: ${error.message}`)
        continue
      }
      // The reason gives ANGLE's whole renderer string, as Chrome's message gives GL_RENDERER.
      if (CPU_RENDERERS.test(renderer)) {
        ctx.destroy()
        refusedCPU = true
        fail(backend, `Renders on the CPU, with ${renderer}`)
        continue
      }
    }
    if (debug.enabled) {
      let renderer
      try {
        renderer = nativeRenderer(ctx)
      } catch (error) {
        renderer = `a renderer it couldn't name: ${error.message}`
      }
      debug('created a %s context on %s, with %s', contextType, backend, renderer)
    }
    return ctx
  }
  // backendsToTry has already ruled out the backends that aren't available here, and its error lists the ones that are, so these failures come from the system, such as an X server that can't be used, and their reasons say why.
  // The message lists them one to a line, whether there's one or several.
  const lines = failures.map(({ backend, reason }) => `- ${backend}: ${reason}`)
  if (refusedCPU) {
    lines.push('failIfMajorPerformanceCaveat is true, which refuses backends that render on the CPU.')
  }
  throw creationError(`Couldn't create a WebGL context:\n${lines.join('\n')}`)
}

// Creates a context of the type contextType names, 'webgl' or 'webgl2', with a drawing buffer of the canvas's size, at least 1x1 and no larger than the GPU allows, on the canvas's backend, and makes it the canvas's context.
// It throws an Error with the code HEADLESS_GL_CONTEXT_CREATION_FAILED when the context can't be created, or with failIfMajorPerformanceCaveat would render on the CPU, and a TypeError for an invalid powerPreference.
// When WEBGL_lose_context restores a context, wrapper is the lost context's wrapper, which gets the new context, and extensions are the extensions that stay enabled.
function createContextFor (canvas, attributes, contextType, wrapper, extensions) {
  const contextAttributes = new WebGLContextAttributes(
    flag(attributes, 'alpha', true),
    flag(attributes, 'depth', true),
    flag(attributes, 'stencil', false),
    flag(attributes, 'antialias', true),
    flag(attributes, 'premultipliedAlpha', true),
    flag(attributes, 'preserveDrawingBuffer', false),
    enumOption(attributes, 'powerPreference', POWER_PREFERENCES),
    flag(attributes, 'failIfMajorPerformanceCaveat', false),
    flag(attributes, 'desynchronized', false),
    flag(attributes, 'xrCompatible', false))

  const ctx = createNativeContext(canvas, contextType, contextAttributes.failIfMajorPerformanceCaveat, contextAttributes.powerPreference === 'high-performance')

  ctx._ = CONTEXT_COUNTER++

  ctx._contextAttributes = contextAttributes
  ctx._canvas = canvas
  // Whether texture uploads copy WebGL canvases on the GPU, which on a renderer that renders on the CPU is slower than reading them back. _copyCanvas explains it. A context whose renderer can't be read reads them back.
  try {
    ctx._gpuCanvasCopies = !CPU_RENDERERS.test(nativeRenderer(ctx))
  } catch (error) {
    ctx._gpuCanvasCopies = false
  }

  ctx._destroyed = false
  ctx._extensions = Object.assign({}, extensions)
  ctx._programs = {}
  ctx._shaders = {}
  ctx._buffers = {}
  ctx._textures = {}
  ctx._framebuffers = {}
  ctx._renderbuffers = {}

  ctx._activeProgram = null
  ctx._activeFramebuffers = { read: null, draw: null }
  ctx._activeRenderbuffer = null
  ctx._checkStencil = false
  ctx._stencilState = true

  if (contextType === 'webgl2') {
    ctx._vaos = {}
    ctx._activeVertexArrayObject = null
    ctx._queries = {}
    ctx._samplers = {}
    ctx._transformFeedbacks = {}
  }

  // Initialize texture units
  const numTextures = ctx.getParameter(ctx.MAX_COMBINED_TEXTURE_IMAGE_UNITS)
  ctx._textureUnits = new Array(numTextures)
  for (let i = 0; i < numTextures; ++i) {
    ctx._textureUnits[i] = new WebGLTextureUnit(ctx, i)
  }
  ctx._activeTextureUnit = 0
  ctx.activeTexture(ctx.TEXTURE0)

  ctx._errorStack = []

  // Vertex array attributes that are in vertex array objects.
  ctx._defaultVertexObjectState = new WebGLVertexArrayObjectState(ctx)
  ctx._vertexObjectState = ctx._defaultVertexObjectState

  // Vertex array attibures that are not in vertex array objects.
  ctx._vertexGlobalState = new WebGLVertexArrayGlobalState(ctx)

  // Store limits
  ctx._maxTextureSize = ctx.getParameter(ctx.MAX_TEXTURE_SIZE)
  ctx._maxTextureLevel = bits.log2(bits.nextPow2(ctx._maxTextureSize))
  ctx._maxCubeMapSize = ctx.getParameter(ctx.MAX_CUBE_MAP_TEXTURE_SIZE)
  ctx._maxCubeMapLevel = bits.log2(bits.nextPow2(ctx._maxCubeMapSize))

  // Unpack alignment
  ctx._unpackAlignment = 4
  ctx._packAlignment = 4

  // Allocate framebuffer, no larger than the GPU allows
  const [maxWidth, maxHeight] = ctx._maxDrawingBufferSize()
  const width = Math.min(Math.max(canvas.width, 1), maxWidth)
  const height = Math.min(Math.max(canvas.height, 1), maxHeight)
  ctx.drawingBufferWidth = width
  ctx.drawingBufferHeight = height
  ctx._allocateDrawingBuffer(width, height)

  const attrib0Buffer = ctx.createBuffer()
  ctx._attrib0Buffer = attrib0Buffer

  // Initialize defaults
  ctx.bindBuffer(ctx.ARRAY_BUFFER, null)
  ctx.bindBuffer(ctx.ELEMENT_ARRAY_BUFFER, null)
  ctx.bindFramebuffer(ctx.FRAMEBUFFER, null)
  ctx.bindRenderbuffer(ctx.RENDERBUFFER, null)

  // Set viewport and scissor
  ctx.viewport(0, 0, width, height)
  ctx.scissor(0, 0, width, height)

  // Clear buffers
  ctx.clearDepth(1)
  ctx.clearColor(0, 0, 0, 0)
  ctx.clearStencil(0)
  ctx.clear(ctx.COLOR_BUFFER_BIT | ctx.DEPTH_BUFFER_BIT | ctx.STENCIL_BUFFER_BIT)

  const gl = wrapContext(ctx, wrapper)
  canvas._context = gl
  return gl
}

module.exports = { createContextFor, enumOption }
