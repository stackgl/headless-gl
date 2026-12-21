const HEADLESS_VERSION = require('../../package.json').version
const { gl, NativeWebGLRenderingContext, NativeWebGL } = require('./native-gl')
const { getANGLEInstancedArrays } = require('./extensions/angle-instanced-arrays')
const { getOESElementIndexUint } = require('./extensions/oes-element-index-unit')
const { getOESStandardDerivatives } = require('./extensions/oes-standard-derivatives')
const { getOESTextureFloat } = require('./extensions/oes-texture-float')
const { getOESTextureFloatLinear } = require('./extensions/oes-texture-float-linear')
const { getSTACKGLDestroyContext } = require('./extensions/stackgl-destroy-context')
const { getSTACKGLResizeDrawingBuffer } = require('./extensions/stackgl-resize-drawing-buffer')
const { getWebGLDrawBuffers } = require('./extensions/webgl-draw-buffers')
const { getEXTBlendMinMax } = require('./extensions/ext-blend-minmax')
const { getEXTTextureFilterAnisotropic } = require('./extensions/ext-texture-filter-anisotropic')
const { getEXTShaderTextureLod } = require('./extensions/ext-shader-texture-lod')
const { getOESVertexArrayObject } = require('./extensions/oes-vertex-array-object')
const { webgl1Methods, webgl2OnlyMethods } = require('./webgl-methods')
const {
  checkObject,
  checkNonNullObject,
  checkUniform,
  isValidString,
  uniformTypeSize,
  extractImageData,
  hasPixelData,
  convertImagePixels,
  convertsImagesTo,
  isInstanceOfType,
  isTypedArray,
  unpackTypedArray,
  convertPixels,
  validCubeTarget
} = require('./utils')

const { WebGLActiveInfo } = require('./webgl-active-info')
const { WebGLFramebuffer } = require('./webgl-framebuffer')
const { WebGLBuffer } = require('./webgl-buffer')
const { WebGLDrawingBufferWrapper } = require('./webgl-drawing-buffer-wrapper')
const { WebGLProgram } = require('./webgl-program')
const { WebGLQuery } = require('./webgl-query')
const { WebGLRenderbuffer } = require('./webgl-renderbuffer')
const { WebGLSampler } = require('./webgl-sampler')
const { WebGLShader } = require('./webgl-shader')
const { WebGLShaderPrecisionFormat } = require('./webgl-shader-precision-format')
const { WebGLSync } = require('./webgl-sync')
const { WebGLTexture } = require('./webgl-texture')
const { WebGLTransformFeedback } = require('./webgl-transform-feedback')
const { WebGLUniformLocation } = require('./webgl-uniform-location')
const { WebGLVertexArrayObject } = require('./webgl-vertex-array-object')
const { getEXTColorBufferFloat } = require('./extensions/ext-color-buffer-float')
const { getEXTFloatBlend } = require('./extensions/ext-float-blend')
const { getWebGLColorBufferFloat } = require('./extensions/webgl-color-buffer-float')
const { getWebGLDebugRendererInfo } = require('./extensions/webgl-debug-renderer-info')
const { getEXTFragDepth } = require('./extensions/ext-frag-depth')
const { getOESFboRenderMipmap } = require('./extensions/oes-fbo-render-mipmap')
const { getEXTTextureMirrorClampToEdge } = require('./extensions/ext-texture-mirror-clamp-to-edge')
const { getEXTDepthClamp } = require('./extensions/ext-depth-clamp')
const { getEXTsRGB } = require('./extensions/ext-srgb')
const { getEXTColorBufferHalfFloat } = require('./extensions/ext-color-buffer-half-float')
const { getOESTextureHalfFloat } = require('./extensions/oes-texture-half-float')
const { getOESTextureHalfFloatLinear } = require('./extensions/oes-texture-half-float-linear')
const { getWebGLDepthTexture } = require('./extensions/webgl-depth-texture')
const { getWebGLCompressedTextureS3TC } = require('./extensions/webgl-compressed-texture-s3tc')
const { getWebGLCompressedTextureS3TCsRGB } = require('./extensions/webgl-compressed-texture-s3tc-srgb')
const { getEXTTextureCompressionRGTC } = require('./extensions/ext-texture-compression-rgtc')
const { getEXTTextureCompressionBPTC } = require('./extensions/ext-texture-compression-bptc')
const { getWebGLProvokingVertex } = require('./extensions/webgl-provoking-vertex')
const { getOESDrawBuffersIndexed } = require('./extensions/oes-draw-buffers-indexed')
const { getWebGLMultiDraw } = require('./extensions/webgl-multi-draw')
const { getEXTClipControl } = require('./extensions/ext-clip-control')
const { getWebGLClipCullDistance } = require('./extensions/webgl-clip-cull-distance')
const { getWebGLCompressedTextureASTC } = require('./extensions/webgl-compressed-texture-astc')
const { getWebGLCompressedTextureETC } = require('./extensions/webgl-compressed-texture-etc')
const { getWebGLCompressedTextureETC1 } = require('./extensions/webgl-compressed-texture-etc1')
const { getWebGLCompressedTexturePVRTC } = require('./extensions/webgl-compressed-texture-pvrtc')
const { getEXTTextureNorm16 } = require('./extensions/ext-texture-norm16')
const { getKHRParallelShaderCompile, COMPLETION_STATUS_KHR } = require('./extensions/khr-parallel-shader-compile')
const { getEXTPolygonOffsetClamp } = require('./extensions/ext-polygon-offset-clamp')
const { getWebGLStencilTexturing } = require('./extensions/webgl-stencil-texturing')
const { getWebGLPolygonMode } = require('./extensions/webgl-polygon-mode')
const { getWebGLDebugShaders } = require('./extensions/webgl-debug-shaders')
const { getWebGLRenderSharedExponent } = require('./extensions/webgl-render-shared-exponent')
const { getEXTRenderSnorm } = require('./extensions/ext-render-snorm')
const { getEXTConservativeDepth } = require('./extensions/ext-conservative-depth')
const { getNVShaderNoperspectiveInterpolation } = require('./extensions/nv-shader-noperspective-interpolation')
const { getOESSampleVariables } = require('./extensions/oes-sample-variables')
const { getOESShaderMultisampleInterpolation } = require('./extensions/oes-shader-multisample-interpolation')
const { getWebGLBlendFuncExtended, SRC1_FACTORS } = require('./extensions/webgl-blend-func-extended')
const { getEXTDisjointTimerQuery } = require('./extensions/ext-disjoint-timer-query')
const { getEXTDisjointTimerQueryWebGL2, QUERY_COUNTER_BITS_EXT, TIMESTAMP_EXT } = require('./extensions/ext-disjoint-timer-query-webgl2')
const { WebGLLoseContext } = require('./extensions/webgl-lose-context')
const { LostContext, afterTask, createdName, watchForResets } = require('./lost-context')
const { isFloatPixels, sourceColorSpace, toColorSpace } = require('./color-spaces')

// The pixelFormats of float ImageData: the HTML spec's 'rgba-float16', and 'rgba-float32', which Chrome and @napi-rs/canvas also take.
const FLOAT_PIXEL_FORMATS = ['rgba-float16', 'rgba-float32']

// The longest uniform and attribute locations, from the WebGL 1.0 and 2.0 specs.
const WEBGL1_MAX_LOCATION_LENGTH = 256
const WEBGL2_MAX_LOCATION_LENGTH = 1024

// clientWaitSync's longest timeout in nanoseconds, which WebGL leaves to the implementation.
// Browsers keep it short or 0 so a page can't block its main thread, but blocking is fine in Node, so this is the largest integer a JavaScript number holds exactly: 2^53 - 1 nanoseconds, about 104 days.
const MAX_CLIENT_WAIT_TIMEOUT = Number.MAX_SAFE_INTEGER

// OES_texture_half_float's texture type, which differs from WebGL2's HALF_FLOAT.
const HALF_FLOAT_OES = 0x8D61
// WEBGL_depth_texture's type for DEPTH_STENCIL textures, the same as WebGL2's UNSIGNED_INT_24_8.
const UNSIGNED_INT_24_8_WEBGL = 0x84FA
// WebGL2's DRAW_BUFFER0, the same as WEBGL_draw_buffers' DRAW_BUFFER0_WEBGL.
const DRAW_BUFFER0 = 0x8825
// WebGL2's pixel types that WebGL1 doesn't have.
const HALF_FLOAT = 0x140B
const UNSIGNED_INT_5_9_9_9_REV = 0x8C3E
const UNSIGNED_INT_2_10_10_10_REV = 0x8368
const UNSIGNED_INT_10F_11F_11F_REV = 0x8C3B
const FLOAT_32_UNSIGNED_INT_24_8_REV = 0x8DAD

// The typed arrays that pixel data of each type must come in, from the WebGL 1.0 spec and its extensions and the WebGL 2.0 spec's table. FLOAT_32_UNSIGNED_INT_24_8_REV data can only be null.
const WEBGL1_PIXEL_ARRAYS = new Map([
  [gl.UNSIGNED_BYTE, ['Uint8Array', 'Uint8ClampedArray']],
  [gl.UNSIGNED_SHORT_5_6_5, ['Uint16Array']],
  [gl.UNSIGNED_SHORT_4_4_4_4, ['Uint16Array']],
  [gl.UNSIGNED_SHORT_5_5_5_1, ['Uint16Array']],
  [gl.FLOAT, ['Float32Array']],
  [HALF_FLOAT_OES, ['Uint16Array']],
  [gl.UNSIGNED_SHORT, ['Uint16Array']],
  [gl.UNSIGNED_INT, ['Uint32Array']],
  [UNSIGNED_INT_24_8_WEBGL, ['Uint32Array']]
])
const WEBGL2_PIXEL_ARRAYS = new Map([
  [gl.BYTE, ['Int8Array']],
  [gl.UNSIGNED_BYTE, ['Uint8Array', 'Uint8ClampedArray']],
  [gl.SHORT, ['Int16Array']],
  [gl.UNSIGNED_SHORT, ['Uint16Array']],
  [gl.UNSIGNED_SHORT_5_6_5, ['Uint16Array']],
  [gl.UNSIGNED_SHORT_5_5_5_1, ['Uint16Array']],
  [gl.UNSIGNED_SHORT_4_4_4_4, ['Uint16Array']],
  [gl.INT, ['Int32Array']],
  [gl.UNSIGNED_INT, ['Uint32Array']],
  [UNSIGNED_INT_5_9_9_9_REV, ['Uint32Array']],
  [UNSIGNED_INT_2_10_10_10_REV, ['Uint32Array']],
  [UNSIGNED_INT_10F_11F_11F_REV, ['Uint32Array']],
  [UNSIGNED_INT_24_8_WEBGL, ['Uint32Array']],
  [HALF_FLOAT, ['Uint16Array']],
  [gl.FLOAT, ['Float32Array']],
  [FLOAT_32_UNSIGNED_INT_24_8_REV, []]
])
// readPixels doesn't take depth types, so GL reports them whatever the array.
const WEBGL1_READ_ARRAYS = new Map([...WEBGL1_PIXEL_ARRAYS].filter(([type]) => type !== gl.UNSIGNED_SHORT && type !== gl.UNSIGNED_INT && type !== UNSIGNED_INT_24_8_WEBGL))
const WEBGL2_READ_ARRAYS = new Map([...WEBGL2_PIXEL_ARRAYS].filter(([type]) => type !== UNSIGNED_INT_24_8_WEBGL && type !== FLOAT_32_UNSIGNED_INT_24_8_REV))

const DEFAULT_ATTACHMENTS = [
  gl.COLOR_ATTACHMENT0,
  gl.DEPTH_ATTACHMENT,
  gl.STENCIL_ATTACHMENT,
  gl.DEPTH_STENCIL_ATTACHMENT
]

const DEFAULT_COLOR_ATTACHMENTS = [gl.COLOR_ATTACHMENT0]

// OpenGL ES enums that WebGL leaves out, which ANGLE's WebGL compatibility mode still takes, so they're rejected with INVALID_ENUM here.
// WebGL2 keeps primitive restart on with a fixed index, so it isn't a capability that can be turned off.
const PRIMITIVE_RESTART_FIXED_INDEX = 0x8D69
// State that WebGL has no use for: there are no shader or program binaries, compressed formats are a list, extensions come from getSupportedExtensions, and KHR_parallel_shader_compile leaves out the number of threads.
const OMITTED_PARAMETERS = new Set([
  0x1F03, // EXTENSIONS
  0x86A2, // NUM_COMPRESSED_TEXTURE_FORMATS
  0x87FE, // NUM_PROGRAM_BINARY_FORMATS
  0x87FF, // PROGRAM_BINARY_FORMATS
  0x8DF8, // SHADER_BINARY_FORMATS
  0x8DF9, // NUM_SHADER_BINARY_FORMATS
  0x8DFA, // SHADER_COMPILER
  0x91B0, // MAX_SHADER_COMPILER_THREADS_KHR
  PRIMITIVE_RESTART_FIXED_INDEX
])
// The internal formats WebGL2's getInternalformatParameter takes, as browsers do: OpenGL ES 3.0's sized formats, and the unsized RGB, RGBA, and DEPTH_STENCIL. ANGLE also answers for others, such as 0x6AC0.
const INTERNALFORMAT_NAMES = [
  'R8', 'R8_SNORM', 'RG8', 'RG8_SNORM', 'RGB8', 'RGB8_SNORM', 'RGB565', 'RGBA4', 'RGB5_A1', 'RGBA8', 'RGBA8_SNORM', 'RGB10_A2', 'RGB10_A2UI', 'SRGB8', 'SRGB8_ALPHA8',
  'R16F', 'RG16F', 'RGB16F', 'RGBA16F', 'R32F', 'RG32F', 'RGB32F', 'RGBA32F', 'R11F_G11F_B10F', 'RGB9_E5',
  'R8I', 'R8UI', 'R16I', 'R16UI', 'R32I', 'R32UI', 'RG8I', 'RG8UI', 'RG16I', 'RG16UI', 'RG32I', 'RG32UI',
  'RGB8I', 'RGB8UI', 'RGB16I', 'RGB16UI', 'RGB32I', 'RGB32UI', 'RGBA8I', 'RGBA8UI', 'RGBA16I', 'RGBA16UI', 'RGBA32I', 'RGBA32UI',
  'RGB', 'RGBA', 'DEPTH_STENCIL', 'DEPTH_COMPONENT16', 'DEPTH_COMPONENT24', 'DEPTH_COMPONENT32F', 'DEPTH24_STENCIL8', 'DEPTH32F_STENCIL8', 'STENCIL_INDEX8'
]

// Renderbuffer formats that ANGLE takes in a WebGL1 context, because of extensions it enables for its own use, but that WebGL1 doesn't have, so Chrome rejects them with INVALID_ENUM. WebGL1's DEPTH_STENCIL is DEPTH24_STENCIL8 inside ANGLE, but only DEPTH_STENCIL names it. An antialiased context's drawing buffer also needs OES_rgb8_rgba8.
const WEBGL1_UNAVAILABLE_RENDERBUFFER_FORMATS = new Set([
  0x88F0, // DEPTH24_STENCIL8
  0x81A6, // DEPTH_COMPONENT24
  0x8058, // RGBA8
  0x8051 // RGB8
])

// getParameter names that WebGL1 doesn't have, but that ANGLE answers in an antialiased context, whose drawing buffer needs ANGLE_framebuffer_multisample and ANGLE_framebuffer_blit.
const WEBGL1_UNAVAILABLE_PARAMETERS = new Set([
  0x8D57, // MAX_SAMPLES
  0x8CAA // READ_FRAMEBUFFER_BINDING
])

// DEPTH_COMPONENT32_OES isn't a WebGL format in either version, so Chrome rejects it with INVALID_ENUM. The native code takes it as its preferred depth, for the drawing buffer.
const DEPTH_COMPONENT32_OES = 0x81A7

// WebGL2 has no texture swizzles.
const TEXTURE_SWIZZLES = new Set([
  0x8E42, // TEXTURE_SWIZZLE_R
  0x8E43, // TEXTURE_SWIZZLE_G
  0x8E44, // TEXTURE_SWIZZLE_B
  0x8E45 // TEXTURE_SWIZZLE_A
])

const availableExtensions = {
  angle_instanced_arrays: getANGLEInstancedArrays,
  oes_element_index_uint: getOESElementIndexUint,
  oes_texture_float: getOESTextureFloat,
  oes_texture_float_linear: getOESTextureFloatLinear,
  oes_standard_derivatives: getOESStandardDerivatives,
  oes_vertex_array_object: getOESVertexArrayObject,
  // These three act on whichever context the wrapper has, since they stay enabled through a loss, as the spec says of WEBGL_lose_context, and work on the restored context.
  stackgl_destroy_context: ctx => getSTACKGLDestroyContext(currentContext(ctx._wrapper)),
  stackgl_resize_drawingbuffer: ctx => getSTACKGLResizeDrawingBuffer(currentContext(ctx._wrapper)),
  webgl_lose_context: ctx => new WebGLLoseContext(currentContext(ctx._wrapper)),
  webgl_draw_buffers: getWebGLDrawBuffers,
  ext_blend_minmax: getEXTBlendMinMax,
  ext_texture_filter_anisotropic: getEXTTextureFilterAnisotropic,
  ext_shader_texture_lod: getEXTShaderTextureLod,
  ext_color_buffer_float: getEXTColorBufferFloat,
  ext_float_blend: getEXTFloatBlend,
  webgl_color_buffer_float: getWebGLColorBufferFloat,
  webgl_debug_renderer_info: getWebGLDebugRendererInfo,
  ext_frag_depth: getEXTFragDepth,
  oes_fbo_render_mipmap: getOESFboRenderMipmap,
  ext_texture_mirror_clamp_to_edge: getEXTTextureMirrorClampToEdge,
  ext_depth_clamp: getEXTDepthClamp,
  ext_srgb: getEXTsRGB,
  ext_color_buffer_half_float: getEXTColorBufferHalfFloat,
  oes_texture_half_float: getOESTextureHalfFloat,
  oes_texture_half_float_linear: getOESTextureHalfFloatLinear,
  webgl_depth_texture: getWebGLDepthTexture,
  webgl_compressed_texture_s3tc: getWebGLCompressedTextureS3TC,
  webgl_compressed_texture_s3tc_srgb: getWebGLCompressedTextureS3TCsRGB,
  ext_texture_compression_rgtc: getEXTTextureCompressionRGTC,
  ext_texture_compression_bptc: getEXTTextureCompressionBPTC,
  webgl_provoking_vertex: getWebGLProvokingVertex,
  oes_draw_buffers_indexed: getOESDrawBuffersIndexed,
  webgl_multi_draw: getWebGLMultiDraw,
  ext_clip_control: getEXTClipControl,
  webgl_clip_cull_distance: getWebGLClipCullDistance,
  webgl_compressed_texture_astc: getWebGLCompressedTextureASTC,
  webgl_compressed_texture_etc: getWebGLCompressedTextureETC,
  webgl_compressed_texture_etc1: getWebGLCompressedTextureETC1,
  webgl_compressed_texture_pvrtc: getWebGLCompressedTexturePVRTC,
  ext_texture_norm16: getEXTTextureNorm16,
  khr_parallel_shader_compile: getKHRParallelShaderCompile,
  ext_polygon_offset_clamp: getEXTPolygonOffsetClamp,
  webgl_stencil_texturing: getWebGLStencilTexturing,
  webgl_polygon_mode: getWebGLPolygonMode,
  webgl_debug_shaders: getWebGLDebugShaders,
  webgl_render_shared_exponent: getWebGLRenderSharedExponent,
  ext_render_snorm: getEXTRenderSnorm,
  ext_conservative_depth: getEXTConservativeDepth,
  nv_shader_noperspective_interpolation: getNVShaderNoperspectiveInterpolation,
  oes_sample_variables: getOESSampleVariables,
  oes_shader_multisample_interpolation: getOESShaderMultisampleInterpolation,
  webgl_blend_func_extended: getWebGLBlendFuncExtended,
  ext_disjoint_timer_query: getEXTDisjointTimerQuery,
  ext_disjoint_timer_query_webgl2: getEXTDisjointTimerQueryWebGL2
}

// The most bytes a buffer can hold, as in Chrome, which bufferData sets INVALID_OPERATION for more than: the largest size a GLint holds, so that getBufferParameter's BUFFER_SIZE gives every buffer's size, and the native side can take sizes as 32-bit ints.
const MAX_BUFFER_SIZE = 2147483647

// The context each wrapper from wrapContext is bound to: the live one, or the LostContext a lost one becomes.
const wrappedContexts = new WeakMap()

// For each wrapper, the function that binds it to another context, as losing and restoring its context do.
const rebinders = new WeakMap()

// For each wrapper, the color spaces its drawingBufferColorSpace and unpackColorSpace give. Browsers keep them on the context object, so they stay through a loss and a restore.
const wrapperColorSpaces = new WeakMap()
const DEFAULT_COLOR_SPACES = Object.freeze({ drawingBuffer: 'srgb', unpack: 'srgb' })

// The spec methods each WebGL version's wrappers get. A method headless-gl doesn't implement, such as drawingBufferStorage, stays missing.
let wrapperMethods

// Creates the object that createContext returns: it has the constants and spec methods for the context's WebGL version, bound to the native context.
// With a wrapper, as when WEBGL_lose_context restores a context, it binds that wrapper to the context instead.
function wrapContext (ctx, wrapper) {
  if (wrapper) {
    rebinders.get(wrapper)(ctx)
    return wrapper
  }
  if (!wrapperMethods) {
    const implemented = name => typeof WebGLRenderingContextHelper.prototype[name] === 'function'
    wrapperMethods = { webgl: webgl1Methods.filter(implemented), webgl2: webgl1Methods.concat(webgl2OnlyMethods).filter(implemented) }
  }
  const isWebGL2 = ctx._isWebGL2()
  const methods = wrapperMethods[isWebGL2 ? 'webgl2' : 'webgl']
  // Object.create skips the constructor, which throws.
  const newWrapper = Object.create(isWebGL2 ? WebGL2RenderingContext.prototype : WebGLRenderingContext.prototype)

  // The constants come from the prototype. The methods are there too, but each wrapper also gets its own, which call the method of the context the wrapper is bound to, since those don't have to find the context on every call.
  // They stay the same when the context is lost or restored, as in browsers, so a method taken from the wrapper keeps working, and one that a library replaces stays replaced.
  // Each passes up to 6 arguments on one by one, since V8 then doesn't create an arguments object for the call, which apply would make it do, and which made calls such as uniform1f take three times as long. Methods with more arguments, such as texImage2D, do far more work than that costs.
  let current
  for (const name of methods) {
    newWrapper[name] = {
      [name] () {
        const context = current
        switch (arguments.length) {
          case 0: return context[name]()
          case 1: return context[name](arguments[0])
          case 2: return context[name](arguments[0], arguments[1])
          case 3: return context[name](arguments[0], arguments[1], arguments[2])
          case 4: return context[name](arguments[0], arguments[1], arguments[2], arguments[3])
          case 5: return context[name](arguments[0], arguments[1], arguments[2], arguments[3], arguments[4])
          case 6: return context[name](arguments[0], arguments[1], arguments[2], arguments[3], arguments[4], arguments[5])
          default: return context[name].apply(context, arguments)
        }
      }
    }[name]
  }
  function bind (context) {
    current = context
    setWrapper(context, newWrapper)
    wrappedContexts.set(newWrapper, context)
  }
  watchForResets(newWrapper, () => current)

  Object.defineProperties(newWrapper, {
    drawingBufferWidth: {
      get () { return current.drawingBufferWidth },
      set (value) { current.drawingBufferWidth = value }
    },
    drawingBufferHeight: {
      get () { return current.drawingBufferHeight },
      set (value) { current.drawingBufferHeight = value }
    }
  })

  // Setting drawingBufferColorSpace to another color space reallocates the drawing buffer, so it's cleared, as the WebGL spec says, unless the context is lost. Values that aren't color spaces are ignored, as Chrome ignores them, except those it throws for, which toColorSpace explains.
  const colorSpaces = { ...DEFAULT_COLOR_SPACES }
  wrapperColorSpaces.set(newWrapper, colorSpaces)
  Object.defineProperties(newWrapper, {
    drawingBufferColorSpace: {
      get () { return colorSpaces.drawingBuffer },
      set (value) {
        const colorSpace = toColorSpace(value)
        if (colorSpace !== undefined && colorSpace !== colorSpaces.drawingBuffer) {
          colorSpaces.drawingBuffer = colorSpace
          if (!current._destroyed) {
            current._resetDrawingBuffer(current.drawingBufferWidth, current.drawingBufferHeight)
          }
        }
      }
    },
    unpackColorSpace: {
      get () { return colorSpaces.unpack },
      set (value) {
        const colorSpace = toColorSpace(value)
        if (colorSpace !== undefined) {
          colorSpaces.unpack = colorSpace
        }
      }
    }
  })

  rebinders.set(newWrapper, bind)
  bind(ctx)
  return newWrapper
}

// Gives a context, or the LostContext a lost one becomes, the wrapper bound to it. It isn't enumerable, so code that walks a context's properties, such as the conformance tests' argument printer, doesn't walk into the wrapper's constants and methods.
function setWrapper (context, wrapper) {
  Object.defineProperty(context, '_wrapper', { value: wrapper, writable: true, configurable: true })
}

// Returns a function that gives the context a wrapper is bound to when it's called, for WEBGL_lose_context, which works on whichever context that is.
function currentContext (wrapper) {
  return () => wrappedContexts.get(wrapper)
}

// Returns the context a wrapper from wrapContext is bound to, or undefined for anything else.
function unwrapContext (wrapper) {
  return wrappedContexts.get(wrapper)
}

// Transparent black pixels, as ImageData holds them, for a canvas without a context to read them from.
function transparentImage (width, height) {
  return { width, height, data: new Uint8ClampedArray(width * height * 4) }
}

// The method a HeadlessCanvas gives its context with, unwrapped, as canvasContext takes it, which is null before it has one. headless-canvas.js can't be required here without a cycle, so the canvas implements this instead.
const canvasContextMethod = Symbol('canvasContext')

