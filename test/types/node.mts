// A Node project without the DOM types, importing gl as an ES module.
import createGL, { createCanvas, HeadlessCanvas, WebGLContextEvent, WebGLRenderingContext, WebGL2RenderingContext, WebGLProgram } from 'gl'
import type { CanvasOptions, ContextOptions, EXT_render_snorm, GLenum, PredefinedColorSpace, WebGLTexture, WEBGL_render_shared_exponent } from 'gl'

const gl = createGL(1, 1)
gl.clearColor(1, 0, 0, 1)
const texture: WebGLTexture | null = gl.createTexture()
const target: GLenum = gl.TEXTURE_2D
gl.bindTexture(target, texture)
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, { width: 1, height: 1, data: new Uint8Array(4) })
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, { width: 1, height: 1, data: new Uint8Array(4), colorSpace: 'display-p3' })
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, { width: 1, height: 1, data: new Float32Array(4), pixelFormat: 'rgba-float32' })
// @ts-expect-error An image's colorSpace is one of the color spaces Chrome ships.
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, { width: 1, height: 1, data: new Uint8Array(4), colorSpace: 'rec2020' })
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
const isProgram: boolean = gl.createProgram() instanceof WebGLProgram
gl.getExtension('STACKGL_resize_drawingbuffer').resize(2, 2)
const mirrorClamp: number | undefined = gl.getExtension('EXT_texture_mirror_clamp_to_edge')?.MIRROR_CLAMP_TO_EDGE_EXT
const depthClamp: number | undefined = gl.getExtension('EXT_depth_clamp')?.DEPTH_CLAMP_EXT
// @ts-expect-error getExtension returns null for unsupported extensions, including those the DOM types don't declare.
gl.getExtension('EXT_texture_mirror_clamp_to_edge').MIRROR_CLAMP_TO_EDGE_EXT

gl.unpackColorSpace = 'display-p3'
gl.drawingBufferColorSpace = 'srgb-linear'
const drawingBufferColorSpace: PredefinedColorSpace = gl.drawingBufferColorSpace
// @ts-expect-error The color spaces are the ones Chrome ships.
gl.drawingBufferColorSpace = 'rec2020'

gl.canvas.width = 2
gl.canvas.style.width = '2px'
const canvasHeight: number = gl.canvas.height
gl.canvas.addEventListener('webglcontextlost', (event) => event.preventDefault())
// @ts-expect-error The canvas has no DOM layout members.
gl.canvas.getBoundingClientRect()
// @ts-expect-error Or image exports.
gl.canvas.toDataURL()

const canvas: HeadlessCanvas = createCanvas(2, 2)
const fromCanvas: WebGL2RenderingContext | null = canvas.getContext('webgl2', { alpha: false })
const fromCanvas1: WebGLRenderingContext | null = canvas.getContext('experimental-webgl')
// @ts-expect-error getContext returns null when it can't create the context.
const notNull: WebGL2RenderingContext = canvas.getContext('webgl2')
canvas.addEventListener('webglcontextcreationerror', (event) => {
  const message: string = event.statusMessage
})
const isCanvas: boolean = canvas instanceof HeadlessCanvas
const event: WebGLContextEvent = new WebGLContextEvent('webglcontextcreationerror', { statusMessage: 'No GPU.' })
canvas.dispatchEvent(event)
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas)
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, gl.canvas)
// @ts-expect-error WebGL1 contexts have no WebGL2 methods.
gl.createVertexArray()

