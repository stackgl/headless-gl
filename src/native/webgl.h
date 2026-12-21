#ifndef WEBGL_H_
#define WEBGL_H_

#include <algorithm>
#include <map>
#include <set>
#include <string>
#include <utility>
#include <vector>

#include "nan.h"
#include <node.h>
#include <v8.h>

#define EGL_EGL_PROTOTYPES 0
#define GL_GLES_PROTOTYPES 0

#include "SharedLibrary.h"
#include "angle-loader/egl_loader.h"
#include "angle-loader/gles_loader.h"

enum GLObjectType {
  GLOBJECT_TYPE_BUFFER,
  GLOBJECT_TYPE_FRAMEBUFFER,
  GLOBJECT_TYPE_PROGRAM,
  GLOBJECT_TYPE_RENDERBUFFER,
  GLOBJECT_TYPE_SHADER,
  GLOBJECT_TYPE_TEXTURE,
  GLOBJECT_TYPE_VERTEX_ARRAY,
};

enum GLContextState {
  GLCONTEXT_STATE_INIT,
  GLCONTEXT_STATE_OK,
  GLCONTEXT_STATE_DESTROY,
  GLCONTEXT_STATE_ERROR,
  // The context's device was lost, as after a GPU reset on Direct3D 11 or Vulkan, so ANGLE won't make it current, or its display was terminated to recover from that. Its calls run with no context current, which makes them do nothing, as calls to a context that ANGLE has lost do.
  GLCONTEXT_STATE_LOST
};

bool CaseInsensitiveCompare(const std::string &a, const std::string &b);

using GLObjectReference = std::pair<GLuint, GLObjectType>;
using WebGLToANGLEExtensionsMap =
    std::map<std::string, std::vector<std::string>, decltype(&CaseInsensitiveCompare)>;

struct WebGLRenderingContext : public node::ObjectWrap {

  // The EGL display for each backend initialized so far, keyed by the backend's name, with "" for ANGLE's default display. Contexts on the same backend share a display, and DisposeAll terminates them all.
  static std::map<std::string, EGLDisplay> DISPLAYS;

  // The underlying OpenGL context, and the display it was created on, with the key DISPLAYS has it under.
  EGLDisplay display;
  std::string displayKey;
  EGLContext context;
  EGLConfig config;
  EGLSurface surface;
  GLContextState state;
  std::string errorMessage;

  // Pixel storage flags
  bool unpack_flip_y;
  bool unpack_premultiply_alpha;
  GLint unpack_colorspace_conversion;
  GLint unpack_alignment;

  bool isWebGL2;

  std::set<std::string> requestableExtensions;
  std::set<std::string> enabledExtensions;
  std::set<std::string> supportedWebGLExtensions;
  WebGLToANGLEExtensionsMap webGLToANGLEExtensions;
  // ANGLE extensions that a WebGL extension also enables, but only where ANGLE offers them.
  WebGLToANGLEExtensionsMap webGLToOptionalANGLEExtensions;

  // A list of object references, need do destroy them at program exit
  std::map<std::pair<GLuint, GLObjectType>, bool> objects;
  void registerGLObj(GLObjectType type, GLuint obj) { objects[std::make_pair(obj, type)] = true; }
  void unregisterGLObj(GLObjectType type, GLuint obj) { objects.erase(std::make_pair(obj, type)); }

  // Context list
  WebGLRenderingContext *next, *prev;
  static WebGLRenderingContext *CONTEXT_LIST_HEAD;
  void registerContext() {
    if (CONTEXT_LIST_HEAD) {
      CONTEXT_LIST_HEAD->prev = this;
    }
    next = CONTEXT_LIST_HEAD;
    prev = NULL;
    CONTEXT_LIST_HEAD = this;
  }
  void unregisterContext() {
    if (next) {
      next->prev = this->prev;
    }
    if (prev) {
      prev->next = this->next;
    }
    if (CONTEXT_LIST_HEAD == this) {
      CONTEXT_LIST_HEAD = this->next;
    }
    next = prev = NULL;
  }