// The headless-gl context whose drawing buffer a canvas gives as an image: a HeadlessCanvas's, which is null before it has one, or the one another library's canvas wraps, which its getContext returns once getContext('2d') has returned null, so that asking then can't create a context.
// It's false for another library's canvas with neither a 2D context nor a headless-gl one, which isn't an image, and undefined for anything else.
function canvasContext (pixels) {
  if (pixels === null || typeof pixels !== 'object') {
    return undefined
  }
  if (typeof pixels[canvasContextMethod] === 'function') {
    return pixels[canvasContextMethod]()
  }
  if (typeof pixels.getContext === 'function' && !hasPixelData(pixels) && pixels.getContext('2d') === null) {
    for (const contextId of ['webgl2', 'webgl']) {
      const ctx = unwrapContext(pixels.getContext(contextId))
      if (ctx) {
        return ctx
      }
    }
    return false
  }
  return undefined
}

// What texture uploads take an image source as: ImageData-like pixels, with the kind of source they're from, or null for something that isn't one.
// The kind is 'canvas', 'image' for an image, which is drawn on a document's canvas to read it, or 'pixels' for ImageData and other objects with pixels in a data array.
// A canvas with a WebGL context gives its drawing buffer, or transparent black before it has a context or once that's destroyed or lost. Reading the drawing buffer back is a check point for a GPU reset, as watchForResets explains.
// ctx is canvasContext's for the pixels, which an upload that has asked for it already passes, even when it's undefined, so that another library's canvas isn't asked twice.
function imageData (pixels, ctx) {
  if (pixels === null || typeof pixels !== 'object') {
    return null
  }
  if (arguments.length < 2) {
    ctx = canvasContext(pixels)
  }
  if (ctx === false) {
    return null
  }
  const image = ctx === undefined
    ? extractImageData(pixels)
    : ctx && !ctx._destroyed && !ctx._checkReset() ? ctx._drawingBufferImage() : transparentImage(pixels.width, pixels.height)
  if (image === null) {
    return null
  }
  const kind = hasPixelData(pixels) ? 'pixels' : typeof pixels.getContext === 'function' || typeof pixels[canvasContextMethod] === 'function' ? 'canvas' : 'image'
  const { width, height, data, colorSpace, pixelFormat } = image
  // A drawing buffer comes as GL reads it, so it can say it's bottomUp and premultiplied, which other images' own properties of those names mustn't.
  const { bottomUp = false, premultiplied = false } = ctx ? image : {}
  return { width, height, data, colorSpace, pixelFormat, bottomUp, premultiplied, kind }
}

// Converts a value to a GLuint64 as WebIDL does, the way `| 0` converts to a GLint: NaN and the infinities become 0, and other numbers are truncated and wrapped modulo 2^64.
function toUint64 (value) {
  const x = Math.trunc(+value) % 2 ** 64
  if (!Number.isFinite(x)) {
    return 0
  }
  return x < 0 ? x + 2 ** 64 : x
}

// We need to wrap some of the native WebGL functions to handle certain error codes and check input values
// An ImageData-like object or a canvas, which uploads take as an image rather than as typed data.
function isImageSource (pixels) {
  return typeof pixels === 'object' && pixels !== null && !ArrayBuffer.isView(pixels) &&
    pixels.width !== undefined && pixels.height !== undefined
}

class WebGLRenderingContextHelper extends NativeWebGLRenderingContext {
  _checkLocation (location) {
    if (!(location instanceof WebGLUniformLocation)) {
      this.setError(this.INVALID_VALUE)
      return false
    } else if (location._program._ctx !== this ||
      location._linkCount !== location._program._linkCount) {
      this.setError(this.INVALID_OPERATION)
      return false
    }
    return true
  }

  _checkLocationActive (location) {
    if (!location) {
      return false
    } else if (!this._checkLocation(location)) {
      return false
    } else if (location._program !== this._activeProgram) {
      this.setError(this.INVALID_OPERATION)
      return false
    }
    return true
  }

  _checkOwns (object) {
    return typeof object === 'object' &&
      object._ctx === this
  }

  _checkShaderSource (shader) {
    return true
  }

  _checkTextureTarget (target) {
    const unit = this._getActiveTextureUnit()
    let tex = null
    if (target === this.TEXTURE_2D) {
      tex = unit._bind2D
    } else if (target === this.TEXTURE_CUBE_MAP) {
      tex = unit._bindCube
    } else if (this._isWebGL2() && target === this.TEXTURE_3D) {
      tex = unit._bind3D
    } else if (this._isWebGL2() && target === this.TEXTURE_2D_ARRAY) {
      tex = unit._bind2DArray
    } else {
      this.setError(this.INVALID_ENUM)
      return false
    }
    if (!tex) {
      this.setError(this.INVALID_OPERATION)
      return false
    }
    return true
  }

  _checkWrapper (object, Wrapper) {
    if (!this._checkValid(object, Wrapper)) {
      this.setError(this.INVALID_VALUE)
      return false
    } else if (!this._checkOwns(object)) {
      this.setError(this.INVALID_OPERATION)
      return false
    }
    return true
  }

  _checkValid (object, Type) {
    return object instanceof Type && object._ !== 0
  }

  _checkVertexIndex (index) {
    if (index < 0 || index >= this._vertexObjectState._attribs.length) {
      this.setError(this.INVALID_VALUE)
      return false
    }
    return true
  }

  // Reads the results of the program's last link the first time they're needed, since linkProgram doesn't wait for the link, which KHR_parallel_shader_compile lets ANGLE do on another thread.
  _readLink (program) {
    if (!program._linkUnread) {
      return
    }
    program._linkUnread = false
    program._linkStatus = !!super.getProgramParameter(program._, this.LINK_STATUS)
    if (!program._linkStatus) {
      program._linkInfoLog = super.getProgramInfoLog(program._)
      return
    }

    const numUniforms = this.getProgramParameter(program, this.ACTIVE_UNIFORMS)
    program._uniforms.length = numUniforms
    for (let i = 0; i < numUniforms; ++i) {
      program._uniforms[i] = this.getActiveUniform(program, i)
    }

    program._linkInfoLog = ''
  }

  _framebufferOk () {
    return true
  }

  // The getParameter name for the binding of each WebGL2 buffer target besides ARRAY_BUFFER and ELEMENT_ARRAY_BUFFER, or 0.
  _getBufferBindingName (target) {
    if (!this._isWebGL2()) {
      return 0
    }
    switch (target) {
      case this.COPY_READ_BUFFER:
        return this.COPY_READ_BUFFER_BINDING
      case this.COPY_WRITE_BUFFER:
        return this.COPY_WRITE_BUFFER_BINDING
      case this.PIXEL_PACK_BUFFER:
        return this.PIXEL_PACK_BUFFER_BINDING
      case this.PIXEL_UNPACK_BUFFER:
        return this.PIXEL_UNPACK_BUFFER_BINDING
      case this.TRANSFORM_FEEDBACK_BUFFER:
        return this.TRANSFORM_FEEDBACK_BUFFER_BINDING
      case this.UNIFORM_BUFFER:
        return this.UNIFORM_BUFFER_BINDING
      default:
        return 0
    }
  }

  _isBufferTarget (target) {
    return target === this.ARRAY_BUFFER ||
      target === this.ELEMENT_ARRAY_BUFFER ||
      this._getBufferBindingName(target) !== 0
  }

  _getActiveBuffer (target) {
    if (target === this.ARRAY_BUFFER) {
      return this._vertexGlobalState._arrayBufferBinding
    } else if (target === this.ELEMENT_ARRAY_BUFFER) {
      return this._vertexObjectState._elementArrayBufferBinding
    }
    // GL keeps the other bindings, including the ones bindBufferBase and bindBufferRange change, so they're read back from it.
    const bindingName = this._getBufferBindingName(target)
    if (bindingName) {
      return this._buffers[super.getParameter(bindingName)] || null
    }
    return null
  }

  // WebGL1 binds a buffer to one target for its lifetime.
  // WebGL2 only keeps element array buffers apart from other data, and COPY_READ_BUFFER and COPY_WRITE_BUFFER take either.
  // Returns false after setting INVALID_OPERATION if buffer can't be bound to target.
  _checkBufferTarget (buffer, target) {
    if (!buffer._binding) {
      buffer._binding = target
      return true
    }
    if (!this._isWebGL2()) {
      if (buffer._binding !== target) {
        this.setError(this.INVALID_OPERATION)
        return false
      }
      return true
    }
    const isElementArray = buffer._binding === this.ELEMENT_ARRAY_BUFFER
    if (target === this.ELEMENT_ARRAY_BUFFER
      ? !isElementArray
      : isElementArray && target !== this.COPY_READ_BUFFER && target !== this.COPY_WRITE_BUFFER) {
      this.setError(this.INVALID_OPERATION)
      return false
    }
    return true
  }

  _getActiveTextureUnit () {
    return this._textureUnits[this._activeTextureUnit]
  }

  _getActiveTexture (target) {
    const activeUnit = this._getActiveTextureUnit()
    if (target === this.TEXTURE_2D) {
      return activeUnit._bind2D
    } else if (target === this.TEXTURE_CUBE_MAP) {
      return activeUnit._bindCube
    } else if (this._isWebGL2() && target === this.TEXTURE_2D_ARRAY) {
      return activeUnit._bind2DArray
    } else if (this._isWebGL2() && target === this.TEXTURE_3D) {
      return activeUnit._bind3D
    }
    return null
  }

  // FRAMEBUFFER is WebGL1's only framebuffer target. ANGLE also takes READ_FRAMEBUFFER and DRAW_FRAMEBUFFER in an antialiased context, whose drawing buffer needs ANGLE_framebuffer_blit, so WebGL1 sets INVALID_ENUM for them here, as browsers do.
  _checkWebGL1FramebufferTarget (target) {
    if (!this._isWebGL2() && target !== this.FRAMEBUFFER) {
      this.setError(this.INVALID_ENUM)
      return false
    }
    return true
  }

  _getActiveFramebuffer (target) {
    if (target === this.READ_FRAMEBUFFER) {
      return this._activeFramebuffers.read
    } else {
      return this._activeFramebuffers.draw
    }
  }

  // Browsers set INVALID_ENUM for a color attachment past the last one, up to COLOR_ATTACHMENT31, where OpenGL ES sets INVALID_OPERATION.
  _checkColorAttachment (attachment) {
    const ext = this._extensions.webgl_draw_buffers
    const count = this._isWebGL2()
      ? super.getParameter(this.MAX_COLOR_ATTACHMENTS)
      : ext ? super.getParameter(ext.MAX_COLOR_ATTACHMENTS_WEBGL) : 1
    if (attachment >= this.COLOR_ATTACHMENT0 + count && attachment <= this.COLOR_ATTACHMENT0 + 31) {
      this.setError(this.INVALID_ENUM)
      return false
    }
    return true
  }

  // Records what's attached at an attachment point of the bound framebuffer once GL has attached it.
  _setAttachment (target, attachment, object) {
    const framebuffer = this._getActiveFramebuffer(target)
    const entry = object ? { object, id: object._ } : null
    if (attachment === this.DEPTH_STENCIL_ATTACHMENT) {
      framebuffer._attachments[this.DEPTH_ATTACHMENT] = entry
      framebuffer._attachments[this.STENCIL_ATTACHMENT] = entry
    } else {
      framebuffer._attachments[attachment] = entry
    }
  }

  _getAttachments () {
    return this._extensions.webgl_draw_buffers ? this._extensions.webgl_draw_buffers._ALL_ATTACHMENTS : DEFAULT_ATTACHMENTS
  }

  _getColorAttachments () {
    return this._extensions.webgl_draw_buffers ? this._extensions.webgl_draw_buffers._ALL_COLOR_ATTACHMENTS : DEFAULT_COLOR_ATTACHMENTS
  }

  _getParameterDirect (pname) {
    return super.getParameter(pname)
  }

  _getTexImage (target) {
    const unit = this._getActiveTextureUnit()
    if (target === this.TEXTURE_2D) {
      return unit._bind2D
    } else if (validCubeTarget(target)) {
      return unit._bindCube
    }
    this.setError(this.INVALID_ENUM)
    return null
  }

  _isConstantColorBlendFunc (factor) {
    return (
      factor === this.CONSTANT_COLOR ||
      factor === this.ONE_MINUS_CONSTANT_COLOR
    )
  }

  _isConstantAlphaBlendFunc (factor) {
    return (
      factor === this.CONSTANT_ALPHA ||
      factor === this.ONE_MINUS_CONSTANT_ALPHA
    )
  }

  // WebGL's IDL throws a TypeError for an argument that isn't the object type a method takes, including null where the method doesn't allow it.
  // An object from another context, or one that's been deleted, sets INVALID_OPERATION.
  _checkObjectArgument (object, Wrapper, signature) {
    if (!(object instanceof Wrapper)) {
      throw new TypeError(signature)
    }
    if (!this._checkOwns(object) || object._ === 0) {
      this.setError(this.INVALID_OPERATION)
      return false
    }
    return true
  }

  // The delete methods of WebGL2's objects do nothing for null or an object that's already deleted, and set INVALID_OPERATION for another context's object.
  _checkDeleteArgument (object, Wrapper, signature) {
    if (object === null || object === undefined) {
      return false
    }
    if (!(object instanceof Wrapper)) {
      throw new TypeError(signature)
    }
    if (!this._checkOwns(object)) {
      this.setError(this.INVALID_OPERATION)
      return false
    }
    return object._ !== 0
  }

  _isObject (object, method, Wrapper) {
    if (!(object === null || object === undefined) &&
      !(object instanceof Wrapper)) {
      throw new TypeError(method + '(' + Wrapper.name + ')')
    }
    if (this._checkValid(object, Wrapper) && this._checkOwns(object)) {
      return true
    }
    return false
  }

  _resizeDrawingBuffer (width, height) {
    const { read: prevReadFramebuffer, draw: prevDrawFramebuffer } = this._activeFramebuffers
    const prevTexture = this._getActiveTexture(this.TEXTURE_2D)
    const prevRenderbuffer = this._activeRenderbuffer

    const contextAttributes = this._contextAttributes

    const drawingBuffer = this._drawingBuffer
    super.bindFramebuffer(this.FRAMEBUFFER, drawingBuffer._framebuffer)
    const attachments = this._getAttachments()
    // Clear all attachments
    for (let i = 0; i < attachments.length; ++i) {
      super.framebufferTexture2D(
        this.FRAMEBUFFER,
        attachments[i],
        this.TEXTURE_2D,
        0,
        0)
    }

    // Update color attachment. With a pixel unpack buffer bound, texImage2D would take the new contents from it, so it's set aside.
    const prevUnpackBuffer = this._isWebGL2() ? super.getParameter(this.PIXEL_UNPACK_BUFFER_BINDING) | 0 : 0
    if (prevUnpackBuffer) {
      super.bindBuffer(this.PIXEL_UNPACK_BUFFER, 0)
    }
    super.bindTexture(this.TEXTURE_2D, drawingBuffer._color)
    const colorFormat = contextAttributes.alpha ? this.RGBA : this.RGB
    super.texImage2D(
      this.TEXTURE_2D,
      0,
      colorFormat,
      width,
      height,
      0,
      colorFormat,
      this.UNSIGNED_BYTE,
      null)
    if (prevUnpackBuffer) {
      super.bindBuffer(this.PIXEL_UNPACK_BUFFER, prevUnpackBuffer)
    }
    super.texParameteri(this.TEXTURE_2D, this.TEXTURE_MIN_FILTER, this.NEAREST)
    super.texParameteri(this.TEXTURE_2D, this.TEXTURE_MAG_FILTER, this.NEAREST)
    super.framebufferTexture2D(
      this.FRAMEBUFFER,
      this.COLOR_ATTACHMENT0,
      this.TEXTURE_2D,
      drawingBuffer._color,
      0)

    // Depth and stencil, as the context attributes ask for them. 0x81A7 stands for the native code's preferred depth.
    let storage = 0
    let attachment = 0
    if (contextAttributes.depth && contextAttributes.stencil) {
      storage = this.DEPTH_STENCIL
      attachment = this.DEPTH_STENCIL_ATTACHMENT
    } else if (contextAttributes.depth) {
      storage = 0x81A7
      attachment = this.DEPTH_ATTACHMENT
    } else if (contextAttributes.stencil) {
      storage = this.STENCIL_INDEX8
      attachment = this.STENCIL_ATTACHMENT
    }

    // With antialiasing, the default framebuffer is drawn into multisampled renderbuffers instead: RGBA8 or RGB8 for color, as the color texture is, and depth and stencil as above, where WebGL1's DEPTH_STENCIL is DEPTH24_STENCIL8. If they don't make a complete framebuffer at this size, as when there isn't memory for them, the default framebuffer is the color texture's until a resize makes one, and any errors they set are dropped.
    drawingBuffer._multisampled = false
    if (drawingBuffer._samples) {
      this._saveError()
      super.bindFramebuffer(this.FRAMEBUFFER, drawingBuffer._multisampleFramebuffer)
      super.bindRenderbuffer(this.RENDERBUFFER, drawingBuffer._multisampleColor)
      super.renderbufferStorageMultisample(this.RENDERBUFFER, drawingBuffer._samples, contextAttributes.alpha ? 0x8058 : 0x8051, width, height)
      super.framebufferRenderbuffer(this.FRAMEBUFFER, this.COLOR_ATTACHMENT0, this.RENDERBUFFER, drawingBuffer._multisampleColor)
      if (storage) {
        super.bindRenderbuffer(this.RENDERBUFFER, drawingBuffer._multisampleDepthStencil)
        super.renderbufferStorageMultisample(this.RENDERBUFFER, drawingBuffer._samples, storage === this.DEPTH_STENCIL ? 0x88F0 : storage, width, height)
        super.framebufferRenderbuffer(this.FRAMEBUFFER, attachment, this.RENDERBUFFER, drawingBuffer._multisampleDepthStencil)
      }
      drawingBuffer._multisampled = super.checkFramebufferStatus(this.FRAMEBUFFER) === this.FRAMEBUFFER_COMPLETE
      for (let i = 0; i < 16; ++i) {
        if (this.getError() === this.NO_ERROR) {
          break
        }
      }
      this._restoreError(this.NO_ERROR)
      super.bindFramebuffer(this.FRAMEBUFFER, drawingBuffer._framebuffer)
    }
    super._setMultisampleDrawingBuffer(drawingBuffer._multisampled ? drawingBuffer._multisampleFramebuffer : 0, drawingBuffer._framebuffer, width, height)

    // Without antialiasing, depth and stencil are on the color texture's framebuffer.
    if (storage && !drawingBuffer._multisampled) {
      super.bindRenderbuffer(
        this.RENDERBUFFER,
        drawingBuffer._depthStencil)
      super.renderbufferStorage(
        this.RENDERBUFFER,
        storage,
        width,
        height)
      super.framebufferRenderbuffer(
        this.FRAMEBUFFER,
        attachment,
        this.RENDERBUFFER,
        drawingBuffer._depthStencil)
    }

    // Restore previous binding state. WebGL2's read and draw framebuffers can differ, so each is bound back separately.
    if (prevReadFramebuffer === prevDrawFramebuffer) {
      this.bindFramebuffer(this.FRAMEBUFFER, prevDrawFramebuffer)
    } else {
      this.bindFramebuffer(this.READ_FRAMEBUFFER, prevReadFramebuffer)
      this.bindFramebuffer(this.DRAW_FRAMEBUFFER, prevDrawFramebuffer)
    }
    this.bindTexture(this.TEXTURE_2D, prevTexture)
    this.bindRenderbuffer(this.RENDERBUFFER, prevRenderbuffer)
  }

  // Reallocates and clears the drawing buffer for a canvas of this size, as changing a canvas's width or height does: it's at least 1x1 and no larger than the GPU allows.
  _resetDrawingBuffer (width, height) {
    const [maxWidth, maxHeight] = this._maxDrawingBufferSize()
    width = Math.min(Math.max(width, 1), maxWidth)
    height = Math.min(Math.max(height, 1), maxHeight)
    this._resizeDrawingBuffer(width, height)
    this.drawingBufferWidth = width
    this.drawingBufferHeight = height
  }

  // The color spaces of the wrapper's drawingBufferColorSpace and unpackColorSpace, or sRGB for a context without a wrapper.
  _colorSpaces () {
    return wrapperColorSpaces.get(this._wrapper) || DEFAULT_COLOR_SPACES
  }

  // Reads the drawing buffer for texture uploads: RGBA with 8 bits per channel, in drawingBufferColorSpace, as GL reads it, with the bottom row first, and alpha premultiplied if the context's is. convertImagePixels turns it into what the upload asks for, so that it isn't flipped or divided by alpha only to be flipped or multiplied back.
  // Whatever framebuffer, read buffer, pixel pack buffer and pack parameters are set stay set, and so do GL errors.
  _drawingBufferImage () {
    const width = this.drawingBufferWidth
    const height = this.drawingBufferHeight
    const pixels = new Uint8Array(width * height * 4)
    const isWebGL2 = this._isWebGL2()
    const readTarget = isWebGL2 ? this.READ_FRAMEBUFFER : this.FRAMEBUFFER

    const values = new Map([[this.PACK_ALIGNMENT, 1]])
    if (isWebGL2) {
      values.set(this.PACK_ROW_LENGTH, 0)
      values.set(this.PACK_SKIP_PIXELS, 0)
      values.set(this.PACK_SKIP_ROWS, 0)
    }
    const pnames = [...values.keys()]
    const saved = pnames.map(pname => super.getParameter(pname))
    const prevReadFramebuffer = this._activeFramebuffers.read
    const prevPackBuffer = isWebGL2 ? super.getParameter(this.PIXEL_PACK_BUFFER_BINDING) : 0

    this._saveError()
    super.bindFramebuffer(readTarget, this._drawingBuffer._defaultFramebuffer)
    const prevReadBuffer = isWebGL2 ? super.getParameter(this.READ_BUFFER) : 0
    if (isWebGL2) {
      super.readBuffer(this.BACK)
      super.bindBuffer(this.PIXEL_PACK_BUFFER, 0)
    }
    for (const [pname, value] of values) {
      super.pixelStorei(pname, value)
    }
    try {
      super.readPixels(0, 0, width, height, this.RGBA, this.UNSIGNED_BYTE, pixels)
    } finally {
      pnames.forEach((pname, i) => super.pixelStorei(pname, saved[i] | 0))
      if (isWebGL2) {
        super.bindBuffer(this.PIXEL_PACK_BUFFER, prevPackBuffer | 0)
        super.readBuffer(prevReadBuffer | 0)
      }
      this.bindFramebuffer(readTarget, prevReadFramebuffer)
      super.getError()
      this._restoreError(this.NO_ERROR)
    }

    // Without alpha, the drawing buffer is opaque, so there's nothing to divide, whatever premultipliedAlpha says.
    const { premultipliedAlpha, alpha } = this._contextAttributes
    return { width, height, data: pixels, colorSpace: this._colorSpaces().drawingBuffer, bottomUp: true, premultiplied: premultipliedAlpha && alpha }
  }

  // Sets the errors the last _saveError took, and lastError, again. As in browsers, getError then gives each kind of error once.
  _restoreError (lastError) {
    for (const error of this._errorStack.pop()) {
      this.setError(error)
    }
    this.setError(lastError)
  }

  // Takes every pending error, so that the next getError gives the error of the calls that follow, until _restoreError. One kind can be pending twice, once set here and once in GL, and the limit stops the loop if getError never gives NO_ERROR.
  _saveError () {
    const errors = []
    for (let i = 0; i < 16; ++i) {
      const error = this.getError()
      if (error === this.NO_ERROR) {
        break
      }
      if (!errors.includes(error)) {
        errors.push(error)
      }
    }
    this._errorStack.push(errors)
  }

  _switchActiveProgram (active) {
    if (active) {
      active._refCount -= 1
      active._checkDelete()
    }
  }

  _validBlendFunc (factor) {
    return factor === this.ZERO ||
      factor === this.ONE ||
      factor === this.SRC_COLOR ||
      factor === this.ONE_MINUS_SRC_COLOR ||
      factor === this.DST_COLOR ||
      factor === this.ONE_MINUS_DST_COLOR ||
      factor === this.SRC_ALPHA ||
      factor === this.ONE_MINUS_SRC_ALPHA ||
      factor === this.DST_ALPHA ||
      factor === this.ONE_MINUS_DST_ALPHA ||
      factor === this.SRC_ALPHA_SATURATE ||
      factor === this.CONSTANT_COLOR ||
      factor === this.ONE_MINUS_CONSTANT_COLOR ||
      factor === this.CONSTANT_ALPHA ||
      factor === this.ONE_MINUS_CONSTANT_ALPHA ||
      (!!this._extensions.webgl_blend_func_extended && SRC1_FACTORS.has(factor))
  }

  // WebGL2 has MIN and MAX, which WebGL1 has with EXT_blend_minmax.
  _validBlendMode (mode) {
    return mode === this.FUNC_ADD ||
      mode === this.FUNC_SUBTRACT ||
      mode === this.FUNC_REVERSE_SUBTRACT ||
      (this._isWebGL2() && (mode === this.MIN || mode === this.MAX)) ||
      (this._extensions.ext_blend_minmax && (
        mode === this._extensions.ext_blend_minmax.MIN_EXT ||
        mode === this._extensions.ext_blend_minmax.MAX_EXT))
  }

  _validCubeTarget (target) {
    return target === this.TEXTURE_CUBE_MAP_POSITIVE_X ||
      target === this.TEXTURE_CUBE_MAP_NEGATIVE_X ||
      target === this.TEXTURE_CUBE_MAP_POSITIVE_Y ||
      target === this.TEXTURE_CUBE_MAP_NEGATIVE_Y ||
      target === this.TEXTURE_CUBE_MAP_POSITIVE_Z ||
      target === this.TEXTURE_CUBE_MAP_NEGATIVE_Z
  }

  _validFramebufferAttachment (attachment) {
    switch (attachment) {
      case this.DEPTH_ATTACHMENT:
      case this.STENCIL_ATTACHMENT:
      case this.DEPTH_STENCIL_ATTACHMENT:
      case this.COLOR_ATTACHMENT0:
        return true
    }

    if (this._extensions.webgl_draw_buffers) { // eslint-disable-line
      const { webgl_draw_buffers } = this._extensions; // eslint-disable-line
      return attachment < (webgl_draw_buffers.COLOR_ATTACHMENT0_WEBGL + webgl_draw_buffers._maxDrawBuffers) // eslint-disable-line
    }

    return false
  }

  _validGLSLIdentifier (str) {
    return !(str.indexOf('webgl_') === 0 ||
      str.indexOf('_webgl_') === 0 ||
      str.length > 256)
  }

