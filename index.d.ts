// headless-gl declares its own WebGL types, so projects don't need TypeScript's DOM types. Its contexts' canvas is a ContextCanvas, and texture uploads take a TexImageSource as declared below instead of DOM elements.
// To use a context where the DOM's WebGLRenderingContext is expected, cast it with `gl as WebGLRenderingContext`, or retype every context through CustomContextTypes. unpackColorSpace is optional, though contexts always have it, so that the cast works with TypeScript before 5.8 too, whose DOM types don't have it.
import type * as WebGL from './webgl';

declare namespace createContext {
  // The WebGL declarations, copied from TypeScript's DOM types into webgl.d.ts by scripts/webgl-types.js, which checks that this list is complete.
  type ANGLE_instanced_arrays = WebGL.ANGLE_instanced_arrays;
  type AllowSharedBufferSource = WebGL.AllowSharedBufferSource;
  type EXT_blend_minmax = WebGL.EXT_blend_minmax;
  type EXT_color_buffer_float = WebGL.EXT_color_buffer_float;
  type EXT_color_buffer_half_float = WebGL.EXT_color_buffer_half_float;
  type EXT_float_blend = WebGL.EXT_float_blend;
  type EXT_frag_depth = WebGL.EXT_frag_depth;
  type EXT_sRGB = WebGL.EXT_sRGB;
  type EXT_shader_texture_lod = WebGL.EXT_shader_texture_lod;
  type EXT_texture_compression_bptc = WebGL.EXT_texture_compression_bptc;
  type EXT_texture_compression_rgtc = WebGL.EXT_texture_compression_rgtc;
  type EXT_texture_filter_anisotropic = WebGL.EXT_texture_filter_anisotropic;
  type Float32List = WebGL.Float32List;
  type GLbitfield = WebGL.GLbitfield;
  type GLboolean = WebGL.GLboolean;
  type GLclampf = WebGL.GLclampf;
  type GLenum = WebGL.GLenum;
  type GLfloat = WebGL.GLfloat;
  type GLint = WebGL.GLint;
  type GLint64 = WebGL.GLint64;
  type GLintptr = WebGL.GLintptr;
  type GLsizei = WebGL.GLsizei;
  type GLsizeiptr = WebGL.GLsizeiptr;
  type GLuint = WebGL.GLuint;
  type GLuint64 = WebGL.GLuint64;
  type HeadlessWebGL2RenderingContext = WebGL.HeadlessWebGL2RenderingContext;
  type HeadlessWebGLRenderingContext = WebGL.HeadlessWebGLRenderingContext;
  type Int32List = WebGL.Int32List;
  type KHR_parallel_shader_compile = WebGL.KHR_parallel_shader_compile;
  type OES_element_index_uint = WebGL.OES_element_index_uint;
  type OES_fbo_render_mipmap = WebGL.OES_fbo_render_mipmap;
  type OES_standard_derivatives = WebGL.OES_standard_derivatives;
  type OES_texture_float = WebGL.OES_texture_float;
  type OES_texture_float_linear = WebGL.OES_texture_float_linear;
  type OES_texture_half_float = WebGL.OES_texture_half_float;
  type OES_texture_half_float_linear = WebGL.OES_texture_half_float_linear;
  type OES_vertex_array_object = WebGL.OES_vertex_array_object;
  type OVR_multiview2 = WebGL.OVR_multiview2;
  type Uint32List = WebGL.Uint32List;
  type WEBGL_color_buffer_float = WebGL.WEBGL_color_buffer_float;
  type WEBGL_compressed_texture_astc = WebGL.WEBGL_compressed_texture_astc;
  type WEBGL_compressed_texture_etc = WebGL.WEBGL_compressed_texture_etc;
  type WEBGL_compressed_texture_etc1 = WebGL.WEBGL_compressed_texture_etc1;
  type WEBGL_compressed_texture_pvrtc = WebGL.WEBGL_compressed_texture_pvrtc;
  type WEBGL_compressed_texture_s3tc = WebGL.WEBGL_compressed_texture_s3tc;
  type WEBGL_compressed_texture_s3tc_srgb = WebGL.WEBGL_compressed_texture_s3tc_srgb;
  type WEBGL_debug_renderer_info = WebGL.WEBGL_debug_renderer_info;
  type WEBGL_debug_shaders = WebGL.WEBGL_debug_shaders;
  type WEBGL_depth_texture = WebGL.WEBGL_depth_texture;
  type WEBGL_draw_buffers = WebGL.WEBGL_draw_buffers;
  type WEBGL_lose_context = WebGL.WEBGL_lose_context;
  type WEBGL_multi_draw = WebGL.WEBGL_multi_draw;
  type WebGL2RenderingContextBase = WebGL.WebGL2RenderingContextBase;
  type WebGL2RenderingContextConstants = WebGL.WebGL2RenderingContextConstants;
  type WebGL2RenderingContextOverloads = WebGL.WebGL2RenderingContextOverloads;
  type WebGLActiveInfo = WebGL.WebGLActiveInfo;
  type WebGLBuffer = WebGL.WebGLBuffer;
  type WebGLContextAttributes = WebGL.WebGLContextAttributes;
  type WebGLFramebuffer = WebGL.WebGLFramebuffer;
  type WebGLPowerPreference = WebGL.WebGLPowerPreference;
  type WebGLProgram = WebGL.WebGLProgram;
  type WebGLQuery = WebGL.WebGLQuery;
  type WebGLRenderbuffer = WebGL.WebGLRenderbuffer;
  type WebGLRenderingContextBase = WebGL.WebGLRenderingContextBase;
  type WebGLRenderingContextConstants = WebGL.WebGLRenderingContextConstants;
  type WebGLRenderingContextOverloads = WebGL.WebGLRenderingContextOverloads;
  type WebGLSampler = WebGL.WebGLSampler;
  type WebGLShader = WebGL.WebGLShader;
  type WebGLShaderPrecisionFormat = WebGL.WebGLShaderPrecisionFormat;
  type WebGLSync = WebGL.WebGLSync;
  type WebGLTexture = WebGL.WebGLTexture;
  type WebGLTransformFeedback = WebGL.WebGLTransformFeedback;
  type WebGLUniformLocation = WebGL.WebGLUniformLocation;
  type WebGLVertexArrayObject = WebGL.WebGLVertexArrayObject;
  type WebGLVertexArrayObjectOES = WebGL.WebGLVertexArrayObjectOES;