  // Constructor. backend names the ANGLE backend to create the context on, as the JavaScript backend option does, or is empty for ANGLE's default display. highPerformance says whether the context's powerPreference is 'high-performance', which DisplayName explains.
  WebGLRenderingContext(bool createWebGL2Context, const std::string &backend, bool highPerformance);
  virtual ~WebGLRenderingContext();

  // Context validation
  static WebGLRenderingContext *ACTIVE;
  bool setActive();

  // Whether the context was created with reset notification, so that ANGLE loses it when the GPU is reset or runs out of memory, and says so through its graphics reset status.
  bool resetNotification = false;
  GLenum getGraphicsResetStatus();
  static NAN_METHOD(GetGraphicsResetStatus);
  static NAN_METHOD(MarkLost);
  static NAN_METHOD(SimulateResetForTesting);
  static NAN_METHOD(LoseInANGLEForTesting);

  // Whether the context is in its display's texture share group, as every context is where ANGLE offers one, as Chrome's contexts are, so that another context on the display can copy its drawing buffer on the GPU. The textures' names are the group's, and a context's textures stay until it deletes them, as dispose does, even when the context is lost.
  bool textureShareGroup = false;
  static NAN_METHOD(SharesTexturesWith);
  static NAN_METHOD(CopyDrawingBuffer);

  // Returns a copy of pixels with UNPACK_FLIP_Y_WEBGL and UNPACK_PREMULTIPLY_ALPHA_WEBGL applied, laid out as the other unpack parameters say.
  // Returns an empty vector if the format and type are unknown or the pixels are too short, leaving ANGLE to report the error.
  std::vector<uint8_t> unpackPixels(GLenum type, GLenum format, GLint width, GLint height,
                                    const uint8_t *pixels, size_t length);

  // Error handling
  std::set<GLenum> errorSet;
  void setError(GLenum error);
  GLenum getError();
  static NAN_METHOD(SetError);
  static NAN_METHOD(GetError);

  // Preferred depth format
  GLenum preferredDepth;

  // With antialiasing, the drawing buffer's multisampled framebuffer, which the default framebuffer is drawn into, and the single-sample framebuffer that reading it resolves it into, with their size. Both are 0 without antialiasing.
  GLuint multisampleFramebuffer = 0;
  GLuint resolveFramebuffer = 0;
  GLsizei drawingBufferWidth = 0;
  GLsizei drawingBufferHeight = 0;
  // Whether the multisampled framebuffer may have changed since it was last resolved. Reads resolve it only then, as Chrome does.
  bool drawingBufferChanged = true;
  void resolveDrawingBuffer();
  void markDrawingBufferChanged();

  // Destructors
  void dispose();

  static NAN_METHOD(DisposeAll);

  static NAN_METHOD(New);
  static NAN_METHOD(Destroy);

  static NAN_METHOD(VertexAttribDivisorANGLE);
  static NAN_METHOD(DrawArraysInstancedANGLE);
  static NAN_METHOD(DrawElementsInstancedANGLE);

  static NAN_METHOD(Uniform1f);
  static NAN_METHOD(Uniform2f);
  static NAN_METHOD(Uniform3f);
  static NAN_METHOD(Uniform4f);
  static NAN_METHOD(Uniform1i);
  static NAN_METHOD(Uniform2i);
  static NAN_METHOD(Uniform3i);
  static NAN_METHOD(Uniform4i);