  _validTextureTarget (target) {
    return target === this.TEXTURE_2D ||
      target === this.TEXTURE_CUBE_MAP
  }

  _verifyTextureCompleteness (target, pname, param) {
    const unit = this._getActiveTextureUnit()
    let texture = null
    if (target === this.TEXTURE_2D) {
      texture = unit._bind2D
    } else if (this._validCubeTarget(target)) {
      texture = unit._bindCube
    }

    // oes_texture_float but not oes_texture_float_linear
    if (this._extensions.oes_texture_float && !this._extensions.oes_texture_float_linear && texture && texture._type === this.FLOAT && (pname === this.TEXTURE_MAG_FILTER || pname === this.TEXTURE_MIN_FILTER) && (param === this.LINEAR || param === this.LINEAR_MIPMAP_NEAREST || param === this.NEAREST_MIPMAP_LINEAR || param === this.LINEAR_MIPMAP_LINEAR)) {
      texture._complete = false
      this.bindTexture(target, texture)
      return
    }

    if (texture && texture._complete === false) {
      texture._complete = true
      this.bindTexture(target, texture)
    }
  }

  _wrapShader (type, source) {
    return source
  }

  activeTexture (texture) {
    texture |= 0
    const texNum = texture - this.TEXTURE0
    if (texNum >= 0 && texNum < this._textureUnits.length) {
      this._activeTextureUnit = texNum
      return super.activeTexture(texture)
    }

    this.setError(this.INVALID_ENUM)
  }

  attachShader (program, shader) {
    if (!checkNonNullObject(program) ||
      !checkNonNullObject(shader)) {
      throw new TypeError('attachShader(WebGLProgram, WebGLShader)')
    }
    if (program instanceof WebGLProgram &&
      shader instanceof WebGLShader &&
      this._checkOwns(program) &&
      this._checkOwns(shader)) {
      if (!program._linked(shader)) {
        this._saveError()
        super.attachShader(
          program._ | 0,
          shader._ | 0)
        const error = this.getError()
        this._restoreError(error)
        if (error === this.NO_ERROR) {
          program._link(shader)
        }
        return
      }
    }
    this.setError(this.INVALID_OPERATION)
  }

  bindAttribLocation (program, index, name) {
    if (!checkNonNullObject(program) ||
      typeof name !== 'string') {
      throw new TypeError('bindAttribLocation(WebGLProgram, GLint, String)')
    }
    name += ''
    if (!isValidString(name) || name.length > this._maxLocationLength()) {
      this.setError(this.INVALID_VALUE)
    } else if (/^_?webgl_a/.test(name)) {
      this.setError(this.INVALID_OPERATION)
    } else if (this._checkWrapper(program, WebGLProgram)) {
      return super.bindAttribLocation(
        program._ | 0,
        index | 0,
        name)
    }
  }

  bindFramebuffer (target, framebuffer) {
    if (!checkObject(framebuffer)) {
      throw new TypeError('bindFramebuffer(GLenum, WebGLFramebuffer)')
    }
    target |= 0
    if (!this._checkWebGL1FramebufferTarget(target)) {
      return
    }
    let error = 0
    if (!framebuffer) {
      this._saveError()
      super.bindFramebuffer(
        target,
        this._drawingBuffer._defaultFramebuffer)
      error = super.getError()
      this._restoreError(error)
    } else if (framebuffer._pendingDelete) {
      this.setError(this.INVALID_OPERATION)
      return
    } else if (this._checkWrapper(framebuffer, WebGLFramebuffer)) {
      this._saveError()
      super.bindFramebuffer(
        target,
        framebuffer._ | 0)
      error = super.getError()
      this._restoreError(error)
    } else {
      return
    }

    if (target === this.FRAMEBUFFER) {
      this._activeFramebuffers.draw = framebuffer
      this._activeFramebuffers.read = framebuffer
    } else if (target === this.READ_FRAMEBUFFER) {
      this._activeFramebuffers.read = framebuffer
    } else if (target === this.DRAW_FRAMEBUFFER) {
      this._activeFramebuffers.draw = framebuffer
    }
  }

  bindBuffer (target, buffer) {
    target |= 0
    if (!checkObject(buffer)) {
      throw new TypeError('bindBuffer(GLenum, WebGLBuffer)')
    }
    if (!this._isBufferTarget(target)) {
      this.setError(this.INVALID_ENUM)
      return
    }

    if (!buffer) {
      buffer = null
      super.bindBuffer(target, 0)
    } else if (buffer._pendingDelete) {
      this.setError(this.INVALID_OPERATION)
      return
    } else if (this._checkWrapper(buffer, WebGLBuffer)) {
      if (!this._checkBufferTarget(buffer, target)) {
        return
      }
      super.bindBuffer(target, buffer._ | 0)
    } else {
      return
    }

    if (target === this.ARRAY_BUFFER) {
      // Buffers of type ARRAY_BUFFER are bound to the global vertex state.
      this._vertexGlobalState.setArrayBuffer(buffer)
    } else if (target === this.ELEMENT_ARRAY_BUFFER) {
      // Buffers of type ELEMENT_ARRAY_BUFFER are bound to vertex array object state.
      this._vertexObjectState.setElementArrayBuffer(buffer)
    }
  }

  bindBufferBase (target, index, buffer) {
    target |= 0
    index |= 0
    if (!checkObject(buffer)) {
      throw new TypeError('bindBufferBase(GLenum, GLuint, WebGLBuffer)')
    }

    if (!buffer) {
      this._bindIndexedBuffer(target, index, null, () => super.bindBufferBase(target, index, null))
    } else if (buffer._pendingDelete) {
      this.setError(this.INVALID_OPERATION)
    } else if (this._checkWrapper(buffer, WebGLBuffer) && this._checkBufferTarget(buffer, target)) {
      this._bindIndexedBuffer(target, index, buffer, () => super.bindBufferBase(target, index, buffer._ | 0))
    }
  }

  bindBufferRange (target, index, buffer, offset, size) {
    target |= 0
    index |= 0
    offset |= 0
    size |= 0
    if (!checkObject(buffer)) {
      throw new TypeError('bindBufferRange(GLenum, GLuint, WebGLBuffer, GLintptr, GLsizeiptr)')
    }

    if (!buffer) {
      this._bindIndexedBuffer(target, index, null, () => super.bindBufferRange(target, index, null, offset, size))
    } else if (buffer._pendingDelete) {
      this.setError(this.INVALID_OPERATION)
    } else if (this._checkWrapper(buffer, WebGLBuffer) && this._checkBufferTarget(buffer, target)) {
      this._bindIndexedBuffer(target, index, buffer, () => super.bindBufferRange(target, index, buffer._ | 0, offset, size))
    }
  }

  getIndexedParameter (target, index) {
    target |= 0
    index |= 0
    this._saveError()
    const value = super.getIndexedParameter(target, index)
    const error = this.getError()
    this._restoreError(error)
    if (error !== this.NO_ERROR) {
      return null
    }
    // GL still gives the name of a deleted buffer that the bound transform feedback object kept, which a new buffer may have taken, so its buffers come from the record of them.
    if (target === this.TRANSFORM_FEEDBACK_BUFFER_BINDING) {
      return value ? this._transformFeedbackBuffers()[index] || this._buffers[value] || null : null
    }
    if (target === this.UNIFORM_BUFFER_BINDING) {
      return this._buffers[value] || null
    }
    return value
  }

  // The record of the buffers bound to the indexed TRANSFORM_FEEDBACK_BUFFER points of the bound transform feedback object, or of the default one.
  _transformFeedbackBuffers () {
    const transformFeedback = this._transformFeedbacks[super.getParameter(this.TRANSFORM_FEEDBACK_BINDING)]
    if (transformFeedback) {
      return transformFeedback._buffers
    }
    this._defaultTransformFeedbackBuffers ??= []
    return this._defaultTransformFeedbackBuffers
  }

  // Records a buffer bound to an indexed TRANSFORM_FEEDBACK_BUFFER point once GL has bound it with bind, which is bindBufferBase or bindBufferRange.
  _bindIndexedBuffer (target, index, buffer, bind) {
    this._saveError()
    bind()
    const error = this.getError()
    this._restoreError(error)
    if (error === this.NO_ERROR && target === this.TRANSFORM_FEEDBACK_BUFFER) {
      this._transformFeedbackBuffers()[index] = buffer
    }
  }

  bindRenderbuffer (target, object) {
    if (!checkObject(object)) {
      throw new TypeError('bindRenderbuffer(GLenum, WebGLRenderbuffer)')
    }

    if (target !== this.RENDERBUFFER) {
      this.setError(this.INVALID_ENUM)
      return
    }

    if (!object) {
      super.bindRenderbuffer(
        target | 0,
        0)
    } else if (object._pendingDelete) {
      this.setError(this.INVALID_OPERATION)
      return
    } else if (this._checkWrapper(object, WebGLRenderbuffer)) {
      super.bindRenderbuffer(
        target | 0,
        object._ | 0)
    } else {
      return
    }
    const active = this._activeRenderbuffer
    if (active !== object) {
      if (active) {
        active._refCount -= 1
        active._checkDelete()
      }
      if (object) {
        object._refCount += 1
      }
    }
    this._activeRenderbuffer = object
  }

  bindSampler (unit, sampler) {
    if (sampler === null || sampler === undefined) {
      super.bindSampler(unit | 0, 0)
    } else if (this._checkObjectArgument(sampler, WebGLSampler, 'bindSampler(GLuint, WebGLSampler)')) {
      super.bindSampler(unit | 0, sampler._)
    }
  }

  bindTexture (target, texture) {
    target |= 0

    if (!checkObject(texture)) {
      throw new TypeError('bindTexture(GLenum, WebGLTexture)')
    }

    // Get texture id
    let textureId = 0
    if (!texture) {
      texture = null
    } else if (texture instanceof WebGLTexture &&
      texture._pendingDelete) {
      this.setError(this.INVALID_OPERATION)
      return
    } else if (this._checkWrapper(texture, WebGLTexture)) {
      texture._binding = target
      textureId = texture._ | 0
    } else {
      return
    }

    this._saveError()
    super.bindTexture(
      target,
      textureId)
    const error = this.getError()
    this._restoreError(error)

    if (error !== this.NO_ERROR) {
      return
    }

    const activeUnit = this._getActiveTextureUnit()
    const activeTex = this._getActiveTexture(target)

    // Update references
    if (activeTex !== texture) {
      if (activeTex) {
        activeTex._refCount -= 1
        activeTex._checkDelete()
      }
      if (texture) {
        texture._refCount += 1
      }
    }

    if (target === this.TEXTURE_2D) {
      activeUnit._bind2D = texture
    } else if (target === this.TEXTURE_CUBE_MAP) {
      activeUnit._bindCube = texture
    } else if (this._isWebGL2() && target === this.TEXTURE_2D_ARRAY) {
      activeUnit._bind2DArray = texture
    } else if (this._isWebGL2() && target === this.TEXTURE_3D) {
      activeUnit._bind3D = texture
    }
  }

  bindTransformFeedback (target, transformFeedback) {
    if (transformFeedback === null || transformFeedback === undefined) {
      super.bindTransformFeedback(target | 0, 0)
    } else if (this._checkObjectArgument(transformFeedback, WebGLTransformFeedback, 'bindTransformFeedback(GLenum, WebGLTransformFeedback)')) {
      super.bindTransformFeedback(target | 0, transformFeedback._)
    }
  }

  bindVertexArray (array) {
    if (!checkObject(array)) {
      throw new TypeError('bindVertexArray(WebGLVertexArrayObject)')
    }

    if (!array) {
      array = null
      super.bindVertexArray(null)
    } else if (array instanceof WebGLVertexArrayObject &&
      array._pendingDelete) {
      this.setError(gl.INVALID_OPERATION)
      return
    } else if (this._checkWrapper(array, WebGLVertexArrayObject)) {
      super.bindVertexArray(array._)
    } else {
      return
    }

    if (this._activeVertexArrayObject !== array) {
      if (this._activeVertexArrayObject) {
        this._activeVertexArrayObject._refCount -= 1
        this._activeVertexArrayObject._checkDelete()
      }
      if (array) {
        array._refCount += 1
      }
    }

    if (array === null) {
      this._vertexObjectState = this._defaultVertexObjectState
    } else {
      this._vertexObjectState = array._vertexState
    }

    // Update the active vertex array object.
    this._activeVertexArrayObject = array
  }

  blendColor (red, green, blue, alpha) {
    return super.blendColor(+red, +green, +blue, +alpha)
  }

  blendEquation (mode) {
    mode |= 0
    if (this._validBlendMode(mode)) {
      return super.blendEquation(mode)
    }
    this.setError(this.INVALID_ENUM)
  }

  blendEquationSeparate (modeRGB, modeAlpha) {
    modeRGB |= 0
    modeAlpha |= 0
    if (this._validBlendMode(modeRGB) && this._validBlendMode(modeAlpha)) {
      return super.blendEquationSeparate(modeRGB, modeAlpha)
    }
    this.setError(this.INVALID_ENUM)
  }

  createBuffer () {
    const id = super.createBuffer()
    const webGLBuffer = new WebGLBuffer(createdName(id), this)
    if (id > 0) this._buffers[id] = webGLBuffer
    return webGLBuffer
  }

  createFramebuffer () {
    const id = super.createFramebuffer()
    const webGLFramebuffer = new WebGLFramebuffer(createdName(id), this)
    if (id > 0) this._framebuffers[id] = webGLFramebuffer
    return webGLFramebuffer
  }

  createProgram () {
    const id = super.createProgram()
    const webGLProgram = new WebGLProgram(createdName(id), this)
    if (id > 0) this._programs[id] = webGLProgram
    return webGLProgram
  }

  createQuery () {
    const id = super.createQuery()
    const query = new WebGLQuery(createdName(id), this)
    if (id > 0) this._queries[id] = query
    return query
  }

  createRenderbuffer () {
    const id = super.createRenderbuffer()
    const webGLRenderbuffer = new WebGLRenderbuffer(createdName(id), this)
    if (id > 0) this._renderbuffers[id] = webGLRenderbuffer
    return webGLRenderbuffer
  }

  createSampler () {
    const id = super.createSampler()
    const sampler = new WebGLSampler(createdName(id), this)
    if (id > 0) this._samplers[id] = sampler
    return sampler
  }

  createTexture () {
    const id = super.createTexture()
    const webGlTexture = new WebGLTexture(createdName(id), this)
    if (id > 0) this._textures[id] = webGlTexture
    return webGlTexture
  }

  createTransformFeedback () {
    const id = super.createTransformFeedback()
    const transformFeedback = new WebGLTransformFeedback(createdName(id), this)
    if (id > 0) this._transformFeedbacks[id] = transformFeedback
    return transformFeedback
  }

  createVertexArray () {
    // TODO: do not expose VAO methods in WebGL 1
    const arrayId = super.createVertexArray()
    const array = new WebGLVertexArrayObject(createdName(arrayId), this)
    if (arrayId > 0) this._vaos[arrayId] = array
    return array
  }

  // A copy, as browsers return a new dictionary each time, so changing it changes nothing.
  getContextAttributes () {
    return { ...this._contextAttributes }
  }

  getExtension (name) {
    const str = name.toLowerCase()
    if (str in this._extensions) {
      return this._extensions[str]
    }

    if (!(str in availableExtensions)) {
      return null
    }

    // The native side warns about extensions it can't enable, such as those of the other WebGL version, so only ask it for supported ones.
    if (!this.getSupportedExtensions().some(supported => supported.toLowerCase() === str)) {
      return null
    }

    super.getExtension(str)
    const ext = availableExtensions[str](this)
    this._extensions[str] = ext
    return ext
  }

  getSupportedExtensions () {
    const ret = super.getSupportedExtensions()
    return ret.split(' ')
  }

  setError (error) {
    NativeWebGL.setError.call(this, error | 0)
  }

  blendFunc (sfactor, dfactor) {
    sfactor |= 0
    dfactor |= 0
    if (!this._validBlendFunc(sfactor) ||
      !this._validBlendFunc(dfactor)) {
      this.setError(this.INVALID_ENUM)
      return
    }
    if ((this._isConstantColorBlendFunc(sfactor) && this._isConstantAlphaBlendFunc(dfactor)) ||
      (this._isConstantColorBlendFunc(dfactor) && this._isConstantAlphaBlendFunc(sfactor))) {
      this.setError(this.INVALID_OPERATION)
      return
    }
    super.blendFunc(sfactor, dfactor)
  }

  blendFuncSeparate (
    srcRGB,
    dstRGB,
    srcAlpha,
    dstAlpha) {
    srcRGB |= 0
    dstRGB |= 0
    srcAlpha |= 0
    dstAlpha |= 0

    if (!(this._validBlendFunc(srcRGB) &&
      this._validBlendFunc(dstRGB) &&
      this._validBlendFunc(srcAlpha) &&
      this._validBlendFunc(dstAlpha))) {
      this.setError(this.INVALID_ENUM)
      return
    }

    if ((this._isConstantColorBlendFunc(srcRGB) && this._isConstantAlphaBlendFunc(dstRGB)) ||
      (this._isConstantColorBlendFunc(dstRGB) && this._isConstantAlphaBlendFunc(srcRGB))) {
      this.setError(this.INVALID_OPERATION)
      return
    }

    super.blendFuncSeparate(
      srcRGB,
      dstRGB,
      srcAlpha,
      dstAlpha)
  }

  // WebGL2's bufferData, bufferSubData, getBufferSubData and compressed texture uploads can use length elements of a typed array or DataView from offset elements in, where a DataView's elements are bytes, or every element from there when length is 0.
  // Returns those bytes, or null after setting INVALID_VALUE if they run past the end of the data.
  _getElementBytes (data, offset, length) {
    const bytes = unpackTypedArray(data)
    if (offset === undefined || !this._isWebGL2()) {
      return bytes
    }
    const elementSize = data.BYTES_PER_ELEMENT || 1
    const elements = bytes.length / elementSize
    offset = Math.trunc(offset) || 0
    length = Math.trunc(length) || elements - offset
    if (offset < 0 || length < 0 || offset + length > elements) {
      this.setError(this.INVALID_VALUE)
      return null
    }
    return bytes.subarray(offset * elementSize, (offset + length) * elementSize)
  }

  bufferData (target, data, usage, srcOffset, length) {
    target |= 0
    usage |= 0

    const isWebGL2Usage = this._isWebGL2() && (
      usage === this.STREAM_READ ||
      usage === this.STREAM_COPY ||
      usage === this.STATIC_READ ||
      usage === this.STATIC_COPY ||
      usage === this.DYNAMIC_READ ||
      usage === this.DYNAMIC_COPY)
    if (usage !== this.STREAM_DRAW &&
      usage !== this.STATIC_DRAW &&
      usage !== this.DYNAMIC_DRAW &&
      !isWebGL2Usage) {
      this.setError(this.INVALID_ENUM)
      return
    }

    if (!this._isBufferTarget(target)) {
      this.setError(this.INVALID_ENUM)
      return
    }

    const active = this._getActiveBuffer(target)
    if (!active) {
      this.setError(this.INVALID_OPERATION)
      return
    }

    // WebIDL takes null and undefined as the nullable ArrayBuffer form, which WebGL rejects, buffers and views as the data form, and anything else as the size form.
    if (data === null || data === undefined) {
      this.setError(this.INVALID_VALUE)
      return
    }

    if (ArrayBuffer.isView(data) || isInstanceOfType(data, 'ArrayBuffer') || isInstanceOfType(data, 'SharedArrayBuffer')) {
      let u8Data = null
      if (ArrayBuffer.isView(data)) {
        u8Data = this._getElementBytes(data, srcOffset, length)
        if (!u8Data) {
          return
        }
      } else {
        u8Data = new Uint8Array(data)
      }
      if (u8Data.length > MAX_BUFFER_SIZE) {
        this.setError(this.INVALID_OPERATION)
        return
      }

      this._saveError()
      super.bufferData(target, u8Data, usage)
      const error = this.getError()
      this._restoreError(error)
      if (error !== this.NO_ERROR) {
        return
      }

      active._size = u8Data.length
      if (target === this.ELEMENT_ARRAY_BUFFER) {
        active._elements = new Uint8Array(u8Data)
      }
    } else {
      // The size converts to a number as WebIDL converts a long long, so a string or a one-element array gives its number, NaN gives 0, and a fraction is dropped.
      const number = Number(data)
      const size = Number.isFinite(number) ? Math.trunc(number) : 0
      if (size < 0) {
        this.setError(this.INVALID_VALUE)
        return
      }
      if (size > MAX_BUFFER_SIZE) {
        this.setError(this.INVALID_OPERATION)
        return
      }

      this._saveError()
      super.bufferData(target, size, usage)
      const error = this.getError()
      this._restoreError(error)
      if (error !== this.NO_ERROR) {
        return
      }

      active._size = size
      if (target === this.ELEMENT_ARRAY_BUFFER) {
        active._elements = new Uint8Array(size)
      }
    }
  }

  bufferSubData (target, offset, data, srcOffset, length) {
    // The data is a buffer or a view, and WebIDL throws a TypeError for anything else, null and numbers included.
    if (!(ArrayBuffer.isView(data) || isInstanceOfType(data, 'ArrayBuffer') || isInstanceOfType(data, 'SharedArrayBuffer'))) {
      throw new TypeError('bufferSubData(GLenum, GLintptr, BufferSource)')
    }
    target |= 0
    offset |= 0

    if (!this._isBufferTarget(target)) {
      this.setError(this.INVALID_ENUM)
      return
    }

    const active = this._getActiveBuffer(target)
    if (!active) {
      this.setError(this.INVALID_OPERATION)
      return
    }

    if (offset < 0) {
      this.setError(this.INVALID_VALUE)
      return
    }

    let u8Data = null
    if (ArrayBuffer.isView(data)) {
      u8Data = this._getElementBytes(data, srcOffset, length)
      if (!u8Data) {
        return
      }
    } else {
      u8Data = new Uint8Array(data)
    }

    // The data has to fit in the buffer from offset, so empty data fits even at its end.
    if (offset + u8Data.length > active._size) {
      this.setError(this.INVALID_VALUE)
      return
    }

    if (target === this.ELEMENT_ARRAY_BUFFER) {
      active._elements.set(u8Data, offset)
    }

    super.bufferSubData(target, offset, u8Data)
  }

  getBufferSubData (target, srcByteOffset, dstBuffer, dstOffset = 0, length = 0) {
    target |= 0
    srcByteOffset = Math.trunc(srcByteOffset) || 0
    if (!ArrayBuffer.isView(dstBuffer)) {
      throw new TypeError('getBufferSubData(GLenum, GLintptr, ArrayBufferView, GLuint, GLuint)')
    }

    if (!this._isBufferTarget(target)) {
      this.setError(this.INVALID_ENUM)
      return
    }

    if (!this._getActiveBuffer(target)) {
      this.setError(this.INVALID_OPERATION)
      return
    }

    if (srcByteOffset < 0) {
      this.setError(this.INVALID_VALUE)
      return
    }

    const bytes = this._getElementBytes(dstBuffer, dstOffset, length)
    if (!bytes) {
      return
    }

    super.getBufferSubData(target, srcByteOffset, bytes)
  }

  checkFramebufferStatus (target) {
    target |= 0
    if (!this._checkWebGL1FramebufferTarget(target)) {
      return 0
    }
    return super.checkFramebufferStatus(target)
  }

  clear (mask) {
    if (!this._framebufferOk()) {
      return
    }
    return super.clear(mask | 0)
  }

  clearColor (red, green, blue, alpha) {
    return super.clearColor(+red, +green, +blue, +alpha)
  }

  clearDepth (depth) {
    return super.clearDepth(+depth)
  }

  clearStencil (s) {
    this._checkStencil = false
    return super.clearStencil(s | 0)
  }

  colorMask (red, green, blue, alpha) {
    return super.colorMask(!!red, !!green, !!blue, !!alpha)
  }

  compileShader (shader) {
    if (!checkNonNullObject(shader)) {
      throw new TypeError('compileShader(WebGLShader)')
    }
    if (this._checkWrapper(shader, WebGLShader) &&
      this._checkShaderSource(shader)) {
      super.compileShader(shader._ | 0)
    }
  }

  copyTexImage2D (
    target,
    level,
    internalFormat,
    x, y, width, height,
    border) {
    target |= 0
    level |= 0
    internalFormat |= 0
    x |= 0
    y |= 0
    width |= 0
    height |= 0
    border |= 0

    this._saveError()
    super.copyTexImage2D(
      target,
      level,
      internalFormat,
      x,
      y,
      width,
      height,
      border)
    const error = this.getError()
    this._restoreError(error)

    // No texture may be bound, though GL found no error, once ANGLE has lost the context, which can be before a check point has found the loss.
    const texture = error === this.NO_ERROR && this._getTexImage(target)
    if (texture) {
      texture._format = gl.RGBA
      texture._type = gl.UNSIGNED_BYTE
    }
  }

  copyTexSubImage2D (
    target,
    level,
    xoffset, yoffset,
    x, y, width, height) {
    target |= 0
    level |= 0
    xoffset |= 0
    yoffset |= 0
    x |= 0
    y |= 0
    width |= 0
    height |= 0

    super.copyTexSubImage2D(
      target,
      level,
      xoffset,
      yoffset,
      x,
      y,
      width,
      height)
  }

  cullFace (mode) {
    return super.cullFace(mode | 0)
  }

  createShader (type) {
    type |= 0
    if (type !== this.FRAGMENT_SHADER &&
      type !== this.VERTEX_SHADER) {
      this.setError(this.INVALID_ENUM)
      return null
    }
    const id = super.createShader(type)
    const result = new WebGLShader(createdName(id), this, type)
    if (id > 0) this._shaders[id] = result
    return result
  }

  deleteProgram (object) {
    return this._deleteLinkable('deleteProgram', object, WebGLProgram)
  }

  deleteShader (object) {
    return this._deleteLinkable('deleteShader', object, WebGLShader)
  }

  _deleteLinkable (name, object, Type) {
    if (!checkObject(object)) {
      throw new TypeError(name + '(' + Type.name + ')')
    }
    if (object instanceof Type &&
      this._checkOwns(object)) {
      object._pendingDelete = true
      object._checkDelete()
      return
    }
    if (object) {
      this.setError(this.INVALID_OPERATION)
    }
  }