  /**
   * The color spaces of drawingBufferColorSpace and unpackColorSpace: the HTML spec's, which Chrome ships. TypeScript's DOM types don't have the linear ones yet.
   */
  type PredefinedColorSpace = "display-p3" | "display-p3-linear" | "srgb" | "srgb-linear";

  /**
   * What texImage2D, texSubImage2D and texSubImage3D accept in place of a typed array: an object with pixel data, like ImageData, an object with a 2D context, like a node-canvas Canvas, or a HeadlessCanvas, whose drawing buffer is taken as an image. Another library's canvas whose getContext returns a headless-gl context also works, once its getContext('2d') returns null.
   * Pixel data in a Uint8Array or Uint8ClampedArray is taken to be RGBA with 8 bits per channel, and converted to the upload's format and type as browsers convert images, as is float ImageData, whose pixelFormat is 'rgba-float16' or 'rgba-float32'. Pixel data in other typed arrays is uploaded as it is.
   */
  type TexImageSource = TexImageData | TexImageCanvas | ContextCanvas;

  interface TexImageData {
    readonly width: number;
    readonly height: number;
    readonly data: ArrayBufferView;
    /**
     * The color space of the pixels, as ImageData gives it. Pixels without one are taken to be sRGB.
     */
    readonly colorSpace?: PredefinedColorSpace;
    /**
     * As ImageData gives it: with 'rgba-float16' or 'rgba-float32', the pixels are floats from 0 to 1.
     */
    readonly pixelFormat?: "rgba-unorm8" | "rgba-float16" | "rgba-float32";
  }