  static NAN_METHOD(PixelStorei);
  static NAN_METHOD(BindAttribLocation);
  static NAN_METHOD(DrawArrays);
  static NAN_METHOD(UniformMatrix2fv);
  static NAN_METHOD(UniformMatrix3fv);
  static NAN_METHOD(UniformMatrix4fv);
  static NAN_METHOD(GenerateMipmap);
  static NAN_METHOD(GetAttribLocation);
  static NAN_METHOD(DepthFunc);
  static NAN_METHOD(Viewport);
  static NAN_METHOD(CreateShader);
  static NAN_METHOD(ShaderSource);
  static NAN_METHOD(CompileShader);
  static NAN_METHOD(GetShaderParameter);
  static NAN_METHOD(GetShaderInfoLog);
  static NAN_METHOD(CreateProgram);
  static NAN_METHOD(AttachShader);
  static NAN_METHOD(LinkProgram);
  static NAN_METHOD(GetProgramParameter);
  static NAN_METHOD(GetUniformLocation);
  static NAN_METHOD(ClearColor);
  static NAN_METHOD(ClearDepth);
  static NAN_METHOD(Disable);
  static NAN_METHOD(Enable);
  static NAN_METHOD(CreateTexture);
  static NAN_METHOD(BindTexture);
  static NAN_METHOD(TexImage2D);
  static NAN_METHOD(TexParameteri);
  static NAN_METHOD(TexParameterf);
  static NAN_METHOD(Clear);
  static NAN_METHOD(UseProgram);
  static NAN_METHOD(CreateBuffer);
  static NAN_METHOD(BindBuffer);
  static NAN_METHOD(CreateFramebuffer);
  static NAN_METHOD(BindFramebuffer);
  static NAN_METHOD(FramebufferTexture2D);
  static NAN_METHOD(BufferData);
  static NAN_METHOD(BufferSubData);
  static NAN_METHOD(BlendEquation);
  static NAN_METHOD(BlendFunc);
  static NAN_METHOD(EnableVertexAttribArray);
  static NAN_METHOD(VertexAttribPointer);
  static NAN_METHOD(ActiveTexture);
  static NAN_METHOD(DrawElements);
  static NAN_METHOD(Flush);
  static NAN_METHOD(Finish);

  static NAN_METHOD(VertexAttrib1f);
  static NAN_METHOD(VertexAttrib2f);
  static NAN_METHOD(VertexAttrib3f);
  static NAN_METHOD(VertexAttrib4f);

  static NAN_METHOD(BlendColor);
  static NAN_METHOD(BlendEquationSeparate);
  static NAN_METHOD(BlendFuncSeparate);
  static NAN_METHOD(ClearStencil);
  static NAN_METHOD(ColorMask);
  static NAN_METHOD(CopyTexImage2D);
  static NAN_METHOD(CopyTexSubImage2D);
  static NAN_METHOD(CullFace);
  static NAN_METHOD(DepthMask);
  static NAN_METHOD(DepthRange);
  static NAN_METHOD(Hint);
  static NAN_METHOD(IsEnabled);
  static NAN_METHOD(LineWidth);
  static NAN_METHOD(PolygonOffset);

  static NAN_METHOD(GetShaderPrecisionFormat);

  static NAN_METHOD(StencilFunc);
  static NAN_METHOD(StencilFuncSeparate);
  static NAN_METHOD(StencilMask);
  static NAN_METHOD(StencilMaskSeparate);
  static NAN_METHOD(StencilOp);
  static NAN_METHOD(StencilOpSeparate);

  static NAN_METHOD(Scissor);

  static NAN_METHOD(BindRenderbuffer);
  static NAN_METHOD(CreateRenderbuffer);
  static NAN_METHOD(FramebufferRenderbuffer);

  static NAN_METHOD(DeleteBuffer);
  static NAN_METHOD(DeleteFramebuffer);
  static NAN_METHOD(DeleteProgram);
  static NAN_METHOD(DeleteRenderbuffer);
  static NAN_METHOD(DeleteShader);
  static NAN_METHOD(DeleteTexture);
  static NAN_METHOD(DetachShader);

  static NAN_METHOD(GetVertexAttribOffset);
  static NAN_METHOD(DisableVertexAttribArray);

  static NAN_METHOD(IsBuffer);
  static NAN_METHOD(IsFramebuffer);
  static NAN_METHOD(IsProgram);
  static NAN_METHOD(IsRenderbuffer);
  static NAN_METHOD(IsShader);
  static NAN_METHOD(IsTexture);

  static NAN_METHOD(RenderbufferStorage);
  static NAN_METHOD(ValidateProgram);