  deleteBuffer (buffer) {
    if (!checkObject(buffer) ||
      (buffer && !(buffer instanceof WebGLBuffer))) {
      throw new TypeError('deleteBuffer(WebGLBuffer)')
    }

    if (!buffer) {
      return
    }

    if (!(buffer instanceof WebGLBuffer &&
      this._checkOwns(buffer))) {
      this.setError(this.INVALID_OPERATION)
      return
    }

    // Deleting it again does nothing, so it stays attached to the vertex array objects that still use it.
    if (buffer._pendingDelete) {
      return
    }

    if (this._vertexGlobalState._arrayBufferBinding === buffer) {
      this.bindBuffer(this.ARRAY_BUFFER, null)
    }
    if (this._vertexObjectState._elementArrayBufferBinding === buffer) {
      this.bindBuffer(this.ELEMENT_ARRAY_BUFFER, null)
    }
    // GL unbinds a buffer when it's deleted, but deleting it waits while a vertex array object refers to it.
    if (this._isWebGL2()) {
      for (const target of [this.COPY_READ_BUFFER, this.COPY_WRITE_BUFFER, this.PIXEL_PACK_BUFFER, this.PIXEL_UNPACK_BUFFER, this.TRANSFORM_FEEDBACK_BUFFER, this.UNIFORM_BUFFER]) {
        if (this._getActiveBuffer(target) === buffer) {
          super.bindBuffer(target, 0)
        }
      }
    }

    // GL deletes the buffer at once, which detaches it from the bound vertex array object and transform feedback object. Others keep using it, and getVertexAttrib and getIndexedParameter keep returning it from them, until they let go of it.
    this._vertexObjectState.releaseArrayBuffer(buffer)
    if (this._isWebGL2()) {
      const transformFeedbackBuffers = this._transformFeedbackBuffers()
      for (let i = 0; i < transformFeedbackBuffers.length; i++) {
        if (transformFeedbackBuffers[i] === buffer) {
          transformFeedbackBuffers[i] = null
        }
      }
    }
    buffer._deleteName()
    buffer._pendingDelete = true
    buffer._checkDelete()
  }

  deleteFramebuffer (framebuffer) {
    if (!checkObject(framebuffer)) {
      throw new TypeError('deleteFramebuffer(WebGLFramebuffer)')
    }

    if (!framebuffer) {
      return
    }

    if (!(framebuffer instanceof WebGLFramebuffer &&
      this._checkOwns(framebuffer))) {
      this.setError(this.INVALID_OPERATION)
      return
    }

    if (this._activeFramebuffers.draw === framebuffer && this._activeFramebuffers.read === framebuffer) {
      this.bindFramebuffer(this.FRAMEBUFFER, null)
    } else if (this._isWebGL2()) {
      if (this._activeFramebuffers.read === framebuffer) {
        this.bindFramebuffer(this.READ_FRAMEBUFFER, null)
      } else if (this._activeFramebuffers.draw === framebuffer) {
        this.bindFramebuffer(this.DRAW_FRAMEBUFFER, null)
      }
    }

    framebuffer._pendingDelete = true
    framebuffer._checkDelete()
  }

  // Need to handle textures and render buffers as a special case:
  // When a texture gets deleted, we need to do the following extra steps:
  //  1. Is it bound to the current texture unit?
  //     If so, then unbind it
  //  2. Is it attached to the active fbo?
  //     If so, then detach it
  //
  // For renderbuffers only need to do second step
  //
  // After this, proceed with the usual deletion algorithm
  //
  deleteRenderbuffer (renderbuffer) {
    if (!checkObject(renderbuffer)) {
      throw new TypeError('deleteRenderbuffer(WebGLRenderbuffer)')
    }

    if (!renderbuffer) {
      return
    }

    if (!(renderbuffer instanceof WebGLRenderbuffer &&
      this._checkOwns(renderbuffer))) {
      this.setError(this.INVALID_OPERATION)
      return
    }

    if (this._activeRenderbuffer === renderbuffer) {
      this.bindRenderbuffer(this.RENDERBUFFER, null)
    }

    renderbuffer._pendingDelete = true
    renderbuffer._checkDelete()
  }

  // GL keeps a deleted query active until its target's query ends, so it's ended here, as browsers do.
  deleteQuery (query) {
    if (this._checkDeleteArgument(query, WebGLQuery, 'deleteQuery(WebGLQuery)')) {
      if (query._target && super.getQuery(query._target, this.CURRENT_QUERY) === query._) {
        super.endQuery(query._target)
      }
      delete this._queries[query._]
      super.deleteQuery(query._)
      query._ = 0
    }
  }

  // GL unbinds a sampler from every texture unit when it's deleted.
  deleteSampler (sampler) {
    if (this._checkDeleteArgument(sampler, WebGLSampler, 'deleteSampler(WebGLSampler)')) {
      delete this._samplers[sampler._]
      super.deleteSampler(sampler._)
      sampler._ = 0
    }
  }

  deleteTexture (texture) {
    if (!checkObject(texture)) {
      throw new TypeError('deleteTexture(WebGLTexture)')
    }

    if (texture instanceof WebGLTexture) {
      if (!this._checkOwns(texture)) {
        this.setError(this.INVALID_OPERATION)
        return
      }
    } else {
      return
    }

    // Unbind from all texture units
    const curActive = this._activeTextureUnit

    for (let i = 0; i < this._textureUnits.length; ++i) {
      const unit = this._textureUnits[i]
      if (unit._bind2D === texture) {
        this.activeTexture(this.TEXTURE0 + i)
        this.bindTexture(this.TEXTURE_2D, null)
      } else if (unit._bindCube === texture) {
        this.activeTexture(this.TEXTURE0 + i)
        this.bindTexture(this.TEXTURE_CUBE_MAP, null)
      } else if (this._isWebGL2() && unit._bind2DArray === texture) {
        this.activeTexture(this.TEXTURE0 + i)
        this.bindTexture(this.TEXTURE_2D_ARRAY, null)
      } else if (this._isWebGL2() && unit._bind3D === texture) {
        this.activeTexture(this.TEXTURE0 + i)
        this.bindTexture(this.TEXTURE_3D, null)
      }
    }
    this.activeTexture(this.TEXTURE0 + curActive)

    // Mark texture for deletion
    texture._pendingDelete = true
    texture._checkDelete()
  }

  // GL sets INVALID_OPERATION instead of deleting an active transform feedback, and binds the default one in place of a bound one it deletes.
  deleteTransformFeedback (transformFeedback) {
    if (!this._checkDeleteArgument(transformFeedback, WebGLTransformFeedback, 'deleteTransformFeedback(WebGLTransformFeedback)')) {
      return
    }
    this._saveError()
    super.deleteTransformFeedback(transformFeedback._)
    const error = this.getError()
    this._restoreError(error)
    if (error === this.NO_ERROR) {
      delete this._transformFeedbacks[transformFeedback._]
      transformFeedback._ = 0
    }
  }

  deleteVertexArray (array) {
    if (!checkObject(array)) {
      throw new TypeError('deleteVertexArray(WebGLVertexArrayObject)')
    }

    if (!array) {
      return
    }

    if (!(array instanceof WebGLVertexArrayObject &&
      this._checkOwns(array))) {
      this.setError(gl.INVALID_OPERATION)
      return
    }

    if (array._pendingDelete) {
      return
    }

    if (this._activeVertexArrayObject === array) {
      this.bindVertexArray(null)
    }

    array._pendingDelete = true
    array._checkDelete()
  }

  depthFunc (func) {
    func |= 0
    switch (func) {
      case this.NEVER:
      case this.LESS:
      case this.EQUAL:
      case this.LEQUAL:
      case this.GREATER:
      case this.NOTEQUAL:
      case this.GEQUAL:
      case this.ALWAYS:
        return super.depthFunc(func)
      default:
        this.setError(this.INVALID_ENUM)
    }
  }

  depthMask (flag) {
    return super.depthMask(!!flag)
  }

  depthRange (zNear, zFar) {
    zNear = +zNear
    zFar = +zFar
    if (zNear <= zFar) {
      return super.depthRange(zNear, zFar)
    }
    this.setError(this.INVALID_OPERATION)
  }

  // STACKGL_destroy_context's destroy, which a canvas's dispose calls too: it frees the context's native resources and loses it for good. webglcontextlost fires, as for any loss, but canceling it doesn't let restoreContext restore the context. Destroying it again does nothing.
  destroy () {
    if (!this._destroyed) {
      this._lose(false)
    }
  }

  // Frees the native resources, binds the wrapper to a LostContext, as the WebGL spec's lost context, and fires webglcontextlost at the canvas after this task, as browsers do. restorable says whether canceling that event lets the context be restored, and reset whether ANGLE lost it, as after a GPU reset. Returns the LostContext, or null for a context with no wrapper.
  _lose (restorable, reset = false) {
    if (reset) {
      // The native context's calls do nothing from now on, and it's destroyed after this task, so that a method that found the loss partway through, such as a texture upload of this context's own canvas, finishes rather than throw.
      super._markLost()
      afterTask(() => super.destroy())
    } else {
      super.destroy()
    }
    // Native calls throw, or do nothing, after this, so the canvas, texture uploads, and the extensions check it.
    this._destroyed = true
    // createContext destroys contexts it doesn't return, which have no wrapper, and nothing can listen for their loss.
    if (!this._wrapper) {
      return null
    }
    const lost = new LostContext(this, restorable, currentContext(this._wrapper), reset)
    rebinders.get(this._wrapper)(lost)
    afterTask(() => lost._fireContextLost())
    return lost
  }

  // Loses the context as a GPU reset does: canceling webglcontextlost then restores it without restoreContext, as in browsers. Returns the LostContext.
  _loseToReset () {
    return this._lose(true, true)
  }

  // Asks ANGLE whether it has lost the context, as it does when the GPU is reset or runs out of memory, and newer ANGLE after an error from the driver, and loses it then, as browsers do. ANGLE only learns of a GPU reset with reset notification, but says when it has lost a context without it too. Returns the LostContext, or null when it isn't lost. watchForResets says where it's called.
  _checkReset () {
    return super._getGraphicsResetStatus() === this.NO_ERROR ? null : this._loseToReset()
  }

  // WEBGL_lose_context's loseContext: it loses the context as destroy does, but canceling webglcontextlost lets restoreContext restore it.
  _loseContext () {
    this._lose(true)
  }

  // WEBGL_lose_context's restoreContext, which sets INVALID_OPERATION when the context isn't lost.
  _restoreContext () {
    this.setError(this.INVALID_OPERATION)
  }

  detachShader (program, shader) {
    if (!checkNonNullObject(program) ||
      !checkNonNullObject(shader)) {
      throw new TypeError('detachShader(WebGLProgram, WebGLShader)')
    }
    if (this._checkWrapper(program, WebGLProgram) &&
      this._checkWrapper(shader, WebGLShader)) {
      if (program._linked(shader)) {
        super.detachShader(program._, shader._)
        program._unlink(shader)
      } else {
        this.setError(this.INVALID_OPERATION)
      }
    }
  }

  disable (cap) {
    cap |= 0
    if (cap === PRIMITIVE_RESTART_FIXED_INDEX) {
      this.setError(this.INVALID_ENUM)
      return
    }
    super.disable(cap)
    if (cap === this.TEXTURE_2D ||
      cap === this.TEXTURE_CUBE_MAP) {
      const active = this._getActiveTextureUnit()
      if (active._mode === cap) {
        active._mode = 0
      }
    }
  }

  disableVertexAttribArray (index) {
    index |= 0
    if (index < 0 || index >= this._vertexObjectState._attribs.length) {
      this.setError(this.INVALID_VALUE)
      return
    }
    super.disableVertexAttribArray(index)
    this._vertexObjectState._attribs[index]._isPointer = false
  }

  drawArrays (mode, first, count) {
    mode |= 0
    first |= 0
    count |= 0

    return super.drawArrays(mode, first, count)
  }

  // The native drawBuffers and readBuffer turn BACK into COLOR_ATTACHMENT0, which stands for BACK in the framebuffer object that's the default framebuffer here, so WebGL's rules for BACK are checked first.
  drawBuffers (buffers) {
    if (typeof buffers !== 'object' || buffers === null || typeof buffers[Symbol.iterator] !== 'function') {
      throw new TypeError('drawBuffers(sequence<GLenum>)')
    }
    buffers = Array.from(buffers, buffer => buffer | 0)
    // The default framebuffer takes only BACK or NONE, and a framebuffer object never takes BACK.
    if (this._activeFramebuffers.draw
      ? buffers.includes(this.BACK)
      : buffers.length !== 1 || (buffers[0] !== this.BACK && buffers[0] !== this.NONE)) {
      this.setError(this.INVALID_OPERATION)
      return
    }
    super.drawBuffers(buffers)
  }

  drawElements (mode, count, type, ioffset) {
    mode |= 0
    count |= 0
    type |= 0

    return super.drawElements(mode, count, type, ioffset)
  }

  enable (cap) {
    cap |= 0
    if (cap === PRIMITIVE_RESTART_FIXED_INDEX) {
      this.setError(this.INVALID_ENUM)
      return
    }
    super.enable(cap)
  }

  enableVertexAttribArray (index) {
    index |= 0
    if (index < 0 || index >= this._vertexObjectState._attribs.length) {
      this.setError(this.INVALID_VALUE)
      return
    }

    super.enableVertexAttribArray(index)

    this._vertexObjectState._attribs[index]._isPointer = true
  }

  finish () {
    return super.finish()
  }

  flush () {
    return super.flush()
  }

  framebufferRenderbuffer (
    target,
    attachment,
    renderbufferTarget,
    renderbuffer) {
    target = target | 0
    attachment = attachment | 0
    renderbufferTarget = renderbufferTarget | 0

    if (!checkObject(renderbuffer)) {
      throw new TypeError('framebufferRenderbuffer(GLenum, GLenum, GLenum, WebGLRenderbuffer)')
    }

    if (!this._checkWebGL1FramebufferTarget(target)) {
      return
    }

    if (!this._checkColorAttachment(attachment)) {
      return
    }

    // Since we emulate the default framebuffer, we can't rely on ANGLE's validation.
    if (!this._getActiveFramebuffer(target)) {
      this.setError(this.INVALID_OPERATION)
      return
    }

    if (renderbuffer && !this._checkWrapper(renderbuffer, WebGLRenderbuffer)) {
      return
    }

    this._saveError()
    super.framebufferRenderbuffer(target, attachment, renderbufferTarget, renderbuffer?._ ?? null)
    const error = this.getError()
    this._restoreError(error)
    if (error === this.NO_ERROR) {
      this._setAttachment(target, attachment, renderbuffer)
    }
  }

  framebufferTexture2D (
    target,
    attachment,
    textarget,
    texture,
    level) {
    target |= 0
    attachment |= 0
    textarget |= 0
    level |= 0
    if (!checkObject(texture)) {
      throw new TypeError('framebufferTexture2D(GLenum, GLenum, GLenum, WebGLTexture, GLint)')
    }

    if (!this._checkWebGL1FramebufferTarget(target)) {
      return
    }

    if (!this._checkColorAttachment(attachment)) {
      return
    }

    // Check object ownership
    if (texture && !this._checkWrapper(texture, WebGLTexture)) {
      return
    }

    // Since we emulate the default framebuffer, we can't rely on ANGLE's validation.
    if (!this._getActiveFramebuffer(target)) {
      this.setError(this.INVALID_OPERATION)
      return
    }

    this._saveError()
    super.framebufferTexture2D(target, attachment, textarget, texture?._ ?? null, level)
    const error = this.getError()
    this._restoreError(error)
    if (error === this.NO_ERROR) {
      this._setAttachment(target, attachment, texture)
    }
  }

  framebufferTextureLayer (target, attachment, texture, level, layer) {
    target |= 0
    attachment |= 0
    level |= 0
    layer |= 0
    if (!checkObject(texture)) {
      throw new TypeError('framebufferTextureLayer(GLenum, GLenum, WebGLTexture, GLint, GLint)')
    }

    if (!this._checkColorAttachment(attachment)) {
      return
    }

    // Check object ownership
    if (texture && !this._checkWrapper(texture, WebGLTexture)) {
      return
    }

    // Since we emulate the default framebuffer, we can't rely on ANGLE's validation.
    if (!this._getActiveFramebuffer(target)) {
      this.setError(this.INVALID_OPERATION)
      return
    }

    this._saveError()
    super.framebufferTextureLayer(target, attachment, texture?._ ?? null, level, layer)
    const error = this.getError()
    this._restoreError(error)
    if (error === this.NO_ERROR) {
      this._setAttachment(target, attachment, texture)
    }
  }

  frontFace (mode) {
    return super.frontFace(mode | 0)
  }

  generateMipmap (target) {
    return super.generateMipmap(target | 0) | 0
  }

  getActiveAttrib (program, index) {
    if (!checkNonNullObject(program)) {
      throw new TypeError('getActiveAttrib(WebGLProgram)')
    } else if (this._checkWrapper(program, WebGLProgram)) {
      const info = super.getActiveAttrib(program._ | 0, index | 0)
      if (info) {
        return new WebGLActiveInfo(info, this)
      }
    }
    return null
  }

  getActiveUniform (program, index) {
    if (!checkNonNullObject(program)) {
      throw new TypeError('getActiveUniform(WebGLProgram, GLint)')
    } else if (this._checkWrapper(program, WebGLProgram)) {
      const info = super.getActiveUniform(program._ | 0, index | 0)
      if (info) {
        return new WebGLActiveInfo(info, this)
      }
    }
    return null
  }

  getActiveUniformBlockParameter (program, uniformBlockIndex, pname) {
    if (!checkNonNullObject(program)) {
      throw new TypeError('getActiveUniformBlockParameter(WebGLProgram, GLuint, GLenum)')
    }
    pname |= 0
    if (!this._checkWrapper(program, WebGLProgram)) {
      return null
    }

    // WebGL leaves out UNIFORM_BLOCK_NAME_LENGTH, which OpenGL ES has.
    switch (pname) {
      case this.UNIFORM_BLOCK_BINDING:
      case this.UNIFORM_BLOCK_DATA_SIZE:
      case this.UNIFORM_BLOCK_ACTIVE_UNIFORMS:
      case this.UNIFORM_BLOCK_ACTIVE_UNIFORM_INDICES:
      case this.UNIFORM_BLOCK_REFERENCED_BY_VERTEX_SHADER:
      case this.UNIFORM_BLOCK_REFERENCED_BY_FRAGMENT_SHADER:
        break
      default:
        this.setError(this.INVALID_ENUM)
        return null
    }

    this._saveError()
    const value = super.getActiveUniformBlockParameter(program._ | 0, uniformBlockIndex | 0, pname)
    const error = this.getError()
    this._restoreError(error)
    if (error !== this.NO_ERROR || value === null) {
      return null
    }
    switch (pname) {
      case this.UNIFORM_BLOCK_ACTIVE_UNIFORM_INDICES:
        return new Uint32Array(value)
      case this.UNIFORM_BLOCK_REFERENCED_BY_VERTEX_SHADER:
      case this.UNIFORM_BLOCK_REFERENCED_BY_FRAGMENT_SHADER:
        return !!value
      default:
        return value
    }
  }

  getActiveUniformBlockName (program, uniformBlockIndex) {
    if (!checkNonNullObject(program)) {
      throw new TypeError('getActiveUniformBlockName(WebGLProgram, GLuint)')
    } else if (this._checkWrapper(program, WebGLProgram)) {
      // A program that hasn't linked has no blocks, for which GL would set INVALID_VALUE, but browsers check the link first.
      this._readLink(program)
      if (!program._linkStatus) {
        this.setError(this.INVALID_OPERATION)
        return null
      }
      return super.getActiveUniformBlockName(program._ | 0, uniformBlockIndex | 0)
    }
    return null
  }

  getActiveUniforms (program, uniformIndices, pname) {
    if (!checkNonNullObject(program) ||
      typeof uniformIndices !== 'object' || uniformIndices === null || typeof uniformIndices[Symbol.iterator] !== 'function') {
      throw new TypeError('getActiveUniforms(WebGLProgram, sequence<GLuint>, GLenum)')
    }
    const indices = Array.from(uniformIndices, index => index >>> 0)
    pname |= 0
    if (!this._checkWrapper(program, WebGLProgram)) {
      return null
    }

    // WebGL leaves out UNIFORM_NAME_LENGTH, which OpenGL ES has.
    switch (pname) {
      case this.UNIFORM_TYPE:
      case this.UNIFORM_SIZE:
      case this.UNIFORM_BLOCK_INDEX:
      case this.UNIFORM_OFFSET:
      case this.UNIFORM_ARRAY_STRIDE:
      case this.UNIFORM_MATRIX_STRIDE:
      case this.UNIFORM_IS_ROW_MAJOR:
        break
      default:
        this.setError(this.INVALID_ENUM)
        return null
    }

    this._saveError()
    const values = super.getActiveUniforms(program._ | 0, indices, pname)
    const error = this.getError()
    this._restoreError(error)
    if (error !== this.NO_ERROR) {
      return null
    }
    return pname === this.UNIFORM_IS_ROW_MAJOR ? values.map(Boolean) : values
  }

  getAttachedShaders (program) {
    if (!checkNonNullObject(program) || !(program instanceof WebGLProgram)) {
      throw new TypeError('getAttachedShaders(WebGLProgram)')
    }
    if (this._checkWrapper(program, WebGLProgram)) {
      const shaderArray = super.getAttachedShaders(program._ | 0)
      if (!shaderArray) {
        return null
      }
      const unboxedShaders = new Array(shaderArray.length)
      for (let i = 0; i < shaderArray.length; ++i) {
        unboxedShaders[i] = this._shaders[shaderArray[i]]
      }
      return unboxedShaders
    }
    return null
  }

  getAttribLocation (program, name) {
    if (!checkNonNullObject(program)) {
      throw new TypeError('getAttribLocation(WebGLProgram, String)')
    }
    name += ''
    if (!isValidString(name) || name.length > this._maxLocationLength()) {
      this.setError(this.INVALID_VALUE)
    } else if (this._checkWrapper(program, WebGLProgram)) {
      return super.getAttribLocation(program._ | 0, name + '')
    }
    return -1
  }

  getInternalformatParameter (target, internalformat, pname) {
    target |= 0
    internalformat |= 0
    pname |= 0
    // WebGL only has SAMPLES, which OpenGL ES has alongside NUM_SAMPLE_COUNTS.
    if (pname !== this.SAMPLES) {
      this.setError(this.INVALID_ENUM)
      return null
    }
    // EXT_texture_norm16 adds its formats that can be rendered to, as in Chrome.
    const norm16 = this._extensions.ext_texture_norm16
    if (!INTERNALFORMAT_NAMES.some(name => this[name] === internalformat) &&
      !(norm16 && (internalformat === norm16.R16_EXT || internalformat === norm16.RG16_EXT || internalformat === norm16.RGBA16_EXT))) {
      this.setError(this.INVALID_ENUM)
      return null
    }
    this._saveError()
    const samples = super.getInternalformatParameter(target, internalformat, pname)
    const error = this.getError()
    this._restoreError(error)
    if (error !== this.NO_ERROR) {
      return null
    }
    return new Int32Array(samples)
  }

  getParameter (pname) {
    pname |= 0
    if (OMITTED_PARAMETERS.has(pname) || (!this._isWebGL2() && WEBGL1_UNAVAILABLE_PARAMETERS.has(pname))) {
      this.setError(this.INVALID_ENUM)
      return null
    }
    switch (pname) {
      case this.COMPRESSED_TEXTURE_FORMATS:
        return new Uint32Array(super.getParameter(pname))
      // WebGL returns these as typed arrays, which the native method doesn't make.
      case this.ALIASED_LINE_WIDTH_RANGE:
      case this.ALIASED_POINT_SIZE_RANGE:
      case this.BLEND_COLOR:
      case this.COLOR_CLEAR_VALUE:
      case this.DEPTH_RANGE: {
        const value = super.getParameter(pname)
        return value && new Float32Array(value)
      }
      case this.MAX_VIEWPORT_DIMS:
      case this.SCISSOR_BOX:
      case this.VIEWPORT: {
        const value = super.getParameter(pname)
        return value && new Int32Array(value)
      }
      case this.ARRAY_BUFFER_BINDING:
        return this._vertexGlobalState._arrayBufferBinding
      case this.ELEMENT_ARRAY_BUFFER_BINDING:
        return this._vertexObjectState._elementArrayBufferBinding
      case this.COPY_READ_BUFFER_BINDING:
        return this._getActiveBuffer(this.COPY_READ_BUFFER)
      case this.COPY_WRITE_BUFFER_BINDING:
        return this._getActiveBuffer(this.COPY_WRITE_BUFFER)
      case this.PIXEL_PACK_BUFFER_BINDING:
        return this._getActiveBuffer(this.PIXEL_PACK_BUFFER)
      case this.PIXEL_UNPACK_BUFFER_BINDING:
        return this._getActiveBuffer(this.PIXEL_UNPACK_BUFFER)
      case this.TRANSFORM_FEEDBACK_BUFFER_BINDING:
        return this._getActiveBuffer(this.TRANSFORM_FEEDBACK_BUFFER)
      case this.TRANSFORM_FEEDBACK_BINDING:
        return this._transformFeedbacks[super.getParameter(pname)] || null
      case this.UNIFORM_BUFFER_BINDING:
        return this._getActiveBuffer(this.UNIFORM_BUFFER)
      case this.CURRENT_PROGRAM:
        return this._activeProgram
      case this.FRAMEBUFFER_BINDING:
        return this._activeFramebuffers.draw
      case this.READ_FRAMEBUFFER_BINDING:
        return this._activeFramebuffers.read
      case this.RENDERBUFFER_BINDING:
        return this._activeRenderbuffer
      case this.SAMPLER_BINDING:
        return this._samplers[super.getParameter(pname)] || null
      case this.TEXTURE_BINDING_2D:
        return this._getActiveTextureUnit()._bind2D
      case this.TEXTURE_BINDING_CUBE_MAP:
        return this._getActiveTextureUnit()._bindCube
      case this.TEXTURE_BINDING_2D_ARRAY:
        return this._getActiveTextureUnit()._bind2DArray
      case this.TEXTURE_BINDING_3D:
        return this._getActiveTextureUnit()._bind3D
      case this.VERTEX_ARRAY_BINDING:
        return this._activeVertexArrayObject
      // The default framebuffer is a framebuffer object here, so GL reports COLOR_ATTACHMENT0 for its first draw buffer and its read buffer where WebGL has BACK.
      case DRAW_BUFFER0:
      case this.READ_BUFFER: {
        const value = super.getParameter(pname)
        const framebuffer = pname === DRAW_BUFFER0 ? this._activeFramebuffers.draw : this._activeFramebuffers.read
        return !framebuffer && value === this.COLOR_ATTACHMENT0 ? this.BACK : value
      }
      case this.MAX_CLIENT_WAIT_TIMEOUT_WEBGL:
        return MAX_CLIENT_WAIT_TIMEOUT
      case this.VERSION:
        return (this._isWebGL2() ? 'WebGL 2.0 stack-gl ' : 'WebGL 1.0 stack-gl ') + HEADLESS_VERSION
      case this.VENDOR:
        return 'stack-gl'
      case this.RENDERER:
        return 'ANGLE'
      case this.SHADING_LANGUAGE_VERSION:
        return this._isWebGL2() ? 'WebGL GLSL ES 3.00 stack-gl' : 'WebGL GLSL ES 1.0 stack-gl'

      default:
        if (this._extensions) {
          if (this._extensions.oes_vertex_array_object && pname === this._extensions.oes_vertex_array_object.VERTEX_ARRAY_BINDING_OES) {
            return this._extensions.oes_vertex_array_object._activeVertexArrayObject
          }
          // VENDOR and RENDERER above are fixed, while the unmasked strings come from ANGLE and name the GPU and the backend ANGLE uses.
          const debugRendererInfo = this._extensions.webgl_debug_renderer_info
          if (debugRendererInfo && pname === debugRendererInfo.UNMASKED_VENDOR_WEBGL) {
            return super.getParameter(this.VENDOR)
          }
          if (debugRendererInfo && pname === debugRendererInfo.UNMASKED_RENDERER_WEBGL) {
            return super.getParameter(this.RENDERER)
          }
        }
        return super.getParameter(pname)
    }
  }