  interface TexImageCanvas {
    readonly width: number;
    readonly height: number;
    getContext(contextId: "2d"): { getImageData(sx: number, sy: number, sw: number, sh: number): TexImageData } | null;
  }

  /**
   * An event, as the DOM's or Node's types declare it, or the members every event has when the project has neither.
   */
  type CanvasEvent = typeof globalThis extends { Event: { prototype: infer E } } ? E : {
    readonly type: string;
    readonly defaultPrevented: boolean;
    preventDefault(): void;
  };

  type CanvasEventListener = ((event: CanvasEvent) => void) | { handleEvent(event: CanvasEvent): void };

  /**
   * The event a canvas fires when getContext can't create a context, as browsers' WebGLContextEvent. Its statusMessage gives the reason.
   */
  type WebGLContextEvent = CanvasEvent & { readonly statusMessage: string };

  type WebGLContextEventListener = ((event: WebGLContextEvent) => void) | { handleEvent(event: WebGLContextEvent): void };

  interface WebGLContextEventInit {
    bubbles?: boolean;
    cancelable?: boolean;
    composed?: boolean;
    statusMessage?: string;
  }

  const WebGLContextEvent: {
    readonly prototype: WebGLContextEvent;
    new(type: string, eventInit?: WebGLContextEventInit): WebGLContextEvent;
  };

  /**
   * An AbortSignal, as the DOM's or Node's types declare it, or the member every signal has when the project has neither.
   */
  type CanvasAbortSignal = typeof globalThis extends { AbortSignal: { prototype: infer S } } ? S : { readonly aborted: boolean };

  /**
   * [Symbol.dispose], when the project's types declare Symbol.dispose, as TypeScript's esnext.disposable library and Node's types do.
   */
  type CanvasDisposal = SymbolConstructor extends { readonly dispose: infer D extends symbol } ? { [K in D]: () => void } : {};

  type CanvasEventListenerOptions = boolean | { capture?: boolean; once?: boolean; passive?: boolean; signal?: CanvasAbortSignal };

  /**
   * A context's canvas, as `gl.canvas` types it. It's a HeadlessCanvas, typed without [Symbol.dispose], which a DOM `<canvas>` doesn't have, so that contexts can still be cast to the DOM's context types. Cast it to HeadlessCanvas to call [Symbol.dispose]. It's an EventTarget.
   */
  interface ContextCanvas {
    /**
     * Setting it resizes the context's drawing buffer and clears it, even when the width doesn't change, as in browsers. A canvas 0 wide has a drawing buffer 1 wide.
     * @throws {TypeError} when set to something that converts to NaN, an infinite number, a negative number, or a number above `Number.MAX_SAFE_INTEGER`, as on an OffscreenCanvas. Fractions are truncated.
     */
    width: number;
    /**
     * Setting it resizes the context's drawing buffer and clears it, even when the height doesn't change, as in browsers. A canvas 0 high has a drawing buffer 1 high.
     * @throws {TypeError} when set to something that converts to NaN, an infinite number, a negative number, or a number above `Number.MAX_SAFE_INTEGER`, as on an OffscreenCanvas. Fractions are truncated.
     */
    height: number;
    /**
     * An object that nothing reads, for code that styles a canvas as it resizes it, as three.js's setSize does. It keeps whatever is set on it, but is typed with only the width and height that three.js sets, since a DOM CSSStyleDeclaration can't be cast to a type with an index signature.
     */
    readonly style: { width?: string; height?: string };
    /**
     * Creates the canvas's context the first time, as a `<canvas>` does: `'webgl'` and the legacy `'experimental-webgl'` give a WebGL1 context, and `'webgl2'` a WebGL2 one. Later calls return that context, or null for the other version, and only the first call's attributes count. Other ids give null.
     * When the context can't be created, it fires `webglcontextcreationerror` with the reason in its `statusMessage`, and returns null.
     * @throws {TypeError} for an invalid powerPreference.
     */
    getContext(contextId: "webgl" | "experimental-webgl", contextAttributes?: ContextAttributes): WebGLRenderingContext | null;
    getContext(contextId: "webgl2", contextAttributes?: ContextAttributes): WebGL2RenderingContext | null;
    getContext(contextId: string, contextAttributes?: ContextAttributes): WebGLRenderingContext | WebGL2RenderingContext | null;
    addEventListener(type: "webglcontextcreationerror" | "webglcontextlost" | "webglcontextrestored", listener: WebGLContextEventListener | null, options?: CanvasEventListenerOptions): void;
    addEventListener(type: string, listener: CanvasEventListener | null, options?: CanvasEventListenerOptions): void;
    removeEventListener(type: "webglcontextcreationerror" | "webglcontextlost" | "webglcontextrestored", listener: WebGLContextEventListener | null, options?: boolean | { capture?: boolean }): void;
    removeEventListener(type: string, listener: CanvasEventListener | null, options?: boolean | { capture?: boolean }): void;
    dispatchEvent(event: CanvasEvent): boolean;
  }