  static NAN_METHOD(TexSubImage2D);
  static NAN_METHOD(CompressedTexImage2D);
  static NAN_METHOD(CompressedTexSubImage2D);
  static NAN_METHOD(ReadPixels);
  static NAN_METHOD(GetTexParameter);
  static NAN_METHOD(GetActiveAttrib);
  static NAN_METHOD(GetActiveUniform);
  static NAN_METHOD(GetAttachedShaders);
  static NAN_METHOD(GetParameter);
  static NAN_METHOD(GetBufferParameter);
  static NAN_METHOD(GetFramebufferAttachmentParameter);
  static NAN_METHOD(GetProgramInfoLog);
  static NAN_METHOD(GetRenderbufferParameter);
  static NAN_METHOD(GetVertexAttrib);
  static NAN_METHOD(GetSupportedExtensions);
  static NAN_METHOD(GetExtension);
  static NAN_METHOD(CheckFramebufferStatus);

  static NAN_METHOD(FrontFace);
  static NAN_METHOD(SampleCoverage);
  static NAN_METHOD(GetUniform);

  static NAN_METHOD(DrawBuffersWEBGL);
  static NAN_METHOD(EXTWEBGL_draw_buffers);

  static NAN_METHOD(BindVertexArrayOES);
  static NAN_METHOD(ProvokingVertexANGLE);
  static NAN_METHOD(PolygonModeANGLE);
  static NAN_METHOD(GetTranslatedShaderSourceANGLE);
  static NAN_METHOD(QueryCounterEXT);
  static NAN_METHOD(CreateQueryEXT);
  static NAN_METHOD(DeleteQueryEXT);
  static NAN_METHOD(IsQueryEXT);
  static NAN_METHOD(BeginQueryEXT);
  static NAN_METHOD(EndQueryEXT);
  static NAN_METHOD(GetQueryEXT);
  static NAN_METHOD(GetQueryObjectEXT);
  static NAN_METHOD(EnableiOES);
  static NAN_METHOD(DisableiOES);
  static NAN_METHOD(BlendEquationiOES);
  static NAN_METHOD(BlendEquationSeparateiOES);
  static NAN_METHOD(BlendFunciOES);
  static NAN_METHOD(BlendFuncSeparateiOES);
  static NAN_METHOD(ColorMaskiOES);
  static NAN_METHOD(MultiDrawArraysANGLE);
  static NAN_METHOD(MultiDrawElementsANGLE);
  static NAN_METHOD(MultiDrawArraysInstancedANGLE);
  static NAN_METHOD(MultiDrawElementsInstancedANGLE);
  static NAN_METHOD(ClipControlEXT);
  static NAN_METHOD(PolygonOffsetClampEXT);
  static NAN_METHOD(IsANGLEExtensionEnabled);
  static NAN_METHOD(EnableMultisampling);
  static NAN_METHOD(SetMultisampleDrawingBuffer);
  static NAN_METHOD(CreateVertexArrayOES);
  static NAN_METHOD(DeleteVertexArrayOES);
  static NAN_METHOD(IsVertexArrayOES);