  getShaderPrecisionFormat (
    shaderType,
    precisionType) {
    shaderType |= 0
    precisionType |= 0

    if (!(shaderType === this.FRAGMENT_SHADER ||
      shaderType === this.VERTEX_SHADER) ||
      !(precisionType === this.LOW_FLOAT ||
        precisionType === this.MEDIUM_FLOAT ||
        precisionType === this.HIGH_FLOAT ||
        precisionType === this.LOW_INT ||
        precisionType === this.MEDIUM_INT ||
        precisionType === this.HIGH_INT)) {
      this.setError(this.INVALID_ENUM)
      return
    }

    const format = super.getShaderPrecisionFormat(shaderType, precisionType)
    if (!format) {
      return null
    }

    return new WebGLShaderPrecisionFormat(format, this)
  }

  getBufferParameter (target, pname) {
    target |= 0
    pname |= 0
    if (!this._isBufferTarget(target)) {
      this.setError(this.INVALID_ENUM)
      return null
    }

    switch (pname) {
      case this.BUFFER_SIZE:
      case this.BUFFER_USAGE:
        return super.getBufferParameter(target | 0, pname | 0)
      default:
        this.setError(this.INVALID_ENUM)
        return null
    }
  }

  getError () {
    return super.getError()
  }

  getFragDataLocation (program, name) {
    if (!checkNonNullObject(program)) {
      throw new TypeError('getFragDataLocation(WebGLProgram, String)')
    }
    name += ''
    if (!isValidString(name) || name.length > this._maxLocationLength()) {
      this.setError(this.INVALID_VALUE)
    } else if (this._checkWrapper(program, WebGLProgram)) {
      return super.getFragDataLocation(program._ | 0, name)
    }
    return -1
  }

  getFramebufferAttachmentParameter (target, attachment, pname) {
    target |= 0
    attachment |= 0
    pname |= 0

    if (!this._checkWebGL1FramebufferTarget(target)) {
      return null
    }

    if (!this._checkColorAttachment(attachment)) {
      return null
    }

    // Since we emulate the default framebuffer, we can't rely on ANGLE's validation.
    const framebuffer = this._getActiveFramebuffer(target)
    if (!framebuffer) {
      if (this._isWebGL2()) {
        return this._getDefaultFramebufferAttachmentParameter(target, attachment, pname)
      }
      this.setError(this.INVALID_OPERATION)
      return null
    }

    // The default framebuffer's names for its buffers aren't attachment points of a framebuffer object, which WebGL2 makes INVALID_ENUM where ANGLE sets INVALID_OPERATION.
    if (this._isWebGL2() && (attachment === this.BACK || attachment === this.DEPTH || attachment === this.STENCIL)) {
      this.setError(this.INVALID_ENUM)
      return null
    }

    // WebGL2 answers for DEPTH_STENCIL_ATTACHMENT when the same object, or nothing, is attached for depth and stencil, and sets INVALID_OPERATION when they differ. ANGLE compares the attached images instead, so it fails for two layers of one texture, and when nothing is attached, so the object's type and name come from the depth attachment.
    if (this._isWebGL2() && attachment === this.DEPTH_STENCIL_ATTACHMENT) {
      const attached = point => framebuffer._attachments[point]?.object ?? null
      if (attached(this.DEPTH_ATTACHMENT) !== attached(this.STENCIL_ATTACHMENT)) {
        this.setError(this.INVALID_OPERATION)
        return null
      }
      if (pname === this.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE || pname === this.FRAMEBUFFER_ATTACHMENT_OBJECT_NAME) {
        attachment = this.DEPTH_ATTACHMENT
      }
    }

    // OpenGL ES 3.0 sets INVALID_OPERATION for every parameter but the object's type and name at an attachment point with nothing attached, even for a value that isn't a parameter, which ANGLE checks first.
    if (this._isWebGL2() &&
      pname !== this.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE &&
      pname !== this.FRAMEBUFFER_ATTACHMENT_OBJECT_NAME &&
      this._getAttachmentType(target, attachment) === this.NONE) {
      this.setError(this.INVALID_OPERATION)
      return null
    }

    this._saveError()
    const result = super.getFramebufferAttachmentParameter(target, attachment, pname)
    const error = super.getError()
    this._restoreError(error)

    if (error) {
      return null
    }

    if (error === this.NO_ERROR && pname === this.FRAMEBUFFER_ATTACHMENT_OBJECT_NAME) {
      // The attached object may have been deleted, so it's found by what was attached rather than by GL's id when they agree.
      const entry = framebuffer._attachments[attachment === this.DEPTH_STENCIL_ATTACHMENT ? this.DEPTH_ATTACHMENT : attachment]
      if (entry && entry.id === result) {
        return entry.object
      }
      const type = super.getFramebufferAttachmentParameter(target, attachment, this.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE)
      if (type === this.RENDERBUFFER) {
        return this._renderbuffers[result] || null
      } else {
        return this._textures[result] || null
      }
    }

    return result
  }

  // Returns what's attached at attachment of the framebuffer bound to target, as FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE gives it, or null without setting an error if target or attachment isn't valid.
  _getAttachmentType (target, attachment) {
    this._saveError()
    const type = super.getFramebufferAttachmentParameter(target, attachment, this.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE)
    const error = super.getError()
    this._restoreError(this.NO_ERROR)
    return error ? null : type
  }

  // WebGL2 queries the default framebuffer's buffers as BACK, DEPTH, and STENCIL. Here they're the attachments of the framebuffer object that stands in for it, which has a depth or stencil buffer only when the context does.
  _getDefaultFramebufferAttachmentParameter (target, attachment, pname) {
    if (target !== this.FRAMEBUFFER && target !== this.DRAW_FRAMEBUFFER && target !== this.READ_FRAMEBUFFER) {
      this.setError(this.INVALID_ENUM)
      return null
    }
    let drawingBufferAttachment
    switch (attachment) {
      case this.BACK:
        drawingBufferAttachment = this.COLOR_ATTACHMENT0
        break
      case this.DEPTH:
        drawingBufferAttachment = this.DEPTH_ATTACHMENT
        break
      case this.STENCIL:
        drawingBufferAttachment = this.STENCIL_ATTACHMENT
        break
      default:
        this.setError(this.INVALID_ENUM)
        return null
    }

    if (this._getAttachmentType(target, drawingBufferAttachment) === this.NONE) {
      if (pname === this.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE) {
        return this.NONE
      } else if (pname !== this.FRAMEBUFFER_ATTACHMENT_OBJECT_NAME) {
        this.setError(this.INVALID_OPERATION)
      }
      return null
    }

    switch (pname) {
      case this.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE:
        return this.FRAMEBUFFER_DEFAULT
      case this.FRAMEBUFFER_ATTACHMENT_RED_SIZE:
      case this.FRAMEBUFFER_ATTACHMENT_GREEN_SIZE:
      case this.FRAMEBUFFER_ATTACHMENT_BLUE_SIZE:
      case this.FRAMEBUFFER_ATTACHMENT_ALPHA_SIZE:
      case this.FRAMEBUFFER_ATTACHMENT_DEPTH_SIZE:
      case this.FRAMEBUFFER_ATTACHMENT_STENCIL_SIZE:
      case this.FRAMEBUFFER_ATTACHMENT_COMPONENT_TYPE:
      case this.FRAMEBUFFER_ATTACHMENT_COLOR_ENCODING:
        return super.getFramebufferAttachmentParameter(target, drawingBufferAttachment, pname)
    }
    this.setError(this.INVALID_ENUM)
    return null
  }

  getProgramParameter (program, pname) {
    pname |= 0
    if (!checkNonNullObject(program)) {
      throw new TypeError('getProgramParameter(WebGLProgram, GLenum)')
    } else if (this._checkWrapper(program, WebGLProgram)) {
      switch (pname) {
        case this.DELETE_STATUS:
          return program._pendingDelete

        case this.LINK_STATUS:
          this._readLink(program)
          return program._linkStatus

        case this.VALIDATE_STATUS:
          return !!super.getProgramParameter(program._, pname)

        case this.ATTACHED_SHADERS:
        case this.ACTIVE_ATTRIBUTES:
        case this.ACTIVE_UNIFORMS:
        case this.ACTIVE_UNIFORM_BLOCKS:
        case this.TRANSFORM_FEEDBACK_BUFFER_MODE:
        case this.TRANSFORM_FEEDBACK_VARYINGS:
          return super.getProgramParameter(program._, pname)

        case COMPLETION_STATUS_KHR:
          if (this._extensions.khr_parallel_shader_compile) {
            return !!super.getProgramParameter(program._, pname)
          }
      }
      this.setError(this.INVALID_ENUM)
    }
    return null
  }

  getProgramInfoLog (program) {
    if (!checkNonNullObject(program)) {
      throw new TypeError('getProgramInfoLog(WebGLProgram)')
    } else if (this._checkWrapper(program, WebGLProgram)) {
      this._readLink(program)
      return program._linkInfoLog
    }
    return null
  }

  getRenderbufferParameter (target, pname) {
    target |= 0
    pname |= 0
    if (target !== this.RENDERBUFFER) {
      this.setError(this.INVALID_ENUM)
      return null
    }
    const renderbuffer = this._activeRenderbuffer
    if (!renderbuffer) {
      this.setError(this.INVALID_OPERATION)
      return null
    }
    switch (pname) {
      case this.RENDERBUFFER_INTERNAL_FORMAT:
        return renderbuffer._format
      case this.RENDERBUFFER_WIDTH:
        return renderbuffer._width
      case this.RENDERBUFFER_HEIGHT:
        return renderbuffer._height
      case this.RENDERBUFFER_SAMPLES:
      case this.RENDERBUFFER_SIZE:
      case this.RENDERBUFFER_RED_SIZE:
      case this.RENDERBUFFER_GREEN_SIZE:
      case this.RENDERBUFFER_BLUE_SIZE:
      case this.RENDERBUFFER_ALPHA_SIZE:
      case this.RENDERBUFFER_DEPTH_SIZE:
      case this.RENDERBUFFER_STENCIL_SIZE:
        return super.getRenderbufferParameter(target, pname)
    }
    this.setError(this.INVALID_ENUM)
    return null
  }

  getShaderParameter (shader, pname) {
    pname |= 0
    if (!checkNonNullObject(shader)) {
      throw new TypeError('getShaderParameter(WebGLShader, GLenum)')
    } else if (this._checkWrapper(shader, WebGLShader)) {
      switch (pname) {
        case this.DELETE_STATUS:
          return shader._pendingDelete
        case this.COMPILE_STATUS:
          return !!super.getShaderParameter(shader._ | 0, pname)
        case this.SHADER_TYPE:
          return shader._type
        case COMPLETION_STATUS_KHR:
          if (this._extensions.khr_parallel_shader_compile) {
            return !!super.getShaderParameter(shader._ | 0, pname)
          }
      }
      this.setError(this.INVALID_ENUM)
    }
    return null
  }

  getShaderInfoLog (shader) {
    if (!checkNonNullObject(shader)) {
      throw new TypeError('getShaderInfoLog(WebGLShader)')
    } else if (this._checkWrapper(shader, WebGLShader)) {
      return super.getShaderInfoLog(shader._ | 0)
    }
    return null
  }

  getShaderSource (shader) {
    if (!checkNonNullObject(shader)) {
      throw new TypeError('Input to getShaderSource must be an object')
    } else if (this._checkWrapper(shader, WebGLShader)) {
      return shader._source
    }
    return null
  }

  getTexParameter (target, pname) {
    target |= 0
    pname |= 0

    if (!this._checkTextureTarget(target)) {
      return null
    }

    const unit = this._getActiveTextureUnit()
    if ((target === this.TEXTURE_2D && !unit._bind2D) ||
      (target === this.TEXTURE_CUBE_MAP && !unit._bindCube)) {
      this.setError(this.INVALID_OPERATION)
      return null
    }

    switch (pname) {
      case this.TEXTURE_MAG_FILTER:
      case this.TEXTURE_MIN_FILTER:
      case this.TEXTURE_WRAP_S:
      case this.TEXTURE_WRAP_T:
        return super.getTexParameter(target, pname)
    }

    if (this._extensions.ext_texture_filter_anisotropic && pname === this._extensions.ext_texture_filter_anisotropic.TEXTURE_MAX_ANISOTROPY_EXT) {
      return super.getTexParameter(target, pname)
    }

    if (this._extensions.webgl_stencil_texturing && pname === this._extensions.webgl_stencil_texturing.DEPTH_STENCIL_TEXTURE_MODE_WEBGL) {
      return super.getTexParameter(target, pname)
    }

    if (this._isWebGL2()) {
      switch (pname) {
        case this.TEXTURE_BASE_LEVEL:
        case this.TEXTURE_COMPARE_FUNC:
        case this.TEXTURE_COMPARE_MODE:
        case this.TEXTURE_IMMUTABLE_LEVELS:
        case this.TEXTURE_MAX_LEVEL:
        case this.TEXTURE_MAX_LOD:
        case this.TEXTURE_MIN_LOD:
        case this.TEXTURE_WRAP_R:
          return super.getTexParameter(target, pname)
        case this.TEXTURE_IMMUTABLE_FORMAT:
          return !!super.getTexParameter(target, pname)
      }
    }

    this.setError(this.INVALID_ENUM)
    return null
  }

  getTransformFeedbackVarying (program, index) {
    if (!checkNonNullObject(program)) {
      throw new TypeError('getTransformFeedbackVarying(WebGLProgram, GLuint)')
    } else if (this._checkWrapper(program, WebGLProgram)) {
      const info = super.getTransformFeedbackVarying(program._ | 0, index | 0)
      if (info) {
        return new WebGLActiveInfo(info, this)
      }
    }
    return null
  }

  getUniform (program, location) {
    if (!checkNonNullObject(program) ||
      !checkNonNullObject(location)) {
      throw new TypeError('getUniform(WebGLProgram, WebGLUniformLocation)')
    } else if (this._checkWrapper(program, WebGLProgram)) {
      if (!checkUniform(program, location)) {
        this.setError(this.INVALID_OPERATION)
        return null
      }
      const type = location._activeInfo.type
      const data = super.getUniform(program._ | 0, location._ | 0, type)
      if (!data) {
        return null
      }
      switch (type) {
        case this.FLOAT:
        case this.INT:
        case this.UNSIGNED_INT:
          return data[0]
        case this.FLOAT_VEC2:
          return new Float32Array(data.slice(0, 2))
        case this.FLOAT_VEC3:
          return new Float32Array(data.slice(0, 3))
        case this.FLOAT_VEC4:
          return new Float32Array(data.slice(0, 4))
        case this.INT_VEC2:
          return new Int32Array(data.slice(0, 2))
        case this.INT_VEC3:
          return new Int32Array(data.slice(0, 3))
        case this.INT_VEC4:
          return new Int32Array(data.slice(0, 4))
        case this.UNSIGNED_INT_VEC2:
          return new Uint32Array(data.slice(0, 2))
        case this.UNSIGNED_INT_VEC3:
          return new Uint32Array(data.slice(0, 3))
        case this.UNSIGNED_INT_VEC4:
          return new Uint32Array(data.slice(0, 4))
        case this.BOOL:
          return !!data[0]
        case this.BOOL_VEC2:
          return [!!data[0], !!data[1]]
        case this.BOOL_VEC3:
          return [!!data[0], !!data[1], !!data[2]]
        case this.BOOL_VEC4:
          return [!!data[0], !!data[1], !!data[2], !!data[3]]
        case this.FLOAT_MAT2:
          return new Float32Array(data.slice(0, 4))
        case this.FLOAT_MAT3:
          return new Float32Array(data.slice(0, 9))
        case this.FLOAT_MAT4:
          return new Float32Array(data.slice(0, 16))
        case this.FLOAT_MAT2x3:
        case this.FLOAT_MAT3x2:
          return new Float32Array(data.slice(0, 6))
        case this.FLOAT_MAT2x4:
        case this.FLOAT_MAT4x2:
          return new Float32Array(data.slice(0, 8))
        case this.FLOAT_MAT3x4:
        case this.FLOAT_MAT4x3:
          return new Float32Array(data.slice(0, 12))
        case this.SAMPLER_2D:
        case this.SAMPLER_CUBE:
        case this.SAMPLER_3D:
        case this.SAMPLER_2D_SHADOW:
        case this.SAMPLER_2D_ARRAY:
        case this.SAMPLER_2D_ARRAY_SHADOW:
        case this.SAMPLER_CUBE_SHADOW:
        case this.INT_SAMPLER_2D:
        case this.INT_SAMPLER_3D:
        case this.INT_SAMPLER_CUBE:
        case this.INT_SAMPLER_2D_ARRAY:
        case this.UNSIGNED_INT_SAMPLER_2D:
        case this.UNSIGNED_INT_SAMPLER_3D:
        case this.UNSIGNED_INT_SAMPLER_CUBE:
        case this.UNSIGNED_INT_SAMPLER_2D_ARRAY:
          return data[0]
        default:
          return null
      }
    }
    return null
  }