  /**
   * A canvas for a WebGL context, from createCanvas. Contexts' canvases are HeadlessCanvases too.
   * Its [Symbol.dispose] destroys its context, so `using canvas = createCanvas(width, height)` frees the context when the block ends.
   */
  interface HeadlessCanvas extends ContextCanvas, CanvasDisposal {}

  /**
   * The class of canvases, for instanceof checks. Constructing one is the same as calling createCanvas.
   */
  const HeadlessCanvas: {
    readonly prototype: HeadlessCanvas;
    /**
     * @throws {TypeError} if `width` or `height` converts to NaN, an infinite number, a negative number, or a number above `Number.MAX_SAFE_INTEGER`, or if `options.backend`, or `HEADLESS_GL_BACKEND` when it's undefined, isn't a backend.
     */
    new(width: number, height: number, options?: CanvasOptions): HeadlessCanvas;
  };

  /**
   * Creates a canvas without a context, which its getContext creates, as on an OffscreenCanvas.
   * @throws {TypeError} if `width` or `height` converts to NaN, an infinite number, a negative number, or a number above `Number.MAX_SAFE_INTEGER`, or if `options.backend`, or `HEADLESS_GL_BACKEND` when it's undefined, isn't a backend.
   */
  function createCanvas(width: number, height: number, options?: CanvasOptions): HeadlessCanvas;

  interface STACKGL_destroy_context {
    destroy(): void;
  }

  interface STACKGL_resize_drawingbuffer {
    resize(width: GLint, height: GLint): void;
  }

  interface StackGLExtension {
    getExtension(extensionName: "STACKGL_destroy_context"): STACKGL_destroy_context;
    getExtension(extensionName: "STACKGL_resize_drawingbuffer"): STACKGL_resize_drawingbuffer;
  }

  interface EXT_depth_clamp {
    readonly DEPTH_CLAMP_EXT: 0x864F;
  }

  interface EXT_texture_mirror_clamp_to_edge {
    readonly MIRROR_CLAMP_TO_EDGE_EXT: 0x8743;
  }

  interface WEBGL_provoking_vertex {
    readonly FIRST_VERTEX_CONVENTION_WEBGL: 0x8E4D;
    readonly LAST_VERTEX_CONVENTION_WEBGL: 0x8E4E;
    readonly PROVOKING_VERTEX_WEBGL: 0x8E4F;
    provokingVertexWEBGL(provokeMode: GLenum): void;
  }

  interface OES_draw_buffers_indexed {
    blendEquationSeparateiOES(buf: GLuint, modeRGB: GLenum, modeAlpha: GLenum): void;
    blendEquationiOES(buf: GLuint, mode: GLenum): void;
    blendFuncSeparateiOES(buf: GLuint, srcRGB: GLenum, dstRGB: GLenum, srcAlpha: GLenum, dstAlpha: GLenum): void;
    blendFunciOES(buf: GLuint, src: GLenum, dst: GLenum): void;
    colorMaskiOES(buf: GLuint, r: GLboolean, g: GLboolean, b: GLboolean, a: GLboolean): void;
    disableiOES(target: GLenum, index: GLuint): void;
    enableiOES(target: GLenum, index: GLuint): void;
  }