  // WebGL 2 methods
  static NAN_METHOD(CopyBufferSubData);
  static NAN_METHOD(GetBufferSubData);
  static NAN_METHOD(BlitFramebuffer);
  static NAN_METHOD(FramebufferTextureLayer);
  static NAN_METHOD(InvalidateFramebuffer);
  static NAN_METHOD(InvalidateSubFramebuffer);
  static NAN_METHOD(ReadBuffer);
  static NAN_METHOD(GetInternalformatParameter);
  static NAN_METHOD(RenderbufferStorageMultisample);
  static NAN_METHOD(TexStorage2D);
  static NAN_METHOD(TexStorage3D);
  static NAN_METHOD(TexImage3D);
  static NAN_METHOD(TexSubImage3D);
  static NAN_METHOD(CopyTexSubImage3D);
  static NAN_METHOD(CompressedTexImage3D);
  static NAN_METHOD(CompressedTexSubImage3D);
  static NAN_METHOD(GetFragDataLocation);
  static NAN_METHOD(Uniform1ui);
  static NAN_METHOD(Uniform2ui);
  static NAN_METHOD(Uniform3ui);
  static NAN_METHOD(Uniform4ui);
  static NAN_METHOD(Uniform1uiv);
  static NAN_METHOD(Uniform2uiv);
  static NAN_METHOD(Uniform3uiv);
  static NAN_METHOD(Uniform4uiv);
  static NAN_METHOD(UniformMatrix3x2fv);
  static NAN_METHOD(UniformMatrix4x2fv);
  static NAN_METHOD(UniformMatrix2x3fv);
  static NAN_METHOD(UniformMatrix4x3fv);
  static NAN_METHOD(UniformMatrix2x4fv);
  static NAN_METHOD(UniformMatrix3x4fv);
  static NAN_METHOD(VertexAttribI4i);
  static NAN_METHOD(VertexAttribI4iv);
  static NAN_METHOD(VertexAttribI4ui);
  static NAN_METHOD(VertexAttribI4uiv);
  static NAN_METHOD(VertexAttribIPointer);
  static NAN_METHOD(VertexAttribDivisor);
  static NAN_METHOD(DrawArraysInstanced);
  static NAN_METHOD(DrawElementsInstanced);
  static NAN_METHOD(DrawRangeElements);
  static NAN_METHOD(DrawBuffers);
  static NAN_METHOD(ClearBufferfv);
  static NAN_METHOD(ClearBufferiv);
  static NAN_METHOD(ClearBufferuiv);
  static NAN_METHOD(ClearBufferfi);
  static NAN_METHOD(CreateQuery);
  static NAN_METHOD(DeleteQuery);
  static NAN_METHOD(IsQuery);
  static NAN_METHOD(BeginQuery);
  static NAN_METHOD(EndQuery);
  static NAN_METHOD(GetQuery);
  static NAN_METHOD(GetQueryParameter);
  static NAN_METHOD(CreateSampler);
  static NAN_METHOD(DeleteSampler);
  static NAN_METHOD(IsSampler);
  static NAN_METHOD(BindSampler);
  static NAN_METHOD(SamplerParameteri);
  static NAN_METHOD(SamplerParameterf);
  static NAN_METHOD(GetSamplerParameter);
  static NAN_METHOD(FenceSync);
  static NAN_METHOD(IsSync);
  static NAN_METHOD(DeleteSync);
  static NAN_METHOD(ClientWaitSync);
  static NAN_METHOD(WaitSync);
  static NAN_METHOD(GetSyncParameter);
  static NAN_METHOD(CreateTransformFeedback);
  static NAN_METHOD(DeleteTransformFeedback);
  static NAN_METHOD(IsTransformFeedback);
  static NAN_METHOD(BindTransformFeedback);
  static NAN_METHOD(BeginTransformFeedback);
  static NAN_METHOD(EndTransformFeedback);
  static NAN_METHOD(TransformFeedbackVaryings);
  static NAN_METHOD(GetTransformFeedbackVarying);
  static NAN_METHOD(PauseTransformFeedback);
  static NAN_METHOD(ResumeTransformFeedback);
  static NAN_METHOD(BindBufferBase);
  static NAN_METHOD(BindBufferRange);
  static NAN_METHOD(GetIndexedParameter);
  static NAN_METHOD(GetUniformIndices);
  static NAN_METHOD(GetActiveUniforms);
  static NAN_METHOD(GetUniformBlockIndex);
  static NAN_METHOD(GetActiveUniformBlockParameter);
  static NAN_METHOD(GetActiveUniformBlockName);
  static NAN_METHOD(UniformBlockBinding);
  static NAN_METHOD(CreateVertexArray);
  static NAN_METHOD(DeleteVertexArray);
  static NAN_METHOD(IsVertexArray);
  static NAN_METHOD(BindVertexArray);
};

void BindWebGL2(const Nan::FunctionCallbackInfo<v8::Value> &info);
void SetWebGL2Constants(v8::Local<v8::Object> target);

#endif