  getUniformLocation (program, name) {
    if (!checkNonNullObject(program)) {
      throw new TypeError('getUniformLocation(WebGLProgram, String)')
    }

    name += ''
    if (!isValidString(name) || name.length > this._maxLocationLength()) {
      this.setError(this.INVALID_VALUE)
      return null
    }

    if (this._checkWrapper(program, WebGLProgram)) {
      this._readLink(program)
      const loc = super.getUniformLocation(program._ | 0, name)
      if (loc >= 0) {
        // GL takes an array's name without [0] as its first element, which the program's active uniforms name with [0].
        const isArrayName = !/\]$/.test(name) && program._uniforms.some(uniform => uniform.name === name + '[0]')
        let searchName = name
        if (isArrayName) {
          searchName = name + '[0]'
        } else if (/\[\d+\]$/.test(name)) {
          searchName = name.replace(/\[\d+\]$/, '[0]')
        }

        let info = null
        for (let i = 0; i < program._uniforms.length; ++i) {
          const infoItem = program._uniforms[i]
          if (infoItem.name === searchName) {
            info = {
              size: infoItem.size,
              type: infoItem.type,
              name: infoItem.name
            }
          }
        }
        if (!info) {
          return null
        }

        const result = new WebGLUniformLocation(
          loc,
          program,
          info)

        // handle array case
        if (isArrayName || /\[0\]$/.test(name)) {
          const baseName = name.replace(/\[0\]$/, '')
          const arrayLocs = []

          // if (offset < 0 || offset >= info.size) {
          //   return null
          // }

          this._saveError()
          for (let i = 0; this.getError() === this.NO_ERROR; ++i) {
            const xloc = super.getUniformLocation(
              program._ | 0,
              baseName + '[' + i + ']')
            if (this.getError() !== this.NO_ERROR || xloc < 0) {
              break
            }
            arrayLocs.push(xloc)
          }
          this._restoreError(this.NO_ERROR)

          result._array = arrayLocs
        } else if (/\[(\d+)\]$/.test(name)) {
          const offset = +(/\[(\d+)\]$/.exec(name))[1]
          if (offset < 0 || offset >= info.size) {
            return null
          }
        }
        return result
      }
    }
    return null
  }

  getUniformBlockIndex (program, uniformBlockName) {
    if (!checkNonNullObject(program)) {
      throw new TypeError('getUniformBlockIndex(WebGLProgram, String)')
    }
    if (this._checkWrapper(program, WebGLProgram)) {
      uniformBlockName += ''
      return super.getUniformBlockIndex(program._ | 0, uniformBlockName)
    }
    return this.INVALID_INDEX || 0xffffffff
  }

  getUniformIndices (program, uniformNames) {
    if (!checkNonNullObject(program) ||
      typeof uniformNames !== 'object' || uniformNames === null || typeof uniformNames[Symbol.iterator] !== 'function') {
      throw new TypeError('getUniformIndices(WebGLProgram, sequence<DOMString>)')
    }
    const names = Array.from(uniformNames, String)
    if (this._checkWrapper(program, WebGLProgram)) {
      this._saveError()
      const indices = super.getUniformIndices(program._ | 0, names)
      const error = this.getError()
      this._restoreError(error)
      if (error === this.NO_ERROR) {
        return indices
      }
    }
    return null
  }

  getVertexAttrib (index, pname) {
    index |= 0
    pname |= 0
    if (index < 0 || index >= this._vertexObjectState._attribs.length) {
      this.setError(this.INVALID_VALUE)
      return null
    }
    const attrib = this._vertexObjectState._attribs[index]
    const vertexAttribValue = this._vertexGlobalState._attribs[index]._data

    switch (pname) {
      case this.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING:
        return attrib._pointerBuffer
      case this.VERTEX_ATTRIB_ARRAY_ENABLED:
        return attrib._isPointer
      case this.VERTEX_ATTRIB_ARRAY_SIZE:
        return attrib._inputSize
      case this.VERTEX_ATTRIB_ARRAY_STRIDE:
        return attrib._inputStride
      case this.VERTEX_ATTRIB_ARRAY_TYPE:
        return attrib._pointerType
      case this.VERTEX_ATTRIB_ARRAY_NORMALIZED:
        return attrib._pointerNormal
      case this.CURRENT_VERTEX_ATTRIB:
        return vertexAttribValue.slice()
      default:
        return super.getVertexAttrib(index, pname)
    }
  }

  getVertexAttribOffset (index, pname) {
    index |= 0
    pname |= 0
    if (index < 0 || index >= this._vertexObjectState._attribs.length) {
      this.setError(this.INVALID_VALUE)
      return null
    }
    if (pname === this.VERTEX_ATTRIB_ARRAY_POINTER) {
      return this._vertexObjectState._attribs[index]._pointerOffset
    } else {
      this.setError(this.INVALID_ENUM)
      return null
    }
  }

  hint (target, mode) {
    target |= 0
    mode |= 0

    // WebGL2 has FRAGMENT_SHADER_DERIVATIVE_HINT, which WebGL1 has with OES_standard_derivatives.
    if (!(
      target === this.GENERATE_MIPMAP_HINT ||
      target === this.FRAGMENT_SHADER_DERIVATIVE_HINT ||
      (
        this._extensions.oes_standard_derivatives && target === this._extensions.oes_standard_derivatives.FRAGMENT_SHADER_DERIVATIVE_HINT_OES
      )
    )) {
      this.setError(this.INVALID_ENUM)
      return
    }

    if (mode !== this.FASTEST &&
      mode !== this.NICEST &&
      mode !== this.DONT_CARE) {
      this.setError(this.INVALID_ENUM)
      return
    }

    return super.hint(target, mode)
  }

  // Returns the attachments for invalidateFramebuffer and invalidateSubFramebuffer to pass to GL, or null after setting an error, and throws a TypeError with signature for a value that isn't a sequence.
  // The default framebuffer is a framebuffer object here, so the names WebGL gives its buffers, COLOR, DEPTH, and STENCIL, become that object's attachments, and the object's own attachment names, which the default framebuffer doesn't take, set INVALID_ENUM.
  _invalidatedAttachments (target, attachments, signature) {
    if (typeof attachments !== 'object' || attachments === null || typeof attachments[Symbol.iterator] !== 'function') {
      throw new TypeError(signature)
    }
    attachments = Array.from(attachments, attachment => attachment | 0)
    let framebuffer
    if (target === this.FRAMEBUFFER || target === this.DRAW_FRAMEBUFFER) {
      framebuffer = this._activeFramebuffers.draw
    } else if (target === this.READ_FRAMEBUFFER) {
      framebuffer = this._activeFramebuffers.read
    } else {
      // GL sets INVALID_ENUM for the target.
      return attachments
    }
    if (framebuffer) {
      return attachments
    }
    const defaultAttachments = {
      [this.COLOR]: this.COLOR_ATTACHMENT0,
      [this.DEPTH]: this.DEPTH_ATTACHMENT,
      [this.STENCIL]: this.STENCIL_ATTACHMENT
    }
    if (!attachments.every(attachment => attachment in defaultAttachments)) {
      this.setError(this.INVALID_ENUM)
      return null
    }
    return attachments.map(attachment => defaultAttachments[attachment])
  }

  invalidateFramebuffer (target, attachments) {
    target |= 0
    attachments = this._invalidatedAttachments(target, attachments, 'invalidateFramebuffer(GLenum, sequence<GLenum>)')
    if (attachments) {
      super.invalidateFramebuffer(target, attachments)
    }
  }

  invalidateSubFramebuffer (target, attachments, x, y, width, height) {
    target |= 0
    attachments = this._invalidatedAttachments(target, attachments, 'invalidateSubFramebuffer(GLenum, sequence<GLenum>, GLint, GLint, GLsizei, GLsizei)')
    if (attachments) {
      super.invalidateSubFramebuffer(target, attachments, x | 0, y | 0, width | 0, height | 0)
    }
  }

  isBuffer (object) {
    // A deleted buffer's name may already belong to a new buffer.
    if (!this._isObject(object, 'isBuffer', WebGLBuffer) || object._pendingDelete) return false
    return super.isBuffer(object._ | 0)
  }

  isFramebuffer (object) {
    if (!this._isObject(object, 'isFramebuffer', WebGLFramebuffer)) return false
    return super.isFramebuffer(object._ | 0)
  }

  isProgram (object) {
    if (!this._isObject(object, 'isProgram', WebGLProgram)) return false
    return super.isProgram(object._ | 0)
  }

  isQuery (object) {
    if (!this._isObject(object, 'isQuery', WebGLQuery)) return false
    return super.isQuery(object._)
  }

  isRenderbuffer (object) {
    if (!this._isObject(object, 'isRenderbuffer', WebGLRenderbuffer)) return false
    return super.isRenderbuffer(object._ | 0)
  }

  isSampler (object) {
    if (!this._isObject(object, 'isSampler', WebGLSampler)) return false
    return super.isSampler(object._)
  }

  isShader (object) {
    if (!this._isObject(object, 'isShader', WebGLShader)) return false
    return super.isShader(object._ | 0)
  }

  isSync (object) {
    if (!this._isObject(object, 'isSync', WebGLSync)) return false
    return super.isSync(object._)
  }

  isTexture (object) {
    if (!this._isObject(object, 'isTexture', WebGLTexture)) return false
    return super.isTexture(object._ | 0)
  }

  isTransformFeedback (object) {
    if (!this._isObject(object, 'isTransformFeedback', WebGLTransformFeedback)) return false
    return super.isTransformFeedback(object._)
  }

  isVertexArray (object) {
    if (!this._isObject(object, 'isVertexArray', WebGLVertexArrayObject)) return false
    return super.isVertexArray(object._ | 0)
  }

  isEnabled (cap) {
    cap |= 0
    if (cap === PRIMITIVE_RESTART_FIXED_INDEX) {
      this.setError(this.INVALID_ENUM)
      return false
    }
    return super.isEnabled(cap)
  }

  lineWidth (width) {
    if (isNaN(width)) {
      this.setError(this.INVALID_VALUE)
      return
    }
    return super.lineWidth(+width)
  }

  linkProgram (program) {
    if (!checkNonNullObject(program)) {
      throw new TypeError('linkProgram(WebGLProgram)')
    }
    if (this._checkWrapper(program, WebGLProgram)) {
      program._linkCount += 1
      this._saveError()
      super.linkProgram(program._ | 0)
      const error = this.getError()
      if (error === this.NO_ERROR) {
        program._linkUnread = true
      }
      this._restoreError(error)
    }
  }

  pixelStorei (pname, param) {
    pname |= 0
    param |= 0
    if (pname === this.UNPACK_ALIGNMENT) {
      if (param === 1 ||
        param === 2 ||
        param === 4 ||
        param === 8) {
        this._unpackAlignment = param
      } else {
        this.setError(this.INVALID_VALUE)
        return
      }
    } else if (pname === this.PACK_ALIGNMENT) {
      if (param === 1 ||
        param === 2 ||
        param === 4 ||
        param === 8) {
        this._packAlignment = param
      } else {
        this.setError(this.INVALID_VALUE)
        return
      }
    } else if (pname === this.UNPACK_COLORSPACE_CONVERSION_WEBGL) {
      if (!(param === this.NONE || param === this.BROWSER_DEFAULT_WEBGL)) {
        this.setError(this.INVALID_VALUE)
        return
      }
    }
    return super.pixelStorei(pname, param)
  }

  polygonOffset (factor, units) {
    return super.polygonOffset(+factor, +units)
  }

  readBuffer (src) {
    src |= 0
    // The default framebuffer takes BACK rather than a color attachment, and a framebuffer object never takes BACK.
    if (this._activeFramebuffers.read
      ? src === this.BACK
      : src >= this.COLOR_ATTACHMENT0 && src <= this.COLOR_ATTACHMENT15) {
      this.setError(this.INVALID_OPERATION)
      return
    }
    super.readBuffer(src)
  }

  readPixels (x, y, width, height, format, type, pixels, dstOffset) {
    pixels = this._pixelArgument(pixels, dstOffset === undefined, false, 'readPixels(GLint, GLint, GLsizei, GLsizei, GLenum, GLenum, ArrayBufferView)')
    x |= 0
    y |= 0
    width |= 0
    height |= 0

    if (this._getActiveBuffer(this.PIXEL_PACK_BUFFER)) {
      if (typeof pixels !== 'number') {
        this.setError(this.INVALID_OPERATION)
        return
      }
      pixels = Math.trunc(pixels) || 0
      if (pixels < 0) {
        this.setError(this.INVALID_VALUE)
        return
      }
      return super.readPixels(x, y, width, height, format, type, pixels)
    }

    // WebGL2 takes an offset only into a pixel pack buffer.
    if (typeof pixels === 'number' && this._isWebGL2()) {
      this.setError(this.INVALID_OPERATION)
      return
    }

    if (pixels === null || pixels === undefined) {
      this.setError(this.INVALID_VALUE)
      return
    }

    if (!this._checkPixelArray(type | 0, pixels, this._isWebGL2() ? WEBGL2_READ_ARRAYS : WEBGL1_READ_ARRAYS)) {
      return
    }

    if (dstOffset !== undefined && this._isWebGL2()) {
      // An offset past the end of the array sets INVALID_VALUE here, where texture uploads set INVALID_OPERATION.
      pixels = this._skipElements(pixels, dstOffset, this.INVALID_VALUE)
      if (!pixels) {
        return
      }
    }

    return super.readPixels(x, y, width, height, format, type, pixels)
  }

  renderbufferStorage (target, internalFormat, width, height) {
    this._renderbufferStorage(target, 0, internalFormat, width, height, false)
  }

  renderbufferStorageMultisample (target, samples, internalFormat, width, height) {
    this._renderbufferStorage(target, samples, internalFormat, width, height, true)
  }

  // Sets the bound renderbuffer's storage, as renderbufferStorage does, or renderbufferStorageMultisample when multisample is true, and records its size and format for getRenderbufferParameter.
  _renderbufferStorage (target, samples, internalFormat, width, height, multisample) {
    target |= 0
    samples |= 0
    internalFormat |= 0
    width |= 0
    height |= 0

    if (target !== this.RENDERBUFFER) {
      this.setError(this.INVALID_ENUM)
      return
    }

    const renderbuffer = this._activeRenderbuffer
    if (!renderbuffer) {
      this.setError(this.INVALID_OPERATION)
      return
    }

    // As in Chrome, a negative size or sample count is reported before the format.
    if (internalFormat === DEPTH_COMPONENT32_OES || (!this._isWebGL2() && WEBGL1_UNAVAILABLE_RENDERBUFFER_FORMATS.has(internalFormat))) {
      this.setError(width < 0 || height < 0 || samples < 0 ? this.INVALID_VALUE : this.INVALID_ENUM)
      return
    }

    // WebGL1's DEPTH_STENCIL, which is DEPTH24_STENCIL8 here, has no multisampled form.
    if (multisample && internalFormat === this.DEPTH_STENCIL && samples > 0) {
      this.setError(this.INVALID_OPERATION)
      return
    }

    this._saveError()
    if (multisample) {
      super.renderbufferStorageMultisample(target, samples, internalFormat === this.DEPTH_STENCIL ? this.DEPTH24_STENCIL8 : internalFormat, width, height)
    } else {
      super.renderbufferStorage(target, internalFormat, width, height)
    }
    const error = this.getError()
    this._restoreError(error)
    if (error !== this.NO_ERROR) {
      return
    }

    renderbuffer._width = width
    renderbuffer._height = height
    renderbuffer._format = internalFormat
  }

  resize (width, height) {
    // The canvas keeps the size asked for, as when its width and height are set.
    this._canvas._resize(width, height)
    const [maxWidth, maxHeight] = this._maxDrawingBufferSize()
    width = Math.min(this._canvas._width, maxWidth)
    height = Math.min(this._canvas._height, maxHeight)
    if (width !== this.drawingBufferWidth ||
      height !== this.drawingBufferHeight) {
      this._resizeDrawingBuffer(width, height)
      this.drawingBufferWidth = width
      this.drawingBufferHeight = height
    }
  }

  sampleCoverage (value, invert) {
    return super.sampleCoverage(+value, !!invert)
  }

  scissor (x, y, width, height) {
    return super.scissor(x | 0, y | 0, width | 0, height | 0)
  }

  shaderSource (shader, source) {
    if (!checkNonNullObject(shader)) {
      throw new TypeError('shaderSource(WebGLShader, String)')
    }
    if (!source && typeof source !== 'string') {
      this.setError(this.INVALID_VALUE)
      return
    }
    source += ''
    // WebGL leaves characters outside GLSL's character set to compileShader, which fails, as ANGLE checks them.
    if (this._checkWrapper(shader, WebGLShader)) {
      super.shaderSource(shader._ | 0, this._wrapShader(shader._type, source)) // eslint-disable-line
      shader._source = source
    }
  }

  stencilFunc (func, ref, mask) {
    this._checkStencil = true
    return super.stencilFunc(func | 0, ref | 0, mask | 0)
  }

  stencilFuncSeparate (face, func, ref, mask) {
    this._checkStencil = true
    return super.stencilFuncSeparate(face | 0, func | 0, ref | 0, mask | 0)
  }

  stencilMask (mask) {
    this._checkStencil = true
    return super.stencilMask(mask | 0)
  }

  stencilMaskSeparate (face, mask) {
    this._checkStencil = true
    return super.stencilMaskSeparate(face | 0, mask | 0)
  }

  stencilOp (fail, zfail, zpass) {
    this._checkStencil = true
    return super.stencilOp(fail | 0, zfail | 0, zpass | 0)
  }

  stencilOpSeparate (face, fail, zfail, zpass) {
    this._checkStencil = true
    return super.stencilOpSeparate(face | 0, fail | 0, zfail | 0, zpass | 0)
  }

  // WebGL1 only takes float textures once OES_texture_float is enabled, half-float textures once OES_texture_half_float is, and depth textures once WEBGL_depth_texture is. ANGLE takes them whenever its own extensions of the same names are on, which WEBGL_color_buffer_float and EXT_color_buffer_half_float also turn on, and its depth texture extensions are on in every context.
  _checkTextureType (type) {
    type |= 0
    if (!this._isWebGL2() &&
      ((type === this.FLOAT && !this._extensions.oes_texture_float) ||
        (type === HALF_FLOAT_OES && !this._extensions.oes_texture_half_float) ||
        ((type === this.UNSIGNED_SHORT || type === this.UNSIGNED_INT || type === UNSIGNED_INT_24_8_WEBGL) && !this._extensions.webgl_depth_texture))) {
      this.setError(this.INVALID_ENUM)
      return false
    }
    return true
  }

  _isDepthFormat (format) {
    return format === this.DEPTH_COMPONENT || format === this.DEPTH_STENCIL
  }

  // WebGL1 takes depth textures only once WEBGL_depth_texture is enabled, and then only as level 0 of a TEXTURE_2D without data, which texSubImage2D can't change. ANGLE allows more, so these limits are checked here.
  // Returns false after setting an error if a texImage2D or texSubImage2D upload breaks them.
  _checkDepthTexture (target, level, internalFormat, format, pixels, isSubImage) {
    if (this._isWebGL2() || !(this._isDepthFormat(internalFormat) || this._isDepthFormat(format))) {
      return true
    }
    if (!this._extensions.webgl_depth_texture) {
      this.setError(this.INVALID_ENUM)
      return false
    }
    if (isSubImage || target !== this.TEXTURE_2D || level !== 0 || (pixels !== null && pixels !== undefined)) {
      this.setError(this.INVALID_OPERATION)
      return false
    }
    return true
  }

  // Uploads a WebGL canvas's drawing buffer into a level of the bound texture by copying it on the GPU, as Chrome does, rather than reading it back. That takes a canvas whose context is on this context's backend, which shares its textures, and whose drawingBufferColorSpace is unpackColorSpace, and texImage2D or texSubImage2D, into a format and type that images can be uploaded as, but WebGL1's HALF_FLOAT_OES, as in Chrome.
  // On a backend that renders on the CPU, copying is slower than reading the drawing buffer back, so it's only copied there when _gpuCanvasCopies is set, as tests set it.
  // source is canvasContext's for the image. size and offset are as _uploadImage and texSubImage2D take them. texImage2D allocates the level first, and texSubImage2D checks an empty upload of the format and type, so that the copy sets the errors they would. It returns whether it copied the drawing buffer. Otherwise the upload reads it back, as for other images, and sets its own errors, since any that the copy set are dropped.
  _copyCanvas (source, target, level, internalFormat, format, type, size = null, offset = null) {
    format |= 0
    type |= 0
    // WebGL1 has none of WebGL2's types that images can be uploaded as, such as HALF_FLOAT, so reading back sets the error for them. Contexts that don't share textures, such as ones on two backends, can't copy, so the level isn't allocated for nothing.
    const pixelArrays = this._isWebGL2() ? WEBGL2_PIXEL_ARRAYS : WEBGL1_PIXEL_ARRAYS
    if (!source || source._destroyed || !this._gpuCanvasCopies || type === HALF_FLOAT_OES || !pixelArrays.has(type) || !convertsImagesTo(format, type) ||
      source._colorSpaces().drawingBuffer !== this._colorSpaces().unpack || !super._sharesTexturesWith(source) || source._checkReset()) {
      return false
    }

    // The rectangle of the drawing buffer's color texture to copy, whose first row is the drawing buffer's bottom row. The upload wants its top row first, unless it flips it.
    const flipY = !!super.getParameter(this.UNPACK_FLIP_Y_WEBGL)
    const sourceWidth = source.drawingBufferWidth
    const sourceHeight = source.drawingBufferHeight
    const { width, height } = size || { width: sourceWidth, height: sourceHeight }
    let x = 0
    let y = 0
    if (this._isWebGL2()) {
      const skipPixels = super.getParameter(this.UNPACK_SKIP_PIXELS)
      const skipRows = super.getParameter(this.UNPACK_SKIP_ROWS)
      if (width < 0 || height < 0 || skipPixels + width > sourceWidth || skipRows + height > sourceHeight) {
        return false
      }
      x = skipPixels
      y = flipY ? skipRows : sourceHeight - skipRows - height
    }

    // A drawing buffer without alpha is opaque, so there's nothing to multiply or divide.
    const { alpha, premultipliedAlpha } = source._contextAttributes
    const premultiply = !!super.getParameter(this.UNPACK_PREMULTIPLY_ALPHA_WEBGL)

    let copied = false
    this._saveError()
    try {
      if (offset) {
        // The unpack parameters don't change the check, but flipping or premultiplying an empty upload leaves it no pixels at all, which GL takes as an error, and skips make it need some, so they're 0 for it.
        const [arrayType] = pixelArrays.get(type)
        const pnames = [this.UNPACK_FLIP_Y_WEBGL, this.UNPACK_PREMULTIPLY_ALPHA_WEBGL]
        if (this._isWebGL2()) {
          pnames.push(this.UNPACK_SKIP_PIXELS, this.UNPACK_SKIP_ROWS)
        }
        const saved = pnames.map(pname => super.getParameter(pname))
        pnames.forEach(pname => super.pixelStorei(pname, 0))
        try {
          this.texSubImage2D(target, level, offset.x, offset.y, 0, 0, format, type, new globalThis[arrayType](0))
        } finally {
          pnames.forEach((pname, i) => super.pixelStorei(pname, saved[i] | 0))
        }
      } else {
        this.texImage2D(target, level, internalFormat, width, height, 0, format, type, null)
      }
      const texture = this.getError() === this.NO_ERROR && this._getTexImage(target | 0)
      if (texture) {
        copied = super._copyDrawingBuffer(source, source._drawingBuffer._color, target | 0, texture._ | 0, level | 0,
          offset ? offset.x | 0 : 0, offset ? offset.y | 0 : 0, x, y, width, height,
          !flipY, alpha && !premultipliedAlpha && premultiply, alpha && premultipliedAlpha && !premultiply) &&
          this.getError() === this.NO_ERROR
      }
    } finally {
      this._restoreError(this.NO_ERROR)
    }
    return copied
  }

  // Uploads an image's pixels with upload(data), converted to the format and type as browsers do.
  // In WebGL2, size is the width and height of the rectangle to take from the image from UNPACK_SKIP_PIXELS and UNPACK_SKIP_ROWS, and for 3D uploads the depth of slices to take UNPACK_IMAGE_HEIGHT rows apart, or height rows when it's 0, from UNPACK_SKIP_IMAGES slices in. It sets INVALID_OPERATION if they don't fit in the image. Without a size, it's the whole image, as Chrome and Firefox take it, so any skip sets the error.
  // The converted pixels are the whole image, tightly packed, and already flipped and premultiplied as UNPACK_FLIP_Y_WEBGL and UNPACK_PREMULTIPLY_ALPHA_WEBGL say. So those are reset during the upload, as is UNPACK_ALIGNMENT, and UNPACK_ROW_LENGTH is the image's width, so GL takes the rectangle from it with the skips, counting rows from the bottom of a flipped image.
  _uploadImage (image, format, type, upload, size = { width: image.width, height: image.height }) {
    // Pixels in typed arrays other than Uint8Array and Uint8ClampedArray are taken to be in the upload's type already, so they're uploaded as they are, except float ImageData, whose pixelFormat says they're floats from 0 to 1.
    const { data } = image
    const floatImageData = FLOAT_PIXEL_FORMATS.includes(image.pixelFormat) && isFloatPixels(data)
    if (!floatImageData && !Array.isArray(data) && !isInstanceOfType(data, 'Uint8Array') && !isInstanceOfType(data, 'Uint8ClampedArray')) {
      return upload(data)
    }

    if (this._isWebGL2()) {
      let rows = super.getParameter(this.UNPACK_SKIP_ROWS) + size.height
      if (size.depth !== undefined) {
        const sliceRows = super.getParameter(this.UNPACK_IMAGE_HEIGHT) || size.height
        rows += (super.getParameter(this.UNPACK_SKIP_IMAGES) + size.depth - 1) * sliceRows
      }
      if (super.getParameter(this.UNPACK_SKIP_PIXELS) + size.width > image.width || rows > image.height) {
        this.setError(this.INVALID_OPERATION)
        return
      }
    }

    // As in Chrome and Firefox, ImageData and canvases are converted from their color space to unpackColorSpace whatever UNPACK_COLORSPACE_CONVERSION_WEBGL is, though the WebGL spec says NONE stops the conversion. Browsers only decode images without their color profiles with NONE, so then an image's pixels are uploaded as they are, and so are pixels that don't say which color space they're in, as a PNG decoded by pngjs gives them.
    const uploadColorSpace = this._colorSpaces().unpack
    const decoded = image.kind === 'image' || (image.kind === 'pixels' && image.colorSpace == null)
    const colorSpace = decoded && super.getParameter(this.UNPACK_COLORSPACE_CONVERSION_WEBGL) === this.NONE ? uploadColorSpace : sourceColorSpace(image)
    const converted = convertImagePixels(data, image.width, image.height, format | 0, type | 0, {
      premultiplyAlpha: super.getParameter(this.UNPACK_PREMULTIPLY_ALPHA_WEBGL),
      flipY: super.getParameter(this.UNPACK_FLIP_Y_WEBGL),
      bottomUp: image.bottomUp,
      premultiplied: image.premultiplied,
      colorSpace,
      uploadColorSpace,
      // Chrome converts canvases with 8 bits per channel, so FLOAT and HALF_FLOAT keep colors outside 0 to 1 only from ImageData and images.
      clamp: image.kind === 'canvas'
    })
    if (!converted) {
      this.setError(this.INVALID_ENUM)
      return
    }

    const values = new Map([
      [this.UNPACK_FLIP_Y_WEBGL, 0],
      [this.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0],
      [this.UNPACK_ALIGNMENT, 1]
    ])
    if (this._isWebGL2()) {
      values.set(this.UNPACK_ROW_LENGTH, image.width)
    }
    const pnames = [...values.keys()]
    const saved = pnames.map(pname => super.getParameter(pname))
    for (const [pname, value] of values) {
      super.pixelStorei(pname, value)
    }
    try {
      return upload(converted)
    } finally {
      pnames.forEach((pname, i) => super.pixelStorei(pname, saved[i] | 0))
    }
  }

  texImage2D (
    target,
    level,
    internalFormat,
    width,
    height,
    border,
    format,
    type,
    pixels,
    srcOffset) {
    // WebGL's forms take 6 arguments, with an image, or 9 or more, with pixels, and browsers throw for a call that matches none of them, as WebIDL says.
    if (arguments.length < 6 || arguments.length === 7 || arguments.length === 8) {
      throw new TypeError('texImage2D takes 6, 9, or 10 arguments, not ' + arguments.length)
    }
    if (arguments.length === 6) {
      pixels = border
      type = height
      format = width

      const source = canvasContext(pixels)
      if (this._copyCanvas(source, target, level, internalFormat, format, type)) {
        return
      }
      pixels = imageData(pixels, source)

      if (pixels == null) {
        throw new TypeError('texImage2D(GLenum, GLint, GLenum, GLint, GLenum, GLenum, ImageData | HTMLImageElement | HTMLCanvasElement | HTMLVideoElement)')
      }

      const image = pixels
      return this._uploadImage(image, format, type, data => this.texImage2D(target, level, internalFormat, image.width, image.height, 0, format, type, data))
    }

    pixels = this._pixelArgument(pixels, srcOffset === undefined, true, 'texImage2D(GLenum, GLint, GLenum, GLint, GLint, GLint, GLenum, GLenum, ArrayBufferView)')

    target |= 0
    level |= 0
    internalFormat |= 0
    width |= 0
    height |= 0
    border |= 0
    format |= 0
    type |= 0

    if (!this._checkTextureType(type)) {
      return
    }

    if (!this._checkDepthTexture(target, level, internalFormat, format, pixels, false)) {
      return
    }

    if (!this._checkUnpackSource(pixels)) {
      return
    }

    const unpackOffset = typeof pixels === 'number'

    // WebGL2 can upload a width by height rectangle of an image.
    if (this._isWebGL2() && isImageSource(pixels)) {
      // A border other than 0 is an error, which reading back sets.
      const source = canvasContext(pixels)
      if (border === 0 && this._copyCanvas(source, target, level, internalFormat, format, type, { width, height })) {
        return
      }
      const image = imageData(pixels, source)
      if (image == null) {
        throw new TypeError('texImage2D(GLenum, GLint, GLenum, GLint, GLint, GLint, GLenum, GLenum, ImageData | HTMLImageElement | HTMLCanvasElement | HTMLVideoElement)')
      }
      return this._uploadImage(image, format, type, data => this.texImage2D(target, level, internalFormat, width, height, border, format, type, data), { width, height })
    }

    // Note: there's an ANGLE bug where it doesn't check for setting texImage2D on texture zero in WebGL compat.
    if (this._getActiveTexture(target) === null) {
      if (target === this.TEXTURE_2D || target === this.TEXTURE_CUBE_MAP) {
        this.setError(this.INVALID_OPERATION)
        return
      }
    }

    if (!this._checkPixelArray(type, pixels)) {
      return
    }

    if (srcOffset !== undefined && this._isWebGL2() && ArrayBuffer.isView(pixels)) {
      pixels = this._skipElements(pixels, srcOffset)
      if (!pixels) {
        return
      }
    }

    const data = unpackOffset ? pixels : convertPixels(pixels)

    // Need to check for out of memory error
    this._saveError()
    super.texImage2D(
      target,
      level,
      internalFormat,
      width,
      height,
      border,
      format,
      type,
      data)
    const error = this.getError()
    this._restoreError(error)
    // No texture may be bound, though GL found no error, once ANGLE has lost the context, which can be before a check point has found the loss.
    const texture = error === this.NO_ERROR && this._getTexImage(target)
    if (texture) {
      texture._format = format
      texture._type = type
    }
  }

  texSubImage2D (
    target,
    level,
    xoffset,
    yoffset,
    width,
    height,
    format,
    type,
    pixels,
    srcOffset) {
    // WebGL's forms take 7 arguments, with an image, or 9 or more, with pixels, and browsers throw for a call that matches none of them, as WebIDL says.
    if (arguments.length < 7 || arguments.length === 8) {
      throw new TypeError('texSubImage2D takes 7, 9, or 10 arguments, not ' + arguments.length)
    }
    if (arguments.length === 7) {
      pixels = format
      type = height
      format = width

      const source = canvasContext(pixels)
      if (this._copyCanvas(source, target, level, 0, format, type, null, { x: xoffset, y: yoffset })) {
        return
      }
      pixels = imageData(pixels, source)

      if (pixels == null) {
        throw new TypeError('texSubImage2D(GLenum, GLint, GLint, GLint, GLenum, GLenum, ImageData | HTMLImageElement | HTMLCanvasElement | HTMLVideoElement)')
      }

      const image = pixels
      return this._uploadImage(image, format, type, data => this.texSubImage2D(target, level, xoffset, yoffset, image.width, image.height, format, type, data))
    }

    pixels = this._pixelArgument(pixels, srcOffset === undefined, true, 'texSubImage2D(GLenum, GLint, GLint, GLint, GLint, GLint, GLenum, GLenum, ArrayBufferView)')

    if (!this._checkTextureType(type)) {
      return
    }

    if (!this._checkDepthTexture(target, level, format | 0, format | 0, pixels, true)) {
      return
    }

    if (!this._checkUnpackSource(pixels)) {
      return
    }

    // Unlike texImage2D, which allocates the texture without data, texSubImage2D sets INVALID_VALUE for null pixels, even for an empty rectangle, which GL would take.
    if (pixels === null || pixels === undefined) {
      this.setError(this.INVALID_VALUE)
      return
    }

    const unpackOffset = typeof pixels === 'number'

    // WebGL2 can upload a width by height rectangle of an image.
    if (this._isWebGL2() && isImageSource(pixels)) {
      const source = canvasContext(pixels)
      if (this._copyCanvas(source, target, level, 0, format, type, { width: width | 0, height: height | 0 }, { x: xoffset, y: yoffset })) {
        return
      }
      const image = imageData(pixels, source)
      if (image == null) {
        throw new TypeError('texSubImage2D(GLenum, GLint, GLint, GLint, GLint, GLint, GLenum, GLenum, ImageData | HTMLImageElement | HTMLCanvasElement | HTMLVideoElement)')
      }
      return this._uploadImage(image, format, type, data => this.texSubImage2D(target, level, xoffset, yoffset, width | 0, height | 0, format, type, data), { width: width | 0, height: height | 0 })
    }

    if (!this._checkPixelArray(type | 0, pixels)) {
      return
    }

    if (srcOffset !== undefined && this._isWebGL2() && ArrayBuffer.isView(pixels)) {
      pixels = this._skipElements(pixels, srcOffset)
      if (!pixels) {
        return
      }
    }

    const data = unpackOffset ? pixels : convertPixels(pixels)

    super.texSubImage2D(
      target,
      level,
      xoffset,
      yoffset,
      width,
      height,
      format,
      type,
      data)
  }

  // While a pixel unpack buffer is bound, WebGL2 texture uploads take a byte offset into it in place of pixels, and only then.
  // Returns false after setting an error if pixels don't match the binding.
  // Browsers choose a method's form by its pixel argument. WebGL1, and WebGL2's forms with a source or destination offset, take only a typed array or null there, and throw a TypeError for anything else. WebGL2's other forms also take an image, except readPixels, and a byte offset into a pixel buffer, which anything else is converted to as a number, so an ArrayBuffer is offset 0.
  // Returns the pixel argument to use.
  _pixelArgument (pixels, takesBufferOffset, takesImage, signature) {
    if (pixels === null || pixels === undefined || ArrayBuffer.isView(pixels)) {
      return pixels
    }
    if (!takesBufferOffset || !this._isWebGL2()) {
      throw new TypeError(signature)
    }
    if (typeof pixels === 'number' || (takesImage && isImageSource(pixels))) {
      return pixels
    }
    const offset = Number(pixels)
    return Number.isFinite(offset) ? Math.trunc(offset) : 0
  }

  _checkUnpackSource (pixels) {
    if (!this._isWebGL2()) {
      return true
    }
    const isOffset = typeof pixels === 'number'
    if (isOffset !== (this._getActiveBuffer(this.PIXEL_UNPACK_BUFFER) !== null)) {
      this.setError(this.INVALID_OPERATION)
      return false
    }
    if (isOffset && pixels < 0) {
      this.setError(this.INVALID_VALUE)
      return false
    }
    return true
  }

  // Pixel data must come in the typed array that the spec gives for its type, whatever realm it was made in, or INVALID_OPERATION is set. A type the context doesn't take is left for GL to report, as browsers check the type first.
  // Returns false after setting the error.
  _checkPixelArray (type, pixels, arrays = this._isWebGL2() ? WEBGL2_PIXEL_ARRAYS : WEBGL1_PIXEL_ARRAYS) {
    const names = arrays.get(type)
    if (names && ArrayBuffer.isView(pixels) && !names.some(name => isInstanceOfType(pixels, name))) {
      this.setError(this.INVALID_OPERATION)
      return false
    }
    return true
  }

  // WebGL2's texture uploads and readPixels can start offset elements into a typed array.
  // Returns the pixels from there on, or null after setting error, INVALID_OPERATION by default, if offset is past the end.
  _skipElements (pixels, offset, error = this.INVALID_OPERATION) {
    offset = Math.trunc(offset) || 0
    if (offset < 0 || offset > pixels.length) {
      this.setError(error)
      return null
    }
    return pixels.subarray(offset)
  }

  // WebGL2 doesn't flip or premultiply 3D uploads from typed arrays, and sets INVALID_OPERATION instead.
  _check3DUnpackFlags (pixels) {
    if (ArrayBuffer.isView(pixels) &&
      (super.getParameter(this.UNPACK_FLIP_Y_WEBGL) || super.getParameter(this.UNPACK_PREMULTIPLY_ALPHA_WEBGL))) {
      this.setError(this.INVALID_OPERATION)
      return false
    }
    return true
  }

  texImage3D (target, level, internalFormat, width, height, depth, border, format, type, pixels, srcOffset) {
    pixels = this._pixelArgument(pixels, srcOffset === undefined, true, 'texImage3D(GLenum, GLint, GLenum, GLsizei, GLsizei, GLsizei, GLint, GLenum, GLenum, ArrayBufferView)')
    if (!this._checkUnpackSource(pixels)) {
      return
    }
    if (isImageSource(pixels)) {
      const image = imageData(pixels)
      if (image == null) {
        throw new TypeError('texImage3D(GLenum, GLint, GLenum, GLint, GLint, GLint, GLint, GLenum, GLenum, ImageData | HTMLImageElement | HTMLCanvasElement | HTMLVideoElement)')
      }
      return this._uploadImage(image, format, type, data => this.texImage3D(target, level, internalFormat, width, height, depth, border, format, type, data), { width: width | 0, height: height | 0, depth: depth | 0 })
    }
    if (!this._checkPixelArray(type | 0, pixels)) {
      return
    }
    if (!this._check3DUnpackFlags(pixels)) {
      return
    }
    if (srcOffset !== undefined && ArrayBuffer.isView(pixels)) {
      pixels = this._skipElements(pixels, srcOffset)
      if (!pixels) {
        return
      }
    }
    return super.texImage3D(target, level, internalFormat, width, height, depth, border, format, type, pixels)
  }

  texSubImage3D (target, level, xoffset, yoffset, zoffset, width, height, depth, format, type, pixels, srcOffset) {
    pixels = this._pixelArgument(pixels, srcOffset === undefined, true, 'texSubImage3D(GLenum, GLint, GLint, GLint, GLint, GLsizei, GLsizei, GLsizei, GLenum, GLenum, ArrayBufferView)')
    if (!this._checkUnpackSource(pixels)) {
      return
    }

    if (pixels === null || pixels === undefined) {
      return
    }

    if (!this._check3DUnpackFlags(pixels)) {
      return
    }

    const unpackOffset = typeof pixels === 'number'

    if (
      typeof pixels.width !== 'undefined' &&
      typeof pixels.height !== 'undefined'
    ) {
      const image = imageData(pixels)
      if (image == null) {
        throw new TypeError('texSubImage3D(GLenum, GLint, GLint, GLint, GLint, GLint, GLint, GLint, GLenum, GLenum, ImageData | HTMLImageElement | HTMLCanvasElement | HTMLVideoElement)')
      }
      return this._uploadImage(image, format, type, data => this.texSubImage3D(target, level, xoffset, yoffset, zoffset, width, height, depth, format, type, data), { width: width | 0, height: height | 0, depth: depth | 0 })
    }

    if (!this._checkPixelArray(type | 0, pixels)) {
      return
    }

    if (srcOffset !== undefined && ArrayBuffer.isView(pixels)) {
      pixels = this._skipElements(pixels, srcOffset)
      if (!pixels) {
        return
      }
    }

    const data = unpackOffset ? pixels : convertPixels(pixels)

    super.texSubImage3D(target, level, xoffset, yoffset, zoffset, width, height, depth, format, type, data)
  }

  compressedTexImage3D (target, level, internalFormat, width, height, depth, border, data, srcOffset, srcLengthOverride) {
    target |= 0
    const args = this._getCompressedData(target, data, srcOffset, srcLengthOverride, 'compressedTexImage3D(GLenum, GLint, GLenum, GLsizei, GLsizei, GLsizei, GLint, ArrayBufferView)')
    if (args) {
      super.compressedTexImage3D(target, level | 0, internalFormat | 0, width | 0, height | 0, depth | 0, border | 0, ...args)
    }
  }

  compressedTexSubImage3D (target, level, xoffset, yoffset, zoffset, width, height, depth, format, data, srcOffset, srcLengthOverride) {
    target |= 0
    const args = this._getCompressedData(target, data, srcOffset, srcLengthOverride, 'compressedTexSubImage3D(GLenum, GLint, GLint, GLint, GLint, GLsizei, GLsizei, GLsizei, GLenum, ArrayBufferView)')
    if (args) {
      super.compressedTexSubImage3D(target, level | 0, xoffset | 0, yoffset | 0, zoffset | 0, width | 0, height | 0, depth | 0, format | 0, ...args)
    }
  }

  transformFeedbackVaryings (program, varyings, bufferMode) {
    if (!checkNonNullObject(program) ||
      typeof varyings !== 'object' || varyings === null || typeof varyings[Symbol.iterator] !== 'function') {
      throw new TypeError('transformFeedbackVaryings(WebGLProgram, sequence<DOMString>, GLenum)')
    }
    const names = Array.from(varyings, String)
    if (this._checkWrapper(program, WebGLProgram)) {
      super.transformFeedbackVaryings(program._ | 0, names, bufferMode | 0)
    }
  }

  // Flushes the commands once when a query's result, or a fence's signal, is still pending as it's checked, as Chrome does, since the GPU only starts on commands once they've been submitted. Some backends don't submit them for a check, as Metal and macOS's OpenGL don't for a fence, so code that polls without flushing, which works in browsers, would otherwise never see the result.
  _flushPending (object) {
    if (!object._flushed) {
      object._flushed = true
      super.flush()
    }
  }

  // Its arguments are checked here, as Chrome checks them, so that GL giving no name means ANGLE has lost the context, and the object is made all the same, as by the create methods.
  fenceSync (condition, flags) {
    if ((condition | 0) !== this.SYNC_GPU_COMMANDS_COMPLETE) {
      this.setError(this.INVALID_ENUM)
      return null
    }
    if ((flags | 0) !== 0) {
      this.setError(this.INVALID_VALUE)
      return null
    }
    return new WebGLSync(createdName(super.fenceSync(condition | 0, 0)), this)
  }

  deleteSync (sync) {
    if (this._checkDeleteArgument(sync, WebGLSync, 'deleteSync(WebGLSync)')) {
      super.deleteSync(sync._)
      sync._ = 0
    }
  }

  clientWaitSync (sync, flags, timeout) {
    if (!this._checkObjectArgument(sync, WebGLSync, 'clientWaitSync(WebGLSync, GLbitfield, GLuint64)')) {
      return this.WAIT_FAILED
    }
    timeout = toUint64(timeout)
    if (timeout > MAX_CLIENT_WAIT_TIMEOUT) {
      this.setError(this.INVALID_OPERATION)
      return this.WAIT_FAILED
    }
    flags |= 0
    // The first wait flushes, as _flushPending explains, so that a wait without SYNC_FLUSH_COMMANDS_BIT can end before its timeout. GL only flushes for the bit while the fence is unsignaled.
    if (!sync._flushed && (flags === 0 || flags === this.SYNC_FLUSH_COMMANDS_BIT)) {
      sync._flushed = true
      flags = this.SYNC_FLUSH_COMMANDS_BIT
    }
    return super.clientWaitSync(sync._, flags, timeout)
  }

  waitSync (sync, flags, timeout) {
    if (this._checkObjectArgument(sync, WebGLSync, 'waitSync(WebGLSync, GLbitfield, GLint64)')) {
      super.waitSync(sync._, flags | 0, +timeout)
    }
  }

  getSyncParameter (sync, pname) {
    if (!this._checkObjectArgument(sync, WebGLSync, 'getSyncParameter(WebGLSync, GLenum)')) {
      return null
    }
    pname |= 0
    this._saveError()
    const value = super.getSyncParameter(sync._, pname)
    const error = this.getError()
    this._restoreError(error)
    if (error !== this.NO_ERROR) {
      return null
    }
    if (pname === this.SYNC_STATUS && value === this.UNSIGNALED) {
      this._flushPending(sync)
    }
    return value
  }

  beginQuery (target, query) {
    target |= 0
    if (!this._checkObjectArgument(query, WebGLQuery, 'beginQuery(GLenum, WebGLQuery)')) {
      return
    }
    this._saveError()
    super.beginQuery(target, query._)
    const error = this.getError()
    this._restoreError(error)
    if (error === this.NO_ERROR) {
      query._target = target
      query._flushed = false
    }
  }

  getQuery (target, pname) {
    target |= 0
    pname |= 0
    // EXT_disjoint_timer_query_webgl2's timestamp queries are never current, since queryCounterEXT records one at once, so there's none to give, as in Chrome, where ANGLE sets INVALID_ENUM.
    if (target === TIMESTAMP_EXT && pname === this.CURRENT_QUERY && this._extensions.ext_disjoint_timer_query_webgl2) {
      return null
    }
    this._saveError()
    const id = super.getQuery(target, pname)
    const error = this.getError()
    this._restoreError(error)
    if (error !== this.NO_ERROR) {
      return null
    }
    // EXT_disjoint_timer_query_webgl2's QUERY_COUNTER_BITS_EXT is a number of bits, not a query. ANGLE sets INVALID_ENUM for it until the extension is enabled.
    if (pname === QUERY_COUNTER_BITS_EXT) {
      return id
    }
    return this._queries[id] || null
  }

  getQueryParameter (query, pname) {
    pname |= 0
    if (!this._checkObjectArgument(query, WebGLQuery, 'getQueryParameter(WebGLQuery, GLenum)')) {
      return null
    }
    this._saveError()
    const value = super.getQueryParameter(query._, pname)
    const error = this.getError()
    this._restoreError(error)
    if (error !== this.NO_ERROR) {
      return null
    }
    if (pname === this.QUERY_RESULT_AVAILABLE) {
      if (!value) {
        this._flushPending(query)
      }
      return !!value
    }
    return value
  }

  samplerParameterf (sampler, pname, param) {
    if (this._checkObjectArgument(sampler, WebGLSampler, 'samplerParameterf(WebGLSampler, GLenum, GLfloat)')) {
      super.samplerParameterf(sampler._, pname | 0, +param)
    }
  }

  samplerParameteri (sampler, pname, param) {
    if (this._checkObjectArgument(sampler, WebGLSampler, 'samplerParameteri(WebGLSampler, GLenum, GLint)')) {
      super.samplerParameteri(sampler._, pname | 0, param | 0)
    }
  }

  getSamplerParameter (sampler, pname) {
    if (!this._checkObjectArgument(sampler, WebGLSampler, 'getSamplerParameter(WebGLSampler, GLenum)')) {
      return null
    }
    this._saveError()
    const value = super.getSamplerParameter(sampler._, pname | 0)
    const error = this.getError()
    this._restoreError(error)
    return error === this.NO_ERROR ? value : null
  }

  // Returns the index that the native uniform methods take for a location, or -1 to skip the call, as WebGL does for a null location.
  _getUniformLocationIndex (location) {
    if (location === null || location === undefined) {
      return -1
    }
    return this._checkLocationActive(location) ? location._ : -1
  }

  // WebGL2's uniform*v and uniformMatrix*fv methods can take srcLength elements of their data from srcOffset, or every element from there when srcLength is 0.
  // Returns those elements, or null after setting INVALID_VALUE if they run past the end of the data.
  _getUniformData (value, srcOffset, srcLength, name) {
    if (typeof value !== 'object' || value === null) {
      throw new TypeError(`${name}: expected a typed array or an array of numbers`)
    }
    if ((srcOffset === undefined && srcLength === undefined) || !this._isWebGL2()) {
      return value
    }
    srcOffset = Math.trunc(srcOffset) || 0
    srcLength = Math.trunc(srcLength) || value.length - srcOffset
    if (srcOffset < 0 || srcLength < 0 || srcOffset + srcLength > value.length) {
      this.setError(this.INVALID_VALUE)
      return null
    }
    const end = srcOffset + srcLength
    return isTypedArray(value) ? value.subarray(srcOffset, end) : Array.prototype.slice.call(value, srcOffset, end)
  }

  // WebGL2 takes arrays and other sequences of numbers wherever it takes a Float32List, Int32List or Uint32List, but the native methods need a typed array.
  _toTypedArray (value, TypedArray, name) {
    if (value instanceof TypedArray) {
      return value
    }
    if (typeof value === 'object' && value !== null && typeof value[Symbol.iterator] === 'function') {
      return new TypedArray(value)
    }
    throw new TypeError(`${name}: expected a ${TypedArray.name} or an array of numbers`)
  }

  // WebGL2's uniform*uiv and non-square uniformMatrix*fv methods set INVALID_VALUE unless their data is a whole number of the uniform's values, at least one.
  _checkUniformLength (data, size) {
    if (data.length === 0 || data.length % size !== 0) {
      this.setError(this.INVALID_VALUE)
      return false
    }
    return true
  }

  uniform1ui (location, v0) {
    const index = this._getUniformLocationIndex(location)
    if (index >= 0) super.uniform1ui(index, v0)
  }

  uniform2ui (location, v0, v1) {
    const index = this._getUniformLocationIndex(location)
    if (index >= 0) super.uniform2ui(index, v0, v1)
  }

  uniform3ui (location, v0, v1, v2) {
    const index = this._getUniformLocationIndex(location)
    if (index >= 0) super.uniform3ui(index, v0, v1, v2)
  }

  uniform4ui (location, v0, v1, v2, v3) {
    const index = this._getUniformLocationIndex(location)
    if (index >= 0) super.uniform4ui(index, v0, v1, v2, v3)
  }

  uniform1uiv (location, data, srcOffset, srcLength) {
    data = this._getUniformData(this._toTypedArray(data, Uint32Array, 'uniform1uiv'), srcOffset, srcLength, 'uniform1uiv')
    if (!data) return
    const index = this._getUniformLocationIndex(location)
    if (index >= 0 && this._checkUniformLength(data, 1)) super.uniform1uiv(index, data)
  }

  uniform2uiv (location, data, srcOffset, srcLength) {
    data = this._getUniformData(this._toTypedArray(data, Uint32Array, 'uniform2uiv'), srcOffset, srcLength, 'uniform2uiv')
    if (!data) return
    const index = this._getUniformLocationIndex(location)
    if (index >= 0 && this._checkUniformLength(data, 2)) super.uniform2uiv(index, data)
  }

  uniform3uiv (location, data, srcOffset, srcLength) {
    data = this._getUniformData(this._toTypedArray(data, Uint32Array, 'uniform3uiv'), srcOffset, srcLength, 'uniform3uiv')
    if (!data) return
    const index = this._getUniformLocationIndex(location)
    if (index >= 0 && this._checkUniformLength(data, 3)) super.uniform3uiv(index, data)
  }

  uniform4uiv (location, data, srcOffset, srcLength) {
    data = this._getUniformData(this._toTypedArray(data, Uint32Array, 'uniform4uiv'), srcOffset, srcLength, 'uniform4uiv')
    if (!data) return
    const index = this._getUniformLocationIndex(location)
    if (index >= 0 && this._checkUniformLength(data, 4)) super.uniform4uiv(index, data)
  }

  uniformMatrix2x3fv (location, transpose, data, srcOffset, srcLength) {
    data = this._getUniformData(this._toTypedArray(data, Float32Array, 'uniformMatrix2x3fv'), srcOffset, srcLength, 'uniformMatrix2x3fv')
    if (!data) return
    const index = this._getUniformLocationIndex(location)
    if (index >= 0 && this._checkUniformLength(data, 6)) super.uniformMatrix2x3fv(index, !!transpose, data)
  }

  uniformMatrix3x2fv (location, transpose, data, srcOffset, srcLength) {
    data = this._getUniformData(this._toTypedArray(data, Float32Array, 'uniformMatrix3x2fv'), srcOffset, srcLength, 'uniformMatrix3x2fv')
    if (!data) return
    const index = this._getUniformLocationIndex(location)
    if (index >= 0 && this._checkUniformLength(data, 6)) super.uniformMatrix3x2fv(index, !!transpose, data)
  }

  uniformMatrix2x4fv (location, transpose, data, srcOffset, srcLength) {
    data = this._getUniformData(this._toTypedArray(data, Float32Array, 'uniformMatrix2x4fv'), srcOffset, srcLength, 'uniformMatrix2x4fv')
    if (!data) return
    const index = this._getUniformLocationIndex(location)
    if (index >= 0 && this._checkUniformLength(data, 8)) super.uniformMatrix2x4fv(index, !!transpose, data)
  }

  uniformMatrix4x2fv (location, transpose, data, srcOffset, srcLength) {
    data = this._getUniformData(this._toTypedArray(data, Float32Array, 'uniformMatrix4x2fv'), srcOffset, srcLength, 'uniformMatrix4x2fv')
    if (!data) return
    const index = this._getUniformLocationIndex(location)
    if (index >= 0 && this._checkUniformLength(data, 8)) super.uniformMatrix4x2fv(index, !!transpose, data)
  }

  uniformMatrix3x4fv (location, transpose, data, srcOffset, srcLength) {
    data = this._getUniformData(this._toTypedArray(data, Float32Array, 'uniformMatrix3x4fv'), srcOffset, srcLength, 'uniformMatrix3x4fv')
    if (!data) return
    const index = this._getUniformLocationIndex(location)
    if (index >= 0 && this._checkUniformLength(data, 12)) super.uniformMatrix3x4fv(index, !!transpose, data)
  }

  uniformMatrix4x3fv (location, transpose, data, srcOffset, srcLength) {
    data = this._getUniformData(this._toTypedArray(data, Float32Array, 'uniformMatrix4x3fv'), srcOffset, srcLength, 'uniformMatrix4x3fv')
    if (!data) return
    const index = this._getUniformLocationIndex(location)
    if (index >= 0 && this._checkUniformLength(data, 12)) super.uniformMatrix4x3fv(index, !!transpose, data)
  }

  // getVertexAttrib returns an attribute's value as the type it was set with, so the integer setters keep it as an Int32Array or Uint32Array.
  vertexAttribI4i (index, x, y, z, w) {
    index |= 0
    if (!this._checkVertexIndex(index)) return
    this._vertexGlobalState._attribs[index]._data = new Int32Array([x, y, z, w])
    super.vertexAttribI4i(index, x, y, z, w)
  }

  vertexAttribI4ui (index, x, y, z, w) {
    index |= 0
    if (!this._checkVertexIndex(index)) return
    this._vertexGlobalState._attribs[index]._data = new Uint32Array([x, y, z, w])
    super.vertexAttribI4ui(index, x, y, z, w)
  }

  vertexAttribI4iv (index, values) {
    index |= 0
    if (!this._checkVertexIndex(index)) return
    values = this._toTypedArray(values, Int32Array, 'vertexAttribI4iv')
    if (values.length < 4) {
      this.setError(this.INVALID_VALUE)
      return
    }
    this._vertexGlobalState._attribs[index]._data = values.slice(0, 4)
    super.vertexAttribI4iv(index, values)
  }

  vertexAttribI4uiv (index, values) {
    index |= 0
    if (!this._checkVertexIndex(index)) return
    values = this._toTypedArray(values, Uint32Array, 'vertexAttribI4uiv')
    if (values.length < 4) {
      this.setError(this.INVALID_VALUE)
      return
    }
    this._vertexGlobalState._attribs[index]._data = values.slice(0, 4)
    super.vertexAttribI4uiv(index, values)
  }

  // clearBufferfv, clearBufferiv and clearBufferuiv read 4 values to clear COLOR with, and 1 for DEPTH or STENCIL, starting srcOffset elements in.
  // Returns them as a typed array, or null after setting INVALID_VALUE if there are too few from srcOffset.
  _getClearBufferValues (buffer, values, srcOffset, TypedArray, name) {
    values = this._toTypedArray(values, TypedArray, name)
    srcOffset = Math.trunc(srcOffset) || 0
    const count = (buffer | 0) === this.COLOR ? 4 : 1
    if (srcOffset < 0 || values.length - srcOffset < count) {
      this.setError(this.INVALID_VALUE)
      return null
    }
    return values.subarray(srcOffset)
  }

  clearBufferfv (buffer, drawbuffer, values, srcOffset) {
    values = this._getClearBufferValues(buffer, values, srcOffset, Float32Array, 'clearBufferfv')
    if (values) super.clearBufferfv(buffer, drawbuffer, values)
  }

  clearBufferiv (buffer, drawbuffer, values, srcOffset) {
    values = this._getClearBufferValues(buffer, values, srcOffset, Int32Array, 'clearBufferiv')
    if (values) super.clearBufferiv(buffer, drawbuffer, values)
  }

  clearBufferuiv (buffer, drawbuffer, values, srcOffset) {
    values = this._getClearBufferValues(buffer, values, srcOffset, Uint32Array, 'clearBufferuiv')
    if (values) super.clearBufferuiv(buffer, drawbuffer, values)
  }

  texParameterf (target, pname, param) {
    target |= 0
    pname |= 0
    param = +param

    if (TEXTURE_SWIZZLES.has(pname)) {
      this.setError(this.INVALID_ENUM)
      return
    }
    if (this._checkTextureTarget(target)) {
      this._verifyTextureCompleteness(target, pname, param)
      // ANGLE checks the parameter against the context's WebGL version and enabled extensions, as it does for texParameteri, except for the swizzles.
      return super.texParameterf(target, pname, param)
    }
  }

  texParameteri (target, pname, param) {
    target |= 0
    pname |= 0
    param |= 0

    if (TEXTURE_SWIZZLES.has(pname)) {
      this.setError(this.INVALID_ENUM)
      return
    }
    // Note: there's an ANGLE bug where it doesn't check for setting texParameter on texture zero in WebGL compat.
    if (!this._checkTextureTarget(target)) {
      return
    }
    return super.texParameteri(target, pname, param)
  }

  useProgram (program) {
    if (!checkObject(program)) {
      throw new TypeError('useProgram(WebGLProgram)')
    } else if (!program) {
      program = null
    } else if (!this._checkWrapper(program, WebGLProgram)) {
      return
    }

    // GL keeps the program in use when it can't switch, as while WebGL2's transform feedback is active, so the program in use only changes here once it has.
    this._saveError()
    super.useProgram(program ? program._ | 0 : 0)
    const error = this.getError()
    this._restoreError(error)
    if (error !== this.NO_ERROR) {
      return
    }
    if (this._activeProgram !== program) {
      this._switchActiveProgram(this._activeProgram)
      this._activeProgram = program
      if (program) {
        program._refCount += 1
      }
    }
  }

  validateProgram (program) {
    if (!checkNonNullObject(program)) {
      throw new TypeError('validateProgram(WebGLProgram)')
    }
    if (this._checkWrapper(program, WebGLProgram)) {
      // Read first, so that the link's results don't replace the validation's info log.
      this._readLink(program)
      this._saveError()
      super.validateProgram(program._ | 0)
      const error = this.getError()
      if (error === this.NO_ERROR) {
        program._linkInfoLog = super.getProgramInfoLog(program._ | 0)
      }
      this.getError()
      this._restoreError(error)
    }
  }

  vertexAttribIPointer (index, size, type, stride, offset) {
    this._vertexAttribPointer(index, size, type, false, stride, offset, true)
  }

  vertexAttribPointer (index, size, type, normalized, stride, offset) {
    this._vertexAttribPointer(index, size, type, normalized, stride, offset, false)
  }

  // Checks the arguments of vertexAttribPointer, or of vertexAttribIPointer when integer is true, sets the pointer, and records it for getVertexAttrib and getVertexAttribOffset.
  _vertexAttribPointer (index, size, type, normalized, stride, offset, integer) {
    if (stride < 0 || offset < 0) {
      this.setError(this.INVALID_VALUE)
      return
    }

    index |= 0
    size |= 0
    type |= 0
    normalized = !!normalized
    stride |= 0
    offset |= 0

    if (stride < 0 ||
      offset < 0 ||
      index < 0 || index >= this._vertexObjectState._attribs.length ||
      !(size === 1 || size === 2 || size === 3 || size === 4)) {
      this.setError(this.INVALID_VALUE)
      return
    }

    // With no buffer bound, a pointer can only be cleared, with offset 0.
    if (this._vertexGlobalState._arrayBufferBinding === null && offset !== 0) {
      this.setError(this.INVALID_OPERATION)
      return
    }

    const byteSize = this._vertexAttribTypeSize(type, integer)
    if (byteSize === 0) {
      this.setError(this.INVALID_ENUM)
      return
    }

    // A packed type holds all four components in one 32-bit value.
    const packed = type === this.INT_2_10_10_10_REV || type === this.UNSIGNED_INT_2_10_10_10_REV
    if (packed && size !== 4) {
      this.setError(this.INVALID_OPERATION)
      return
    }

    if (stride > 255 || stride < 0) {
      this.setError(this.INVALID_VALUE)
      return
    }

    // stride and offset must be multiples of size
    if ((stride % byteSize) !== 0 ||
      (offset % byteSize) !== 0) {
      this.setError(this.INVALID_OPERATION)
      return
    }

    // Call vertex attrib pointer
    if (integer) {
      super.vertexAttribIPointer(index, size, type, stride, offset)
    } else {
      super.vertexAttribPointer(index, size, type, normalized, stride, offset)
    }

    // Update the vertex state object and references.
    const vertexSize = packed ? byteSize : size * byteSize
    this._vertexObjectState.setVertexAttribPointer(
      /* buffer */ this._vertexGlobalState._arrayBufferBinding,
      /* index */ index,
      /* pointerSize */ vertexSize,
      /* pointerOffset */ offset,
      /* pointerStride */ stride || vertexSize,
      /* pointerType */ type,
      /* pointerNormal */ normalized,
      /* inputStride */ stride,
      /* inputSize */ size
    )
  }

  // Returns the size of one component of type, which a vertex attribute's offset and stride must be multiples of, or 0 for a type that vertexAttribPointer, or vertexAttribIPointer when integer is true, doesn't take.
  // WebGL2 adds INT, UNSIGNED_INT, HALF_FLOAT, and the packed types, whose size is that of the 32-bit value that holds all four components. vertexAttribIPointer takes only the integer types.
  _vertexAttribTypeSize (type, integer) {
    switch (type) {
      case this.BYTE:
      case this.UNSIGNED_BYTE:
        return 1
      case this.SHORT:
      case this.UNSIGNED_SHORT:
        return 2
      case this.FLOAT:
        return integer ? 0 : 4
    }
    if (this._isWebGL2()) {
      switch (type) {
        case this.INT:
        case this.UNSIGNED_INT:
          return 4
        case this.HALF_FLOAT:
          return integer ? 0 : 2
        case this.INT_2_10_10_10_REV:
        case this.UNSIGNED_INT_2_10_10_10_REV:
          return integer ? 0 : 4
      }
    }
    return 0
  }

  viewport (x, y, width, height) {
    return super.viewport(x | 0, y | 0, width | 0, height | 0)
  }

  // The largest drawing buffer the GPU allows, which WebGL makes instead of a larger one. Its color is a texture, its depth and stencil a renderbuffer, and it's drawn with a viewport.
  // It's read once, when the context makes its first drawing buffer, as Chrome reads its limit, since GL gives no limits once ANGLE has lost the context, which can be before a check point has found the loss.
  _maxDrawingBufferSize () {
    if (!this._drawingBufferLimit) {
      const size = Math.min(super.getParameter(this.MAX_TEXTURE_SIZE), super.getParameter(this.MAX_RENDERBUFFER_SIZE))
      const [maxViewportWidth, maxViewportHeight] = super.getParameter(this.MAX_VIEWPORT_DIMS)
      this._drawingBufferLimit = [Math.min(size, maxViewportWidth), Math.min(size, maxViewportHeight)]
    }
    return this._drawingBufferLimit
  }

  _allocateDrawingBuffer (width, height) {
    this._drawingBuffer = new WebGLDrawingBufferWrapper(
      super.createFramebuffer(),
      super.createTexture(),
      super.createRenderbuffer())

    // With antialiasing, the drawing buffer is multisampled, with 4 samples, or fewer when that's all the context allows. A context that can't multisample draws without antialiasing, as getContextAttributes then says.
    if (this._contextAttributes.antialias) {
      const samples = super._enableMultisampling()
      if (samples > 0) {
        const drawingBuffer = this._drawingBuffer
        drawingBuffer._samples = samples
        drawingBuffer._multisampleFramebuffer = super.createFramebuffer()
        drawingBuffer._multisampleColor = super.createRenderbuffer()
        drawingBuffer._multisampleDepthStencil = super.createRenderbuffer()
      } else {
        this._contextAttributes.antialias = false
      }
    }

    this._resizeDrawingBuffer(width, height)

    // Whether the context antialiases is settled here, as in browsers, where getContextAttributes never changes. If the first multisampled framebuffer isn't complete, it never multisamples.
    const drawingBuffer = this._drawingBuffer
    if (drawingBuffer._samples && !drawingBuffer._multisampled) {
      super.deleteFramebuffer(drawingBuffer._multisampleFramebuffer)
      super.deleteRenderbuffer(drawingBuffer._multisampleColor)
      super.deleteRenderbuffer(drawingBuffer._multisampleDepthStencil)
      drawingBuffer._samples = 0
      drawingBuffer._multisampleFramebuffer = drawingBuffer._multisampleColor = drawingBuffer._multisampleDepthStencil = 0
      this._contextAttributes.antialias = false
    }
  }

  isContextLost () {
    return false
  }

  // ANGLE's WebGL compatibility mode takes compressed uploads with no texture bound, where WebGL sets INVALID_OPERATION.
  // Returns false after setting it if no texture is bound to the target, or for a cube map face, to TEXTURE_CUBE_MAP.
  _checkCompressedTextureBound (target) {
    const texture = validCubeTarget(target) ? this._getActiveTextureUnit()._bindCube : this._getActiveTexture(target)
    if (texture === null) {
      this.setError(this.INVALID_OPERATION)
      return false
    }
    return true
  }

  // Compressed uploads take an ArrayBufferView, with WebGL2's srcOffset and srcLengthOverride, or in WebGL2 an image size and a byte offset into the pixel unpack buffer in their place.
  // Returns the arguments to give the native method after the upload's others, or null after setting an error.
  _getCompressedData (target, data, srcOffset, srcLengthOverride, signature) {
    const isOffset = this._isWebGL2() && typeof data === 'number'
    if (!isOffset && !ArrayBuffer.isView(data)) {
      throw new TypeError(signature)
    }
    if (!this._checkCompressedTextureBound(target)) {
      return null
    }
    if (isOffset) {
      const offset = Math.trunc(srcOffset) || 0
      return this._checkUnpackSource(offset) ? [data | 0, offset] : null
    }
    if (!this._checkUnpackSource(data)) {
      return null
    }
    const bytes = this._getElementBytes(data, srcOffset, srcLengthOverride)
    return bytes && [bytes]
  }

  compressedTexImage2D (target, level, internalFormat, width, height, border, data, srcOffset, srcLengthOverride) {
    target |= 0
    const args = this._getCompressedData(target, data, srcOffset, srcLengthOverride, 'compressedTexImage2D(GLenum, GLint, GLenum, GLsizei, GLsizei, GLint, ArrayBufferView)')
    if (args) {
      super.compressedTexImage2D(target, level | 0, internalFormat | 0, width | 0, height | 0, border | 0, ...args)
    }
  }

  compressedTexSubImage2D (target, level, xoffset, yoffset, width, height, format, data, srcOffset, srcLengthOverride) {
    target |= 0
    const args = this._getCompressedData(target, data, srcOffset, srcLengthOverride, 'compressedTexSubImage2D(GLenum, GLint, GLint, GLint, GLsizei, GLsizei, GLenum, ArrayBufferView)')
    if (args) {
      super.compressedTexSubImage2D(target, level | 0, xoffset | 0, yoffset | 0, width | 0, height | 0, format | 0, ...args)
    }
  }

  _checkUniformValid (location, v0, name, count, type) {
    if (!checkObject(location)) {
      throw new TypeError(`${name}(WebGLUniformLocation, ...)`)
    } else if (!location) {
      return false
    } else if (this._checkLocationActive(location)) {
      const utype = location._activeInfo.type
      if (utype === this.SAMPLER_2D || utype === this.SAMPLER_CUBE) {
        if (count !== 1) {
          this.setError(this.INVALID_VALUE)
          return
        }
        if (type !== 'i') {
          this.setError(this.INVALID_OPERATION)
          return
        }
        if (v0 < 0 || v0 >= this._textureUnits.length) {
          this.setError(this.INVALID_VALUE)
          return false
        }
      }
      if (uniformTypeSize(utype) > count) {
        this.setError(this.INVALID_OPERATION)
        return false
      }
      return true
    }
    return false
  }

  _checkUniformValueValid (location, value, name, count, type) {
    if (!checkObject(location) ||
      !checkObject(value)) {
      throw new TypeError(`${name}v(WebGLUniformLocation, Array)`)
    } else if (!location) {
      return false
    } else if (!this._checkLocationActive(location)) {
      return false
    } else if (typeof value !== 'object' || !value || typeof value.length !== 'number') {
      throw new TypeError(`Second argument to ${name} must be array`)
    } else if (uniformTypeSize(location._activeInfo.type) > count) {
      this.setError(this.INVALID_OPERATION)
      return false
    } else if (value.length >= count && value.length % count === 0) {
      if (location._array) {
        return true
      } else if (value.length === count) {
        return true
      } else {
        this.setError(this.INVALID_OPERATION)
        return false
      }
    }
    this.setError(this.INVALID_VALUE)
    return false
  }

  uniform1f (location, v0) {
    if (!this._checkUniformValid(location, v0, 'uniform1f', 1, 'f')) return
    super.uniform1f(location._ | 0, v0)
  }

  uniform1fv (location, value, srcOffset, srcLength) {
    value = this._getUniformData(value, srcOffset, srcLength, 'uniform1fv')
    if (!value) return
    if (!this._checkUniformValueValid(location, value, 'uniform1fv', 1, 'f')) return
    if (location._array) {
      const locs = location._array
      for (let i = 0; i < locs.length && i < value.length; ++i) {
        const loc = locs[i]
        super.uniform1f(loc, value[i])
      }
      return
    }
    super.uniform1f(location._ | 0, value[0])
  }

  uniform1i (location, v0) {
    if (!this._checkUniformValid(location, v0, 'uniform1i', 1, 'i')) return
    super.uniform1i(location._ | 0, v0)
  }

  uniform1iv (location, value, srcOffset, srcLength) {
    value = this._getUniformData(value, srcOffset, srcLength, 'uniform1iv')
    if (!value) return
    if (!this._checkUniformValueValid(location, value, 'uniform1iv', 1, 'i')) return
    if (location._array) {
      const locs = location._array
      for (let i = 0; i < locs.length && i < value.length; ++i) {
        const loc = locs[i]
        super.uniform1i(loc, value[i])
      }
      return
    }
    this.uniform1i(location, value[0])
  }

  uniform2f (location, v0, v1) {
    if (!this._checkUniformValid(location, v0, 'uniform2f', 2, 'f')) return
    super.uniform2f(location._ | 0, v0, v1)
  }

  uniform2fv (location, value, srcOffset, srcLength) {
    value = this._getUniformData(value, srcOffset, srcLength, 'uniform2fv')
    if (!value) return
    if (!this._checkUniformValueValid(location, value, 'uniform2fv', 2, 'f')) return
    if (location._array) {
      const locs = location._array
      for (let i = 0; i < locs.length && 2 * i < value.length; ++i) {
        const loc = locs[i]
        super.uniform2f(loc, value[2 * i], value[(2 * i) + 1])
      }
      return
    }
    super.uniform2f(location._ | 0, value[0], value[1])
  }

  uniform2i (location, v0, v1) {
    if (!this._checkUniformValid(location, v0, 'uniform2i', 2, 'i')) return
    super.uniform2i(location._ | 0, v0, v1)
  }

  uniform2iv (location, value, srcOffset, srcLength) {
    value = this._getUniformData(value, srcOffset, srcLength, 'uniform2iv')
    if (!value) return
    if (!this._checkUniformValueValid(location, value, 'uniform2iv', 2, 'i')) return
    if (location._array) {
      const locs = location._array
      for (let i = 0; i < locs.length && 2 * i < value.length; ++i) {
        const loc = locs[i]
        super.uniform2i(loc, value[2 * i], value[2 * i + 1])
      }
      return
    }
    this.uniform2i(location, value[0], value[1])
  }

  uniform3f (location, v0, v1, v2) {
    if (!this._checkUniformValid(location, v0, 'uniform3f', 3, 'f')) return
    super.uniform3f(location._ | 0, v0, v1, v2)
  }

  uniform3fv (location, value, srcOffset, srcLength) {
    value = this._getUniformData(value, srcOffset, srcLength, 'uniform3fv')
    if (!value) return
    if (!this._checkUniformValueValid(location, value, 'uniform3fv', 3, 'f')) return
    if (location._array) {
      const locs = location._array
      for (let i = 0; i < locs.length && 3 * i < value.length; ++i) {
        const loc = locs[i]
        super.uniform3f(loc, value[3 * i], value[3 * i + 1], value[3 * i + 2])
      }
      return
    }
    super.uniform3f(location._ | 0, value[0], value[1], value[2])
  }

  uniform3i (location, v0, v1, v2) {
    if (!this._checkUniformValid(location, v0, 'uniform3i', 3, 'i')) return
    super.uniform3i(location._ | 0, v0, v1, v2)
  }

  uniform3iv (location, value, srcOffset, srcLength) {
    value = this._getUniformData(value, srcOffset, srcLength, 'uniform3iv')
    if (!value) return
    if (!this._checkUniformValueValid(location, value, 'uniform3iv', 3, 'i')) return
    if (location._array) {
      const locs = location._array
      for (let i = 0; i < locs.length && 3 * i < value.length; ++i) {
        const loc = locs[i]
        super.uniform3i(loc, value[3 * i], value[3 * i + 1], value[3 * i + 2])
      }
      return
    }
    this.uniform3i(location, value[0], value[1], value[2])
  }

  uniform4f (location, v0, v1, v2, v3) {
    if (!this._checkUniformValid(location, v0, 'uniform4f', 4, 'f')) return
    super.uniform4f(location._ | 0, v0, v1, v2, v3)
  }

  uniform4fv (location, value, srcOffset, srcLength) {
    value = this._getUniformData(value, srcOffset, srcLength, 'uniform4fv')
    if (!value) return
    if (!this._checkUniformValueValid(location, value, 'uniform4fv', 4, 'f')) return
    if (location._array) {
      const locs = location._array
      for (let i = 0; i < locs.length && 4 * i < value.length; ++i) {
        const loc = locs[i]
        super.uniform4f(loc, value[4 * i], value[4 * i + 1], value[4 * i + 2], value[4 * i + 3])
      }
      return
    }
    super.uniform4f(location._ | 0, value[0], value[1], value[2], value[3])
  }

  uniform4i (location, v0, v1, v2, v3) {
    if (!this._checkUniformValid(location, v0, 'uniform4i', 4, 'i')) return
    super.uniform4i(location._ | 0, v0, v1, v2, v3)
  }

  uniform4iv (location, value, srcOffset, srcLength) {
    value = this._getUniformData(value, srcOffset, srcLength, 'uniform4iv')
    if (!value) return
    if (!this._checkUniformValueValid(location, value, 'uniform4iv', 4, 'i')) return
    if (location._array) {
      const locs = location._array
      for (let i = 0; i < locs.length && 4 * i < value.length; ++i) {
        const loc = locs[i]
        super.uniform4i(loc, value[4 * i], value[4 * i + 1], value[4 * i + 2], value[4 * i + 3])
      }
      return
    }
    this.uniform4i(location, value[0], value[1], value[2], value[3])
  }

  uniformBlockBinding (program, uniformBlockIndex, uniformBlockBinding) {
    if (!checkNonNullObject(program)) {
      throw new TypeError('uniformBlockBinding(WebGLProgram, GLuint, GLuint)')
    }
    if (this._checkWrapper(program, WebGLProgram)) {
      uniformBlockIndex |= 0
      uniformBlockBinding |= 0
      return super.uniformBlockBinding(program._ | 0, uniformBlockIndex, uniformBlockBinding)
    }
  }

  _checkUniformMatrix (location, transpose, value, name, count) {
    if (!checkObject(location) ||
      typeof value !== 'object') {
      throw new TypeError(name + '(WebGLUniformLocation, Boolean, Array)')
    } else if ((transpose && !this._isWebGL2()) ||
      typeof value !== 'object' ||
      value === null ||
      !value.length ||
      value.length % (count * count) !== 0) {
      this.setError(this.INVALID_VALUE)
      return false
    }
    if (!location) {
      return false
    }
    if (!this._checkLocationActive(location)) {
      return false
    }

    if (value.length === count * count) {
      return true
    } else if (location._array) {
      return true
    }
    this.setError(this.INVALID_VALUE)
    return false
  }

  uniformMatrix2fv (location, transpose, value, srcOffset, srcLength) {
    value = this._getUniformData(value, srcOffset, srcLength, 'uniformMatrix2fv')
    if (!value) return
    if (!this._checkUniformMatrix(location, transpose, value, 'uniformMatrix2fv', 2)) return
    const data = new Float32Array(value)
    super.uniformMatrix2fv(
      location._ | 0,
      !!transpose,
      data)
  }

  uniformMatrix3fv (location, transpose, value, srcOffset, srcLength) {
    value = this._getUniformData(value, srcOffset, srcLength, 'uniformMatrix3fv')
    if (!value) return
    if (!this._checkUniformMatrix(location, transpose, value, 'uniformMatrix3fv', 3)) return
    const data = new Float32Array(value)
    super.uniformMatrix3fv(
      location._ | 0,
      !!transpose,
      data)
  }

  uniformMatrix4fv (location, transpose, value, srcOffset, srcLength) {
    value = this._getUniformData(value, srcOffset, srcLength, 'uniformMatrix4fv')
    if (!value) return
    if (!this._checkUniformMatrix(location, transpose, value, 'uniformMatrix4fv', 4)) return
    const data = new Float32Array(value)
    super.uniformMatrix4fv(
      location._ | 0,
      !!transpose,
      data)
  }

  vertexAttrib1f (index, v0) {
    index |= 0
    if (!this._checkVertexIndex(index)) return
    const data = this._vertexGlobalState._attribs[index]._data = new Float32Array(4)
    data[3] = 1
    data[1] = data[2] = 0
    data[0] = v0
    return super.vertexAttrib1f(index | 0, +v0)
  }

  vertexAttrib2f (index, v0, v1) {
    index |= 0
    if (!this._checkVertexIndex(index)) return
    const data = this._vertexGlobalState._attribs[index]._data = new Float32Array(4)
    data[3] = 1
    data[2] = 0
    data[1] = v1
    data[0] = v0
    return super.vertexAttrib2f(index | 0, +v0, +v1)
  }

  vertexAttrib3f (index, v0, v1, v2) {
    index |= 0
    if (!this._checkVertexIndex(index)) return
    const data = this._vertexGlobalState._attribs[index]._data = new Float32Array(4)
    data[3] = 1
    data[2] = v2
    data[1] = v1
    data[0] = v0
    return super.vertexAttrib3f(index | 0, +v0, +v1, +v2)
  }

  vertexAttrib4f (index, v0, v1, v2, v3) {
    index |= 0
    if (!this._checkVertexIndex(index)) return
    const data = this._vertexGlobalState._attribs[index]._data = new Float32Array(4)
    data[3] = v3
    data[2] = v2
    data[1] = v1
    data[0] = v0
    return super.vertexAttrib4f(index | 0, +v0, +v1, +v2, +v3)
  }

  vertexAttrib1fv (index, value) {
    index |= 0
    if (!this._checkVertexIndex(index)) return
    if (typeof value !== 'object' || value === null || value.length < 1) {
      this.setError(this.INVALID_VALUE)
      return
    }
    const data = this._vertexGlobalState._attribs[index]._data = new Float32Array(4)
    data[3] = 1
    data[2] = 0
    data[1] = 0
    data[0] = value[0]
    return super.vertexAttrib1f(index | 0, +value[0])
  }

  vertexAttrib2fv (index, value) {
    index |= 0
    if (!this._checkVertexIndex(index)) return
    if (typeof value !== 'object' || value === null || value.length < 2) {
      this.setError(this.INVALID_VALUE)
      return
    }
    const data = this._vertexGlobalState._attribs[index]._data = new Float32Array(4)
    data[3] = 1
    data[2] = 0
    data[1] = value[1]
    data[0] = value[0]
    return super.vertexAttrib2f(index | 0, +value[0], +value[1])
  }

  vertexAttrib3fv (index, value) {
    index |= 0
    if (!this._checkVertexIndex(index)) return
    if (typeof value !== 'object' || value === null || value.length < 3) {
      this.setError(this.INVALID_VALUE)
      return
    }
    const data = this._vertexGlobalState._attribs[index]._data = new Float32Array(4)
    data[3] = 1
    data[2] = value[2]
    data[1] = value[1]
    data[0] = value[0]
    return super.vertexAttrib3f(index | 0, +value[0], +value[1], +value[2])
  }

  vertexAttrib4fv (index, value) {
    index |= 0
    if (!this._checkVertexIndex(index)) return
    if (typeof value !== 'object' || value === null || value.length < 4) {
      this.setError(this.INVALID_VALUE)
      return
    }
    const data = this._vertexGlobalState._attribs[index]._data = new Float32Array(4)
    data[3] = value[3]
    data[2] = value[2]
    data[1] = value[1]
    data[0] = value[0]
    return super.vertexAttrib4f(index | 0, +value[0], +value[1], +value[2], +value[3])
  }

  _isWebGL2 () {
    return this.TEXTURE_2D_ARRAY !== undefined
  }

  // The longest uniform or attribute location this context takes.
  _maxLocationLength () {
    return this._isWebGL2() ? WEBGL2_MAX_LOCATION_LENGTH : WEBGL1_MAX_LOCATION_LENGTH
  }
}