  interface EXT_clip_control {
    readonly LOWER_LEFT_EXT: 0x8CA1;
    readonly UPPER_LEFT_EXT: 0x8CA2;
    readonly NEGATIVE_ONE_TO_ONE_EXT: 0x935E;
    readonly ZERO_TO_ONE_EXT: 0x935F;
    readonly CLIP_ORIGIN_EXT: 0x935C;
    readonly CLIP_DEPTH_MODE_EXT: 0x935D;
    clipControlEXT(origin: GLenum, depth: GLenum): void;
  }

  interface WEBGL_clip_cull_distance {
    readonly MAX_CLIP_DISTANCES_WEBGL: 0x0D32;
    readonly MAX_CULL_DISTANCES_WEBGL: 0x82F9;
    readonly MAX_COMBINED_CLIP_AND_CULL_DISTANCES_WEBGL: 0x82FA;
    readonly CLIP_DISTANCE0_WEBGL: 0x3000;
    readonly CLIP_DISTANCE1_WEBGL: 0x3001;
    readonly CLIP_DISTANCE2_WEBGL: 0x3002;
    readonly CLIP_DISTANCE3_WEBGL: 0x3003;
    readonly CLIP_DISTANCE4_WEBGL: 0x3004;
    readonly CLIP_DISTANCE5_WEBGL: 0x3005;
    readonly CLIP_DISTANCE6_WEBGL: 0x3006;
    readonly CLIP_DISTANCE7_WEBGL: 0x3007;
  }

  interface EXT_texture_norm16 {
    readonly R16_EXT: 0x822A;
    readonly RG16_EXT: 0x822C;
    readonly RGB16_EXT: 0x8054;
    readonly RGBA16_EXT: 0x805B;
    readonly R16_SNORM_EXT: 0x8F98;
    readonly RG16_SNORM_EXT: 0x8F99;
    readonly RGB16_SNORM_EXT: 0x8F9A;
    readonly RGBA16_SNORM_EXT: 0x8F9B;
  }

  interface EXT_polygon_offset_clamp {
    readonly POLYGON_OFFSET_CLAMP_EXT: 0x8E1B;
    polygonOffsetClampEXT(factor: GLfloat, units: GLfloat, clamp: GLfloat): void;
  }

  interface WEBGL_stencil_texturing {
    readonly DEPTH_STENCIL_TEXTURE_MODE_WEBGL: 0x90EA;
    readonly STENCIL_INDEX_WEBGL: 0x1901;
  }

  interface WEBGL_polygon_mode {
    readonly POLYGON_MODE_WEBGL: 0x0B40;
    readonly POLYGON_OFFSET_LINE_WEBGL: 0x2A02;
    readonly LINE_WEBGL: 0x1B01;
    readonly FILL_WEBGL: 0x1B02;
    polygonModeWEBGL(face: GLenum, mode: GLenum): void;
  }

  interface WEBGL_render_shared_exponent {}

  interface EXT_render_snorm {}

  interface EXT_conservative_depth {}

  interface NV_shader_noperspective_interpolation {}

  interface OES_sample_variables {}

  interface OES_shader_multisample_interpolation {
    readonly MIN_FRAGMENT_INTERPOLATION_OFFSET_OES: 0x8E5B;
    readonly MAX_FRAGMENT_INTERPOLATION_OFFSET_OES: 0x8E5C;
    readonly FRAGMENT_INTERPOLATION_OFFSET_BITS_OES: 0x8E5D;
  }