const gl2 = createGL(1, 1, { alpha: false }, { contextType: 'webgl2' })
// @ts-expect-error createWebGL2Context isn't a context attribute.
createGL(1, 1, { createWebGL2Context: true })
// @ts-expect-error contextType isn't a context attribute either.
createGL(1, 1, { contextType: 'webgl2' })
// @ts-expect-error contextType is only 'webgl' or 'webgl2'.
createGL(1, 1, {}, { contextType: 'experimental-webgl' })
const contextType: 'webgl' | 'webgl2' = Math.random() < 0.5 ? 'webgl' : 'webgl2'
const either: WebGLRenderingContext | WebGL2RenderingContext = createGL(1, 1, {}, { contextType })
// @ts-expect-error A context type that's only known at run time gives either version.
const notEither: WebGL2RenderingContext = createGL(1, 1, {}, { contextType })
const onSwiftShader: WebGL2RenderingContext = createGL(1, 1, {}, { contextType: 'webgl2', backend: 'swiftshader' })
const onMetal: WebGLRenderingContext = createGL(1, 1, {}, { backend: 'metal' })
// @ts-expect-error backend is one of the backends' names.
createGL(1, 1, {}, { backend: 'vulkan' })
const backend: createGL.Backend = 'auto'
const canvasOptions: CanvasOptions = { backend: 'opengl' }
const canvasOnOpenGL: HeadlessCanvas = createCanvas(1, 1, canvasOptions)
const contextOptions: ContextOptions = { contextType: 'webgl2', backend: 'swiftshader' }
const fromContextOptions: WebGLRenderingContext | WebGL2RenderingContext = createGL(1, 1, {}, contextOptions)
const constructedCanvas: HeadlessCanvas = new HeadlessCanvas(1, 1, { backend })
// @ts-expect-error contextType is createGL's option, not the canvas's.
createCanvas(1, 1, { contextType: 'webgl2' })
gl2.bindVertexArray(gl2.createVertexArray())
const provokingVertex = gl2.getExtension('WEBGL_provoking_vertex')
provokingVertex?.provokingVertexWEBGL(provokingVertex.FIRST_VERTEX_CONVENTION_WEBGL)
gl2.getExtension('OES_draw_buffers_indexed')?.colorMaskiOES(1, true, false, true, false)
const clipControl = gl.getExtension('EXT_clip_control')
clipControl?.clipControlEXT(clipControl.UPPER_LEFT_EXT, clipControl.ZERO_TO_ONE_EXT)
gl.getExtension('EXT_polygon_offset_clamp')?.polygonOffsetClampEXT(1, 1, 0.01)
const timerQuery = gl.getExtension('EXT_disjoint_timer_query')
if (timerQuery) {
  const query = timerQuery.createQueryEXT()
  timerQuery.beginQueryEXT(timerQuery.TIME_ELAPSED_EXT, query)
  timerQuery.endQueryEXT(timerQuery.TIME_ELAPSED_EXT)
  const elapsed: number | null = timerQuery.getQueryObjectEXT(query, timerQuery.QUERY_RESULT_EXT)
}
const timerQuery2 = gl2.getExtension('EXT_disjoint_timer_query_webgl2')
const timestampQuery = gl2.createQuery()
if (timerQuery2 && timestampQuery) {
  timerQuery2.queryCounterEXT(timestampQuery, timerQuery2.TIMESTAMP_EXT)
}
const blendFuncExtended = gl.getExtension('WEBGL_blend_func_extended')
if (blendFuncExtended) {
  gl.blendFunc(blendFuncExtended.SRC1_COLOR_WEBGL, blendFuncExtended.ONE_MINUS_SRC1_COLOR_WEBGL)
}
const polygonMode = gl.getExtension('WEBGL_polygon_mode')
polygonMode?.polygonModeWEBGL(gl.FRONT_AND_BACK, polygonMode.LINE_WEBGL)
const clipCullDistance = gl2.getExtension('WEBGL_clip_cull_distance')
if (clipCullDistance) {
  gl2.enable(clipCullDistance.CLIP_DISTANCE0_WEBGL)
}
const norm16 = gl2.getExtension('EXT_texture_norm16')
if (norm16) {
  gl2.texImage2D(gl2.TEXTURE_2D, 0, norm16.R16_EXT, 1, 1, 0, gl2.RED, gl2.UNSIGNED_SHORT, new Uint16Array(1))
}
const renderSharedExponent: WEBGL_render_shared_exponent | null = gl2.getExtension('WEBGL_render_shared_exponent')
const renderSnorm: EXT_render_snorm | null = gl2.getExtension('EXT_render_snorm')
const stencilTexturing = gl2.getExtension('WEBGL_stencil_texturing')
if (stencilTexturing) {
  gl2.texParameteri(gl2.TEXTURE_2D, stencilTexturing.DEPTH_STENCIL_TEXTURE_MODE_WEBGL, stencilTexturing.STENCIL_INDEX_WEBGL)
}
const texture3D: number = WebGL2RenderingContext.TEXTURE_3D
const textureCube: number = WebGLRenderingContext.TEXTURE_CUBE_MAP
// @ts-expect-error The classes have the constants but not the methods.
WebGLRenderingContext.clearColor(1, 0, 0, 1)

const unknownContext: unknown = gl2
if (unknownContext instanceof WebGL2RenderingContext) {
  unknownContext.texStorage3D(texture3D, 1, unknownContext.RGBA8, 1, 1, 1)
}

// @ts-expect-error The DOM types aren't part of the project.
document.title

gl.getExtension('STACKGL_destroy_context').destroy()
gl2.getExtension('STACKGL_destroy_context').destroy()

export { textureCube, mirrorClamp, depthClamp, drawingBufferColorSpace, either, onSwiftShader, onMetal, canvasOnOpenGL, constructedCanvas, fromContextOptions }