// The classes of the contexts that createContext returns. They don't extend the native class, so wrapping a context doesn't create another native one.
// Like the browser's, they can't be constructed directly.
class WebGLRenderingContext {
  constructor () {
    throw new TypeError('Illegal constructor')
  }
}

class WebGL2RenderingContext {
  constructor () {
    throw new TypeError('Illegal constructor')
  }
}

// As in browsers, so Object.prototype.toString reports [object WebGLRenderingContext] and [object WebGL2RenderingContext].
for (const Context of [WebGLRenderingContext, WebGL2RenderingContext]) {
  Object.defineProperty(Context.prototype, Symbol.toStringTag, { value: Context.name, configurable: true })
}

// As in browsers, canvas is an accessor on the prototypes, which for...in finds. Unlike in browsers, assigning it replaces what it returns, for libraries that wrap a context in a canvas of their own, as node-canvas-webgl and gl-conformance's canvas do.
for (const Context of [WebGLRenderingContext, WebGL2RenderingContext]) {
  Object.defineProperty(Context.prototype, 'canvas', {
    get () {
      const ctx = unwrapContext(this)
      return ctx && ctx._canvas
    },
    set (value) {
      Object.defineProperty(this, 'canvas', { value, writable: true, enumerable: true, configurable: true })
    },
    enumerable: true,
    configurable: true
  })
}