  interface WEBGL_blend_func_extended {
    readonly SRC1_COLOR_WEBGL: 0x88F9;
    readonly SRC1_ALPHA_WEBGL: 0x8589;
    readonly ONE_MINUS_SRC1_COLOR_WEBGL: 0x88FA;
    readonly ONE_MINUS_SRC1_ALPHA_WEBGL: 0x88FB;
    readonly MAX_DUAL_SOURCE_DRAW_BUFFERS_WEBGL: 0x88FC;
  }

  /**
   * A query object of EXT_disjoint_timer_query, which only its createQueryEXT makes.
   */
  interface WebGLTimerQueryEXT {}

  interface EXT_disjoint_timer_query {
    readonly QUERY_COUNTER_BITS_EXT: 0x8864;
    readonly CURRENT_QUERY_EXT: 0x8865;
    readonly QUERY_RESULT_EXT: 0x8866;
    readonly QUERY_RESULT_AVAILABLE_EXT: 0x8867;
    readonly TIME_ELAPSED_EXT: 0x88BF;
    readonly TIMESTAMP_EXT: 0x8E28;
    readonly GPU_DISJOINT_EXT: 0x8FBB;
    createQueryEXT(): WebGLTimerQueryEXT;
    deleteQueryEXT(query: WebGLTimerQueryEXT | null): void;
    isQueryEXT(query: WebGLTimerQueryEXT | null): boolean;
    beginQueryEXT(target: GLenum, query: WebGLTimerQueryEXT): void;
    endQueryEXT(target: GLenum): void;
    queryCounterEXT(query: WebGLTimerQueryEXT, target: GLenum): void;
    getQueryEXT(target: GLenum, pname: GLenum): any;
    getQueryObjectEXT(query: WebGLTimerQueryEXT, pname: GLenum): any;
  }

  interface EXT_disjoint_timer_query_webgl2 {
    readonly QUERY_COUNTER_BITS_EXT: 0x8864;
    readonly TIME_ELAPSED_EXT: 0x88BF;
    readonly TIMESTAMP_EXT: 0x8E28;
    readonly GPU_DISJOINT_EXT: 0x8FBB;
    queryCounterEXT(query: WebGLQuery, target: GLenum): void;
  }

  /**
   * getExtension for the extensions headless-gl supports that TypeScript's DOM types don't declare yet.
   */
  interface SupplementalExtensions {
    getExtension(extensionName: "EXT_depth_clamp"): EXT_depth_clamp | null;
    getExtension(extensionName: "EXT_texture_mirror_clamp_to_edge"): EXT_texture_mirror_clamp_to_edge | null;
    getExtension(extensionName: "WEBGL_provoking_vertex"): WEBGL_provoking_vertex | null;
    getExtension(extensionName: "OES_draw_buffers_indexed"): OES_draw_buffers_indexed | null;
    getExtension(extensionName: "EXT_clip_control"): EXT_clip_control | null;
    getExtension(extensionName: "WEBGL_clip_cull_distance"): WEBGL_clip_cull_distance | null;
    getExtension(extensionName: "EXT_texture_norm16"): EXT_texture_norm16 | null;
    getExtension(extensionName: "EXT_polygon_offset_clamp"): EXT_polygon_offset_clamp | null;
    getExtension(extensionName: "WEBGL_stencil_texturing"): WEBGL_stencil_texturing | null;
    getExtension(extensionName: "WEBGL_polygon_mode"): WEBGL_polygon_mode | null;
    getExtension(extensionName: "WEBGL_render_shared_exponent"): WEBGL_render_shared_exponent | null;
    getExtension(extensionName: "EXT_render_snorm"): EXT_render_snorm | null;
    getExtension(extensionName: "EXT_conservative_depth"): EXT_conservative_depth | null;
    getExtension(extensionName: "NV_shader_noperspective_interpolation"): NV_shader_noperspective_interpolation | null;
    getExtension(extensionName: "OES_sample_variables"): OES_sample_variables | null;
    getExtension(extensionName: "OES_shader_multisample_interpolation"): OES_shader_multisample_interpolation | null;
    getExtension(extensionName: "WEBGL_blend_func_extended"): WEBGL_blend_func_extended | null;
    getExtension(extensionName: "EXT_disjoint_timer_query"): EXT_disjoint_timer_query | null;
    getExtension(extensionName: "EXT_disjoint_timer_query_webgl2"): EXT_disjoint_timer_query_webgl2 | null;
  }

  /**
   * Add WebGLRenderingContext and WebGL2RenderingContext properties to this interface to retype every context that createContext returns, for example as the DOM's types:
   *
   * ```ts
   * declare module 'gl' {
   *   interface CustomContextTypes {
   *     WebGLRenderingContext: globalThis.WebGLRenderingContext;
   *     WebGL2RenderingContext: globalThis.WebGL2RenderingContext;
   *   }
   * }
   * ```
   */
  interface CustomContextTypes {}

  type WebGLRenderingContext = (CustomContextTypes extends { WebGLRenderingContext: infer T } ? T : HeadlessWebGLRenderingContext) & StackGLExtension & SupplementalExtensions;

  type WebGL2RenderingContext = (CustomContextTypes extends { WebGL2RenderingContext: infer T } ? T : HeadlessWebGL2RenderingContext) & StackGLExtension & SupplementalExtensions;

  /**
   * The class of WebGL1 contexts, for instanceof checks. It can't be constructed directly.
   */
  const WebGLRenderingContext: WebGLRenderingContextConstants & {
    readonly prototype: WebGLRenderingContext;
    new(): never;
  };

  /**
   * The class of WebGL2 contexts, for instanceof checks. It can't be constructed directly.
   */
  const WebGL2RenderingContext: WebGL2RenderingContextConstants & {
    readonly prototype: WebGL2RenderingContext;
    new(): never;
  };

  // The classes of the objects contexts return, for instanceof checks. They can't be constructed directly.
  const WebGLActiveInfo: { readonly prototype: WebGLActiveInfo; new(): never };
  const WebGLBuffer: { readonly prototype: WebGLBuffer; new(): never };
  const WebGLFramebuffer: { readonly prototype: WebGLFramebuffer; new(): never };
  const WebGLProgram: { readonly prototype: WebGLProgram; new(): never };
  const WebGLQuery: { readonly prototype: WebGLQuery; new(): never };
  const WebGLRenderbuffer: { readonly prototype: WebGLRenderbuffer; new(): never };
  const WebGLSampler: { readonly prototype: WebGLSampler; new(): never };
  const WebGLShader: { readonly prototype: WebGLShader; new(): never };
  const WebGLShaderPrecisionFormat: { readonly prototype: WebGLShaderPrecisionFormat; new(): never };
  const WebGLSync: { readonly prototype: WebGLSync; new(): never };
  const WebGLTexture: { readonly prototype: WebGLTexture; new(): never };
  const WebGLTransformFeedback: { readonly prototype: WebGLTransformFeedback; new(): never };
  const WebGLUniformLocation: { readonly prototype: WebGLUniformLocation; new(): never };
  const WebGLVertexArrayObject: { readonly prototype: WebGLVertexArrayObject; new(): never };

  /**
   * The WebGL context attributes. Only alpha, depth, stencil, antialias, premultipliedAlpha, and failIfMajorPerformanceCaveat have an effect, and powerPreference with Metal, where 'high-performance' asks for a discrete GPU, in beta. The others are only reported by getContextAttributes. antialias, which is on by default as in browsers, multisamples the drawing buffer, with up to 4 samples, which makes drawing into it slower, most of all on the CPU. Set it to false where smooth edges don't matter, or for pixels that match exactly from backend to backend. premultipliedAlpha says whether uploading the context's canvas as a texture takes the drawing buffer's colors to be premultiplied by alpha. failIfMajorPerformanceCaveat makes creating the context fail when it would render on the CPU, with Mesa's llvmpipe, SwiftShader, Windows's WARP, or Apple's software renderer, and 'auto' then skips the backends that would. Nothing composites the drawing buffer in Node, so it's always preserved whatever preserveDrawingBuffer is.
   */
  type ContextAttributes = WebGLContextAttributes;