// Make the gl consts available as static properties
for (const [key, value] of Object.entries(gl)) {
  if (typeof value !== 'number') {
    continue
  }
  Object.assign(WebGLRenderingContext, { [key]: value })
  Object.assign(WebGL2RenderingContext, { [key]: value })
}
Object.assign(WebGL2RenderingContext, NativeWebGL.webgl2Constants)

// As in browsers, the prototypes have the constants and the methods, so a method can be called on a context through its prototype, as Object.getPrototypeOf(gl).createTexture.call(gl). Each method finds the context that a wrapper from wrapContext stands for, and throws a TypeError for anything else, as browsers do for a call on the wrong object.
for (const [Context, methods, isWebGL2] of [[WebGLRenderingContext, webgl1Methods, false], [WebGL2RenderingContext, webgl1Methods.concat(webgl2OnlyMethods), true]]) {
  for (const [key, value] of Object.entries(Context)) {
    if (typeof value === 'number') {
      Object.defineProperty(Context.prototype, key, { value, enumerable: true })
    }
  }
  // A method headless-gl doesn't implement, such as drawingBufferStorage, stays missing, as wrapContext leaves it out, so code can test for it.
  for (const name of methods.filter(name => typeof WebGLRenderingContextHelper.prototype[name] === 'function')) {
    const method = {
      [name] () {
        const ctx = unwrapContext(this)
        if (!ctx || ctx._isWebGL2() !== isWebGL2) {
          throw new TypeError('Illegal invocation')
        }
        return ctx[name].apply(ctx, arguments)
      }
    }[name]
    Object.defineProperty(Context.prototype, name, { value: method, writable: true, enumerable: true, configurable: true })
  }
}

module.exports = { WebGLRenderingContext, WebGL2RenderingContext, WebGLRenderingContextHelper, wrapContext, unwrapContext, canvasContextMethod }