  /**
   * The ANGLE backend that renders a context:
   * - `'auto'` tries this OS's own backends, then SwiftShader where this build includes it: Metal then OpenGL on macOS, OpenGL (when `DISPLAY` is set and OpenGL works there) then SwiftShader on Linux, and Direct3D 11 on Windows.
   * - `'opengl'` is the system's OpenGL, which needs an X server on Linux. `'metal'` is macOS's Metal, and `'d3d11'` is Windows's Direct3D 11.
   * - `'swiftshader'` renders on the CPU with SwiftShader, with no window system or GPU. Linux builds include it.
   * - `'opengles'` is the system's OpenGL ES through EGL, on Linux with Mesa, with no X server: on a GPU that Mesa drives, or else on the CPU with llvmpipe. It's in beta, and `'auto'` never chooses it.
   * The renderer string, from WEBGL_debug_renderer_info's UNMASKED_RENDERER_WEBGL, shows which one a context got.
   */
  type Backend = 'auto' | 'opengl' | 'metal' | 'd3d11' | 'swiftshader' | 'opengles';

  /**
   * How to create a canvas's context, apart from its attributes.
   */
  interface CanvasOptions {
    /**
     * The ANGLE backend for the context. When it's undefined, the `HEADLESS_GL_BACKEND` environment variable chooses, as it is when the canvas is created, and `'auto'` when that's unset or empty. A backend that can't work here makes context creation fail.
     */
    backend?: Backend;
  }

  /**
   * How createGL creates the context, apart from its attributes: the type of context and its backend.
   */
  interface ContextOptions extends CanvasOptions {
    /**
     * The type of context to create, as `getContext` takes it: `'webgl'`, the default, for WebGL1, or `'webgl2'` for WebGL2.
     */
    contextType?: 'webgl' | 'webgl2';
  }
}

/**
 * @throws {Error} with the code `HEADLESS_GL_CONTEXT_CREATION_FAILED` if the context can't be created, for example when the ANGLE libraries can't be loaded or the backend can't work here.
 * @throws {RangeError} if `width` or `height` is less than 1.
 * @throws {TypeError} if `options.contextType` isn't `'webgl'` or `'webgl2'`, or if `options.backend`, or `HEADLESS_GL_BACKEND` when it's undefined, isn't a backend.
 */
declare function createContext(
  width: number,
  height: number,
  contextAttributes?: createContext.ContextAttributes,
  options?: createContext.ContextOptions & { contextType?: 'webgl' },
): createContext.WebGLRenderingContext;

/**
 * @throws {Error} with the code `HEADLESS_GL_CONTEXT_CREATION_FAILED` if the context can't be created, for example when the ANGLE libraries can't be loaded or the backend can't work here.
 * @throws {RangeError} if `width` or `height` is less than 1.
 * @throws {TypeError} if `options.contextType` isn't `'webgl'` or `'webgl2'`, or if `options.backend`, or `HEADLESS_GL_BACKEND` when it's undefined, isn't a backend.
 */
declare function createContext(
  width: number,
  height: number,
  contextAttributes: createContext.ContextAttributes | undefined,
  options: createContext.ContextOptions & { contextType: 'webgl2' }
): createContext.WebGL2RenderingContext;

/**
 * @throws {Error} with the code `HEADLESS_GL_CONTEXT_CREATION_FAILED` if the context can't be created, for example when the ANGLE libraries can't be loaded or the backend can't work here.
 * @throws {RangeError} if `width` or `height` is less than 1.
 * @throws {TypeError} if `options.contextType` isn't `'webgl'` or `'webgl2'`, or if `options.backend`, or `HEADLESS_GL_BACKEND` when it's undefined, isn't a backend.
 */
declare function createContext(
  width: number,
  height: number,
  contextAttributes?: createContext.ContextAttributes,
  options?: createContext.ContextOptions
): createContext.WebGLRenderingContext | createContext.WebGL2RenderingContext;

export = createContext;
