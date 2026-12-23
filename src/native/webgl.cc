#include <algorithm>
#include <array>
#include <bit>
#include <cctype>
#include <cmath>
#include <cstring>
#include <fstream>
#include <iostream>
#include <optional>
#include <span>
#include <sstream>
#include <vector>

#include "angle-log.h"
#include "webgl.h"

// Uncomment this to enable RenderDoc debugging
// #define RENDERDOC_ENABLED

#if defined(RENDERDOC_ENABLED)
#include "renderdoc_app.h"

RENDERDOC_API_1_1_2 *rdoc_api = NULL;
#endif

const char *GetDebugMessageSourceString(GLenum source) {
  switch (source) {
  case GL_DEBUG_SOURCE_API:
    return "API";
  case GL_DEBUG_SOURCE_WINDOW_SYSTEM:
    return "Window System";
  case GL_DEBUG_SOURCE_SHADER_COMPILER:
    return "Shader Compiler";
  case GL_DEBUG_SOURCE_THIRD_PARTY:
    return "Third Party";
  case GL_DEBUG_SOURCE_APPLICATION:
    return "Application";
  case GL_DEBUG_SOURCE_OTHER:
    return "Other";
  default:
    return "Unknown Source";
  }
}

const char *GetDebugMessageTypeString(GLenum type) {
  switch (type) {
  case GL_DEBUG_TYPE_ERROR:
    return "Error";
  case GL_DEBUG_TYPE_DEPRECATED_BEHAVIOR:
    return "Deprecated behavior";
  case GL_DEBUG_TYPE_UNDEFINED_BEHAVIOR:
    return "Undefined behavior";
  case GL_DEBUG_TYPE_PORTABILITY:
    return "Portability";
  case GL_DEBUG_TYPE_PERFORMANCE:
    return "Performance";
  case GL_DEBUG_TYPE_OTHER:
    return "Other";
  case GL_DEBUG_TYPE_MARKER:
    return "Marker";
  default:
    return "Unknown Type";
  }
}

const char *GetDebugMessageSeverityString(GLenum severity) {
  switch (severity) {
  case GL_DEBUG_SEVERITY_HIGH:
    return "High";
  case GL_DEBUG_SEVERITY_MEDIUM:
    return "Medium";
  case GL_DEBUG_SEVERITY_LOW:
    return "Low";
  case GL_DEBUG_SEVERITY_NOTIFICATION:
    return "Notification";
  default:
    return "Unknown Severity";
  }
}

void KHRONOS_APIENTRY DebugMessageCallback(GLenum source, GLenum type, GLuint id, GLenum severity,
                                           GLsizei length, const GLchar *message,
                                           const void *userParam) {
  std::string sourceText = GetDebugMessageSourceString(source);
  std::string typeText = GetDebugMessageTypeString(type);
  std::string severityText = GetDebugMessageSeverityString(severity);
  std::cout << sourceText << ", " << typeText << ", " << severityText << ": " << message << "\n";
}

void EnableDebugCallback(const void *userParam) {
  glEnable(GL_DEBUG_OUTPUT);
  glEnable(GL_DEBUG_OUTPUT_SYNCHRONOUS);
  // Enable medium and high priority messages.
  glDebugMessageControlKHR(GL_DONT_CARE, GL_DONT_CARE, GL_DEBUG_SEVERITY_HIGH, 0, nullptr, GL_TRUE);
  glDebugMessageControlKHR(GL_DONT_CARE, GL_DONT_CARE, GL_DEBUG_SEVERITY_MEDIUM, 0, nullptr,
                           GL_TRUE);
  // Disable low and notification priority messages.
  glDebugMessageControlKHR(GL_DONT_CARE, GL_DONT_CARE, GL_DEBUG_SEVERITY_LOW, 0, nullptr, GL_FALSE);
  glDebugMessageControlKHR(GL_DONT_CARE, GL_DONT_CARE, GL_DEBUG_SEVERITY_NOTIFICATION, 0, nullptr,
                           GL_FALSE);
  // Disable performance messages to reduce spam.
  glDebugMessageControlKHR(GL_DONT_CARE, GL_DEBUG_TYPE_PERFORMANCE, GL_DONT_CARE, 0, nullptr,
                           GL_FALSE);
  glDebugMessageCallbackKHR(DebugMessageCallback, userParam);
}

// Returns the contents of an ArrayBufferView as a span of T, or an empty span, with a null pointer, for any other value.
// It reads the view's ArrayBuffer with ArrayBuffer::Data(), not GetBackingStore()->Data() as Nan::TypedArrayContents does: GetBackingStore() returns a std::shared_ptr, and Electron's V8 uses a different C++ standard library from the add-on's, so an add-on that calls it can't link against Electron on Windows, where MSVC puts return types in symbol names, and misbehaves on Linux.
template <typename T> std::span<T> GetArrayBufferViewContents(v8::Local<v8::Value> value) {
  if (!value->IsArrayBufferView()) {
    return {};
  }
  v8::Local<v8::ArrayBufferView> view = value.As<v8::ArrayBufferView>();
  uint8_t *bytes = static_cast<uint8_t *>(view->Buffer()->Data()) + view->ByteOffset();
  return {reinterpret_cast<T *>(bytes), view->ByteLength() / sizeof(T)};
}

// Returns the contents of an ArrayBufferView as GetArrayBufferViewContents does, but throws a TypeError naming method and returns nothing for any other value, so a wrong argument can't crash the process.
template <typename T>
std::optional<std::span<T>> GetArrayBufferViewContentsOrThrow(v8::Local<v8::Value> value,
                                                              const char *method) {
  if (!value->IsArrayBufferView()) {
    Nan::ThrowTypeError((std::string("Invalid data type for ") + method).c_str());
    return std::nullopt;
  }
  return GetArrayBufferViewContents<T>(value);
}

// Sets a uniform, or an array of them, from info[1], a Uint32Array of vectors with size components each, as the uniform[1234]uiv methods do.
// setter is the matching ANGLE entry point, such as glUniform2uiv. ANGLE's entry points are function pointers loaded at run time, so they're arguments here, not template parameters.
void SetUniformUiv(Nan::NAN_METHOD_ARGS_TYPE info, const char *method, GLsizei size,
                   void(GL_APIENTRYP setter)(GLint, GLsizei, const GLuint *)) {
  GLint location = Nan::To<int32_t>(info[0]).ToChecked();
  auto data = GetArrayBufferViewContentsOrThrow<GLuint>(info[1], method);
  if (!data) {
    return;
  }
  setter(location, data->size() / size, data->data());
}

// Sets a matrix uniform, or an array of them, from info[2], a Float32Array of matrices with size values each, as the uniformMatrix*fv methods do.
// setter is the matching ANGLE entry point, as for SetUniformUiv.
void SetUniformMatrices(Nan::NAN_METHOD_ARGS_TYPE info, const char *method, GLsizei size,
                        void(GL_APIENTRYP setter)(GLint, GLsizei, GLboolean, const GLfloat *)) {
  GLint location = Nan::To<int32_t>(info[0]).ToChecked();
  GLboolean transpose = Nan::To<bool>(info[1]).ToChecked();
  auto data = GetArrayBufferViewContentsOrThrow<GLfloat>(info[2], method);
  if (!data) {
    return;
  }
  setter(location, data->size() / size, transpose, data->data());
}

// Returns a uniform's values as an array of 16 numbers, enough for any type, with 0 past the uniform's own values.
// getter is the ANGLE entry point for the uniform's component type, such as glGetUniformuiv, as for SetUniformUiv.
template <typename T>
v8::Local<v8::Array> GetUniformValues(GLuint program, GLint location,
                                      void(GL_APIENTRYP getter)(GLuint, GLint, T *)) {
  T data[16] = {};
  getter(program, location, data);
  v8::Local<v8::Array> values = Nan::New<v8::Array>(16);
  for (int i = 0; i < 16; i++) {
    Nan::Set(values, i, Nan::New<v8::Number>(data[i]));
  }
  return values;
}

// Returns the sized 32-bit floating point format for an unsized format such as GL_RGBA.
GLenum SizeFloatingPointFormat(GLenum format) {
  switch (format) {
  case GL_RGBA:
    return GL_RGBA32F;
  case GL_RGB:
    return GL_RGB32F;
  case GL_RG:
    return GL_RG32F;
  case GL_RED:
    return GL_R32F;
  default:
    break;
  }

  return format;
}

GLenum OverrideDrawBufferEnum(GLenum buffer) {
  switch (buffer) {
  case GL_BACK:
    return GL_COLOR_ATTACHMENT0;
  case GL_DEPTH:
    return GL_DEPTH_ATTACHMENT;
  case GL_STENCIL:
    return GL_STENCIL_ATTACHMENT;
  default:
    return buffer;
  }
}

std::set<std::string> GetStringSetFromCString(const char *cstr) {
  std::set<std::string> result;
  std::istringstream iss(cstr ? cstr : ""); // Create an input string stream
  std::string word;

  // Use the string stream to extract words separated by spaces
  while (iss >> word) {
    result.insert(word);
  }

  return result;
}

// Records the extensions that ANGLE has enabled, after a request. glGetString gives NULL once ANGLE has lost the context, which can be before a check point has found the loss, and the record then stays as it was.
static void RecordEnabledExtensions(WebGLRenderingContext *inst) {
  const char *extensionsString = reinterpret_cast<const char *>(glGetString(GL_EXTENSIONS));
  if (extensionsString) {
    inst->enabledExtensions = GetStringSetFromCString(extensionsString);
  }
}

std::string JoinStringSet(const std::set<std::string> &inputSet,
                          const std::string &delimiter = " ") {
  std::ostringstream oss;
  for (auto it = inputSet.begin(); it != inputSet.end(); ++it) {
    if (it != inputSet.begin()) {
      oss << delimiter; // Add delimiter before each element except the first
    }
    oss << *it;
  }
  return oss.str();
}

// Helper function to potentially end RenderDoc frame capture after a few draw calls
#if defined(RENDERDOC_ENABLED)
constexpr int RenderDocCaptureFrameCount = 200;

static void MaybeEndRenderDocCapture() {
  static int drawCallCounter = 0;
  if (drawCallCounter++ >= RenderDocCaptureFrameCount && rdoc_api) {
    rdoc_api->EndFrameCapture(NULL, NULL);
    printf("RenderDoc capture ended after %d draw calls.\n", drawCallCounter);
    drawCallCounter = 0;
    rdoc_api->StartFrameCapture(NULL, NULL);
  }
}

#define RENDERDOC_COUNTER() MaybeEndRenderDocCapture()
#else
#define RENDERDOC_COUNTER()
#endif

std::map<std::string, EGLDisplay> WebGLRenderingContext::DISPLAYS;
WebGLRenderingContext *WebGLRenderingContext::ACTIVE = NULL;
WebGLRenderingContext *WebGLRenderingContext::CONTEXT_LIST_HEAD = NULL;

#define GL_METHOD(method_name) NAN_METHOD(WebGLRenderingContext::method_name)

#define GL_BOILERPLATE                                                                             \
  Nan::HandleScope();                                                                              \
  if (info.This()->InternalFieldCount() <= 0) {                                                    \
    return Nan::ThrowError("Invalid WebGL Object");                                                \
  }                                                                                                \
  WebGLRenderingContext *inst = node::ObjectWrap::Unwrap<WebGLRenderingContext>(info.This());      \
  if (!(inst && inst->setActive())) {                                                              \
    return Nan::ThrowError("Invalid GL context");                                                  \
  }

// Blits the multisampled drawing buffer, which must be bound for reading, into its single-sample framebuffer, unless it hasn't changed since the last time. The draw framebuffer stays bound, and the scissor test, which blits obey, stays as it was.
void WebGLRenderingContext::resolveDrawingBuffer() {
  if (!drawingBufferChanged) {
    return;
  }
  drawingBufferChanged = false;
  GLint drawFramebuffer = 0;
  glGetIntegerv(GL_DRAW_FRAMEBUFFER_BINDING, &drawFramebuffer);
  GLboolean scissorTest = glIsEnabled(GL_SCISSOR_TEST);
  if (scissorTest) {
    glDisable(GL_SCISSOR_TEST);
  }
  glBindFramebuffer(GL_DRAW_FRAMEBUFFER, resolveFramebuffer);
  // WebGL1's OpenGL ES 2 context has only ANGLE_framebuffer_blit's blit.
  if (isWebGL2) {
    glBlitFramebuffer(0, 0, drawingBufferWidth, drawingBufferHeight, 0, 0, drawingBufferWidth,
                      drawingBufferHeight, GL_COLOR_BUFFER_BIT, GL_NEAREST);
  } else {
    glBlitFramebufferANGLE(0, 0, drawingBufferWidth, drawingBufferHeight, 0, 0,
                           drawingBufferWidth, drawingBufferHeight, GL_COLOR_BUFFER_BIT,
                           GL_NEAREST);
  }
  glBindFramebuffer(GL_DRAW_FRAMEBUFFER, drawFramebuffer);
  if (scissorTest) {
    glEnable(GL_SCISSOR_TEST);
  }
}

// Each method that draws, clears, or blits calls this after it, so that the next read resolves the multisampled drawing buffer when it was the draw framebuffer. Once it's marked, there's no need to look at the binding again until a read resolves it.
void WebGLRenderingContext::markDrawingBufferChanged() {
  if (!multisampleFramebuffer || drawingBufferChanged) {
    return;
  }
  GLint drawFramebuffer = 0;
  glGetIntegerv(GL_DRAW_FRAMEBUFFER_BINDING, &drawFramebuffer);
  if (static_cast<GLuint>(drawFramebuffer) == multisampleFramebuffer) {
    drawingBufferChanged = true;
  }
}

// WebGL reads a multisampled default framebuffer as if it weren't, where OpenGL ES can't read a multisampled framebuffer at all. So while one of these exists in readPixels or a texture copy, a multisampled drawing buffer bound for reading is resolved, and its single-sample framebuffer is read instead.
// A read buffer of NONE is left as it is, so that the read sets INVALID_OPERATION, as in browsers.
class DrawingBufferReadScope {
public:
  explicit DrawingBufferReadScope(WebGLRenderingContext *inst) : inst(inst) {
    if (!inst->multisampleFramebuffer) {
      return;
    }
    GLint readFramebuffer = 0;
    glGetIntegerv(GL_READ_FRAMEBUFFER_BINDING, &readFramebuffer);
    if (static_cast<GLuint>(readFramebuffer) != inst->multisampleFramebuffer) {
      return;
    }
    if (inst->isWebGL2) {
      GLint readBuffer = GL_NONE;
      glGetIntegerv(GL_READ_BUFFER, &readBuffer);
      if (readBuffer == GL_NONE) {
        return;
      }
    }
    inst->resolveDrawingBuffer();
    glBindFramebuffer(GL_READ_FRAMEBUFFER, inst->resolveFramebuffer);
    active = true;
  }

  ~DrawingBufferReadScope() {
    if (active) {
      glBindFramebuffer(GL_READ_FRAMEBUFFER, inst->multisampleFramebuffer);
    }
  }

  DrawingBufferReadScope(const DrawingBufferReadScope &) = delete;
  DrawingBufferReadScope &operator=(const DrawingBufferReadScope &) = delete;

private:
  WebGLRenderingContext *inst;
  bool active = false;
};

bool ContextSupportsExtensions(WebGLRenderingContext *inst,
                               const std::vector<std::string> &extensions) {
  for (const std::string &extension : extensions) {
    if (inst->enabledExtensions.count(extension) == 0 &&
        inst->requestableExtensions.count(extension) == 0) {
      return false;
    }
  }
  return true;
}

bool CaseInsensitiveCompare(const std::string &a, const std::string &b) {
  std::string aLower = a;
  std::string bLower = b;
  std::transform(aLower.begin(), aLower.end(), aLower.begin(),
                 [](unsigned char c) { return std::tolower(c); });
  std::transform(bLower.begin(), bLower.end(), bLower.begin(),
                 [](unsigned char c) { return std::tolower(c); });
  return aLower < bLower;
};

// The name of the display a context is on, which DISPLAYS keys it under: its backend's, as the JavaScript backend option names it.
// With Metal, a context whose powerPreference is 'high-performance' is on a display of its own, which asks Metal for a discrete GPU, as Chrome's is. ANGLE's other backends reject the attribute that asks, and Chrome ignores powerPreference with them.
static std::string DisplayName(const std::string &backend, bool highPerformance) {
  return backend == "metal" && highPerformance ? "metal high-performance" : backend;
}

// The attributes of eglGetPlatformDisplay that select each display, by the name DisplayName gives it.
static bool GetBackendDisplayAttributes(const std::string &backend,
                                        std::vector<EGLAttrib> &attributes) {
  if (backend == "opengl") {
    attributes = {EGL_PLATFORM_ANGLE_TYPE_ANGLE, EGL_PLATFORM_ANGLE_TYPE_OPENGL_ANGLE};
  } else if (backend == "metal" || backend == "metal high-performance") {
    attributes = {EGL_PLATFORM_ANGLE_TYPE_ANGLE, EGL_PLATFORM_ANGLE_TYPE_METAL_ANGLE};
    // ANGLE takes a display without the attribute to be a low-power one, so only the high-performance display has it, and the two are different displays.
    if (backend == "metal high-performance") {
      attributes.insert(attributes.end(), {EGL_POWER_PREFERENCE_ANGLE, EGL_HIGH_POWER_ANGLE});
    }
  } else if (backend == "d3d11") {
    attributes = {EGL_PLATFORM_ANGLE_TYPE_ANGLE, EGL_PLATFORM_ANGLE_TYPE_D3D11_ANGLE};
#ifdef _WIN32
    // HEADLESS_GL_FORCE_WARP=1 makes it render with WARP, Windows's CPU renderer, even on a machine with a GPU, whose adapter ANGLE otherwise asks Direct3D for. It's read when the process sets up its d3d11 display, for its first d3d11 context.
    // GetEnvironmentVariable sees what process.env sets, which getenv doesn't on Windows. It returns 1 only for a one-character value.
    char forceWarp[2];
    if (GetEnvironmentVariableA("HEADLESS_GL_FORCE_WARP", forceWarp, sizeof(forceWarp)) == 1 &&
        forceWarp[0] == '1') {
      attributes.insert(attributes.end(), {EGL_PLATFORM_ANGLE_DEVICE_TYPE_ANGLE,
                                           EGL_PLATFORM_ANGLE_DEVICE_TYPE_D3D_WARP_ANGLE});
    }
#endif
  } else if (backend == "opengles") {
    // ANGLE's OpenGL ES backend on the system's EGL, on Mesa's surfaceless platform, so it needs no window system. Mesa renders on a GPU it drives when the process can open its render node, and otherwise on the CPU with llvmpipe.
    attributes = {EGL_PLATFORM_ANGLE_TYPE_ANGLE,
                  EGL_PLATFORM_ANGLE_TYPE_OPENGLES_ANGLE,
                  EGL_PLATFORM_ANGLE_DEVICE_TYPE_ANGLE,
                  EGL_PLATFORM_ANGLE_DEVICE_TYPE_EGL_ANGLE,
                  EGL_PLATFORM_ANGLE_NATIVE_PLATFORM_TYPE_ANGLE,
                  EGL_PLATFORM_SURFACELESS_MESA};
  } else if (backend == "swiftshader") {
    // ANGLE's Vulkan backend on the SwiftShader driver, with a headless display, so it needs no window system. ANGLE loads the Vulkan loader and SwiftShader from its own folder.
    attributes = {EGL_PLATFORM_ANGLE_TYPE_ANGLE,
                  EGL_PLATFORM_ANGLE_TYPE_VULKAN_ANGLE,
                  EGL_PLATFORM_ANGLE_DEVICE_TYPE_ANGLE,
                  EGL_PLATFORM_ANGLE_DEVICE_TYPE_SWIFTSHADER_ANGLE,
                  EGL_PLATFORM_ANGLE_NATIVE_PLATFORM_TYPE_ANGLE,
                  EGL_PLATFORM_VULKAN_DISPLAY_MODE_HEADLESS_ANGLE};
  } else {
    return false;
  }
  return true;
}

// The last message ANGLE gave through EGL_KHR_debug on this thread, which says why an EGL call failed, such as "Could not open the default X display."
// The EGL error code alone doesn't, and ANGLE otherwise only logs the message, which NODE_DEBUG=gl shows.
static thread_local std::string lastEGLMessage;

// The EGL error of the last failed call that EGLFailure described, such as EGL_CONTEXT_LOST.
static thread_local EGLint lastEGLError = EGL_SUCCESS;

static void EGLAPIENTRY RecordEGLMessage(EGLenum error, const char *command, EGLint messageType,
                                         EGLLabelKHR threadLabel, EGLLabelKHR objectLabel,
                                         const char *message) {
  lastEGLMessage = message ? message : "";
}

// The name of an EGL error code, such as EGL_NOT_INITIALIZED, or the code in hexadecimal when EGL doesn't define it.
static std::string EGLErrorName(EGLint error) {
  switch (error) {
  case EGL_NOT_INITIALIZED:
    return "EGL_NOT_INITIALIZED";
  case EGL_BAD_ACCESS:
    return "EGL_BAD_ACCESS";
  case EGL_BAD_ALLOC:
    return "EGL_BAD_ALLOC";
  case EGL_BAD_ATTRIBUTE:
    return "EGL_BAD_ATTRIBUTE";
  case EGL_BAD_CONFIG:
    return "EGL_BAD_CONFIG";
  case EGL_BAD_CONTEXT:
    return "EGL_BAD_CONTEXT";
  case EGL_BAD_CURRENT_SURFACE:
    return "EGL_BAD_CURRENT_SURFACE";
  case EGL_BAD_DISPLAY:
    return "EGL_BAD_DISPLAY";
  case EGL_BAD_MATCH:
    return "EGL_BAD_MATCH";
  case EGL_BAD_NATIVE_PIXMAP:
    return "EGL_BAD_NATIVE_PIXMAP";
  case EGL_BAD_NATIVE_WINDOW:
    return "EGL_BAD_NATIVE_WINDOW";
  case EGL_BAD_PARAMETER:
    return "EGL_BAD_PARAMETER";
  case EGL_BAD_SURFACE:
    return "EGL_BAD_SURFACE";
  case EGL_CONTEXT_LOST:
    return "EGL_CONTEXT_LOST";
  }
  std::ostringstream name;
  name << "0x" << std::hex << std::uppercase << error;
  return name.str();
}

// Describes a failed EGL call: ANGLE's message about it, or what the call does when ANGLE gave none, then the call and the name of its EGL error, in parentheses, such as "Could not open the default X display (eglInitialize: EGL_NOT_INITIALIZED)".
// lastEGLMessage is cleared before each call whose failure this describes, so the message is that call's.
static std::string EGLFailure(const char *eglFunction, const char *fallback) {
  std::string reason = lastEGLMessage;
  while (!reason.empty() &&
         (reason.back() == '.' || std::isspace(static_cast<unsigned char>(reason.back())))) {
    reason.pop_back();
  }
  EGLint error = eglGetError();
  lastEGLError = error;
  return (reason.empty() ? fallback : reason) + " (" + eglFunction +
         (error == EGL_SUCCESS ? "" : ": " + EGLErrorName(error)) + ")";
}

// Returns the initialized display for a backend, or for ANGLE's default display when the name is empty, initializing it the first time.
// On failure it returns EGL_NO_DISPLAY and sets errorMessage. A display that fails to initialize isn't kept, so a later context tries again.
static EGLDisplay GetDisplay(const std::string &backend, std::string &errorMessage) {
  auto found = WebGLRenderingContext::DISPLAYS.find(backend);
  if (found != WebGLRenderingContext::DISPLAYS.end()) {
    return found->second;
  }

  // Without a backend's attributes, this is ANGLE's default display, as eglGetDisplay(EGL_DEFAULT_DISPLAY) gives.
  std::vector<EGLAttrib> attributes;
  if (!backend.empty() && !GetBackendDisplayAttributes(backend, attributes)) {
    errorMessage = "Unknown backend " + backend;
    return EGL_NO_DISPLAY;
  }
  // ANGLE's platform methods are shared by all its displays, and each display it creates resets them, unless it's created with them, so every display is.
  attributes.push_back(AngleLog::PLATFORM_METHODS_ATTRIBUTE);
  attributes.push_back(reinterpret_cast<EGLAttrib>(AngleLog::PlatformMethods()));
  attributes.push_back(EGL_NONE);

  lastEGLMessage.clear();
  // The null native display is the default one, as EGL_DEFAULT_DISPLAY is for eglGetDisplay.
  EGLDisplay display = eglGetPlatformDisplay(EGL_PLATFORM_ANGLE_ANGLE, nullptr, attributes.data());
  if (display == EGL_NO_DISPLAY) {
    errorMessage = EGLFailure("eglGetPlatformDisplay", "Couldn't get the display");
    return EGL_NO_DISPLAY;
  }
  lastEGLMessage.clear();
  if (!eglInitialize(display, NULL, NULL)) {
    errorMessage = EGLFailure("eglInitialize", "Couldn't initialize the display");
    return EGL_NO_DISPLAY;
  }

  WebGLRenderingContext::DISPLAYS[backend] = display;
  return display;
}

// Terminates a backend's display, so that GetDisplay initializes it again. ANGLE needs that once the display's device is lost, as after a GPU reset on Direct3D 11 or Vulkan: until then, every call to create a context on it fails with EGL_CONTEXT_LOST.
// The contexts on the display are lost, since ANGLE loses them all with the device, and they forget their EGL context and surface, which terminating the display destroys, and whose handles a new context could get.
static void ResetDisplay(const std::string &backend, EGLDisplay display) {
  for (WebGLRenderingContext *ctx = WebGLRenderingContext::CONTEXT_LIST_HEAD; ctx; ctx = ctx->next) {
    if (ctx->display != display) {
      continue;
    }
    if (ctx->state == GLCONTEXT_STATE_OK) {
      ctx->state = GLCONTEXT_STATE_LOST;
    }
    ctx->context = EGL_NO_CONTEXT;
    ctx->surface = EGL_NO_SURFACE;
  }
  eglMakeCurrent(display, EGL_NO_SURFACE, EGL_NO_SURFACE, EGL_NO_CONTEXT);
  WebGLRenderingContext::ACTIVE = NULL;
  eglTerminate(display);
  WebGLRenderingContext::DISPLAYS.erase(backend);
}

WebGLRenderingContext::WebGLRenderingContext(bool createWebGL2Context, const std::string &backend,
                                             bool highPerformance)
    : display(EGL_NO_DISPLAY), state(GLCONTEXT_STATE_INIT), unpack_flip_y(false),
      unpack_premultiply_alpha(false), unpack_colorspace_conversion(0x9244), unpack_alignment(4),
      isWebGL2(createWebGL2Context), webGLToANGLEExtensions(&CaseInsensitiveCompare),
      webGLToOptionalANGLEExtensions(&CaseInsensitiveCompare), next(NULL), prev(NULL) {

  // Uncomment on Windows to attach debugger
  // MessageBoxA(NULL, "Hello", "Hello", MB_OK);

#if defined(RENDERDOC_ENABLED)
  if (!rdoc_api) {
    if (HMODULE mod = GetModuleHandleA("renderdoc.dll")) {
      pRENDERDOC_GetAPI RENDERDOC_GetAPI =
          (pRENDERDOC_GetAPI)GetProcAddress(mod, "RENDERDOC_GetAPI");
      int ret = RENDERDOC_GetAPI(eRENDERDOC_API_Version_1_1_2, (void **)&rdoc_api);
      printf("RENDERDOC_GetAPI ret: %d %p\n", ret, rdoc_api);
      assert(ret == 1);
    } else {
      printf("renderdoc.dll not found\n");
    }
  }
#endif

  if (!eglGetProcAddress) {
    // The EGL and GLES function pointers loaded through these libraries are globals shared by every context, so the libraries are never closed, not even at exit.
    static SharedLibrary &glesLibrary = *new SharedLibrary();
    static SharedLibrary &eglLibrary = *new SharedLibrary();

    // libEGL loads libGLESv2 on first use and crashes if that fails, for example when a library that libGLESv2 needs isn't installed.
    // Loading it here first turns that into an error.
    if (!glesLibrary.open("libGLESv2")) {
      errorMessage = "Couldn't open ANGLE's libGLESv2: " + glesLibrary.getError();
      state = GLCONTEXT_STATE_ERROR;
      return;
    }

    if (!eglLibrary.open("libEGL")) {
      errorMessage = "Couldn't open ANGLE's libEGL: " + eglLibrary.getError();
      state = GLCONTEXT_STATE_ERROR;
      return;
    }

    // On Linux, what ANGLE prints goes to NODE_DEBUG=gl, not stderr, where it reads as a failure even when 'auto' goes on to another backend that works. A fatal error's line still reaches stderr.
    AngleLog::CaptureOutput(glesLibrary.getHandle());
    AngleLog::CaptureOutput(eglLibrary.getHandle());

    auto getProcAddress = eglLibrary.getFunction<PFNEGLGETPROCADDRESSPROC>("eglGetProcAddress");
    if (!getProcAddress) {
      errorMessage = "ANGLE's libEGL has no eglGetProcAddress";
      state = GLCONTEXT_STATE_ERROR;
      return;
    }
    ::LoadEGL(getProcAddress);

    // ANGLE says why an EGL call failed only through EGL_KHR_debug, so the errors here include it.
    if (eglDebugMessageControlKHR) {
      eglDebugMessageControlKHR(RecordEGLMessage, nullptr);
    }
  }

  displayKey = DisplayName(backend, highPerformance);
  display = GetDisplay(displayKey, errorMessage);
  if (display == EGL_NO_DISPLAY) {
    state = GLCONTEXT_STATE_ERROR;
    return;
  }

  // Set up configuration
  EGLint renderableTypeBit = createWebGL2Context ? EGL_OPENGL_ES3_BIT : EGL_OPENGL_ES2_BIT;
  EGLint attrib_list[] = {EGL_SURFACE_TYPE,
                          EGL_PBUFFER_BIT,
                          EGL_RED_SIZE,
                          8,
                          EGL_GREEN_SIZE,
                          8,
                          EGL_BLUE_SIZE,
                          8,
                          EGL_ALPHA_SIZE,
                          8,
                          EGL_DEPTH_SIZE,
                          24,
                          EGL_STENCIL_SIZE,
                          8,
                          EGL_RENDERABLE_TYPE,
                          renderableTypeBit,
                          EGL_NONE};
  // The context is lost when the GPU is reset or runs out of memory, as WebGL contexts are in Chrome, where the display offers that, as every backend's does but macOS's OpenGL, and Linux's OpenGL with a driver that doesn't.
  EGLint version = createWebGL2Context ? 3 : 2;
  std::vector<EGLint> contextAttribs = {EGL_CONTEXT_CLIENT_VERSION,
                                        version,
                                        EGL_CONTEXT_WEBGL_COMPATIBILITY_ANGLE,
                                        EGL_TRUE,
                                        EGL_CONTEXT_OPENGL_BACKWARDS_COMPATIBLE_ANGLE,
                                        EGL_FALSE,
                                        EGL_ROBUST_RESOURCE_INITIALIZATION_ANGLE,
                                        EGL_TRUE};
  // A display whose device was lost fails to choose a config or create a context with EGL_CONTEXT_LOST until it's initialized again, as ResetDisplay explains, so then the context is created once more on the display that gives.
  EGLint num_config;
  for (int attempt = 0;; attempt++) {
    lastEGLMessage.clear();
    if (!eglChooseConfig(display, attrib_list, &config, 1, &num_config)) {
      errorMessage = EGLFailure("eglChooseConfig", "Couldn't choose a config");
    } else if (num_config != 1) {
      errorMessage = std::string("No EGL config supports OpenGL ES ") + std::to_string(version) +
                     " with 8-bit color, 24-bit depth, and 8-bit stencil";
      state = GLCONTEXT_STATE_ERROR;
      return;
    } else {
      const char *displayExtensions = eglQueryString(display, EGL_EXTENSIONS);
      std::vector<EGLint> attribs = contextAttribs;
      if (displayExtensions && strstr(displayExtensions, "EGL_EXT_create_context_robustness")) {
        attribs.push_back(EGL_CONTEXT_OPENGL_RESET_NOTIFICATION_STRATEGY_EXT);
        attribs.push_back(EGL_LOSE_CONTEXT_ON_RESET_EXT);
        resetNotification = true;
      }
      if (displayExtensions && strstr(displayExtensions, "EGL_ANGLE_display_texture_share_group")) {
        attribs.push_back(EGL_DISPLAY_TEXTURE_SHARE_GROUP_ANGLE);
        attribs.push_back(EGL_TRUE);
        textureShareGroup = true;
      }
      attribs.push_back(EGL_NONE);
      lastEGLMessage.clear();
      context = eglCreateContext(display, config, EGL_NO_CONTEXT, attribs.data());
      if (context != EGL_NO_CONTEXT) {
        break;
      }
      errorMessage = EGLFailure("eglCreateContext", "Couldn't create the context");
      resetNotification = false;
      textureShareGroup = false;
    }
    if (attempt > 0 || lastEGLError != EGL_CONTEXT_LOST) {
      state = GLCONTEXT_STATE_ERROR;
      return;
    }
    ResetDisplay(displayKey, display);
    display = GetDisplay(displayKey, errorMessage);
    if (display == EGL_NO_DISPLAY) {
      state = GLCONTEXT_STATE_ERROR;
      return;
    }
  }

  // The context draws into the drawing buffer that the JavaScript allocates, a framebuffer, so this surface only needs to exist.
  EGLint surfaceAttribs[] = {EGL_WIDTH, 1, EGL_HEIGHT, 1, EGL_NONE};
  lastEGLMessage.clear();
  surface = eglCreatePbufferSurface(display, config, surfaceAttribs);
  if (surface == EGL_NO_SURFACE) {
    errorMessage = EGLFailure("eglCreatePbufferSurface", "Couldn't create the surface");
    eglDestroyContext(display, context);
    state = GLCONTEXT_STATE_ERROR;
    return;
  }

  // Set active
  lastEGLMessage.clear();
  if (!eglMakeCurrent(display, surface, surface, context)) {
    errorMessage = EGLFailure("eglMakeCurrent", "Couldn't make the context current");
    eglDestroySurface(display, surface);
    eglDestroyContext(display, context);
    state = GLCONTEXT_STATE_ERROR;
    // The context that was current may not be any more, so the next call makes its context current again rather than trusting ACTIVE.
    ACTIVE = NULL;
    return;
  }

  // Success
  state = GLCONTEXT_STATE_OK;
  registerContext();
  ACTIVE = this;

  LoadGLES(eglGetProcAddress);

  // Enable the debug callback to debug GL errors.
  // EnableDebugCallback(nullptr);

  // Log the GL_RENDERER and GL_VERSION strings.
  // const char *rendererString = (const char *)glGetString(GL_RENDERER);
  // const char *versionString = (const char *)glGetString(GL_VERSION);
  // std::cout << "ANGLE GL_RENDERER: " << rendererString << std::endl;
  // std::cout << "ANGLE GL_VERSION: " << versionString << std::endl;

  // Check extensions
  const char *extensionsString = (const char *)(glGetString(GL_EXTENSIONS));
  enabledExtensions = GetStringSetFromCString(extensionsString);

  // getGraphicsResetStatus needs one of these to call glGetGraphicsResetStatusEXT, which sets INVALID_OPERATION without them. A context without them that ANGLE loses still says so, through the CONTEXT_LOST errors of its calls, which getGraphicsResetStatus reads then.
  if (!enabledExtensions.count("GL_EXT_robustness") && !enabledExtensions.count("GL_KHR_robustness")) {
    resetNotification = false;
  }

  const char *requestableExtensionsString =
      (const char *)glGetString(GL_REQUESTABLE_EXTENSIONS_ANGLE);
  requestableExtensions = GetStringSetFromCString(requestableExtensionsString);

  // Request necessary WebGL extensions.
  // ANGLE's OpenGL ES backend doesn't offer it with Mesa 24.0 and earlier. Requesting an extension that isn't offered would leave an INVALID_OPERATION for the context's first getError.
  if (requestableExtensions.count("GL_EXT_texture_storage")) {
    glRequestExtensionANGLE("GL_EXT_texture_storage");
  }

  // Select the depth of drawing buffers without stencil: 24 bits, as with stencil and in browsers. Mesa's llvmpipe computes polygon offsets in floating point, which loses small offsets of 32-bit depth.
  preferredDepth = GL_DEPTH_COMPONENT16;
  if (strstr(extensionsString, "GL_OES_depth24")) {
    preferredDepth = GL_DEPTH_COMPONENT24_OES;
  } else if (strstr(extensionsString, "GL_OES_depth32")) {
    preferredDepth = GL_DEPTH_COMPONENT32_OES;
  }

  // WebGL2 always restarts primitives at the largest value of the index type, as OpenGL ES does with PRIMITIVE_RESTART_FIXED_INDEX enabled. Browsers enable it when they create the context, and WebGL can't turn it off.
  if (createWebGL2Context) {
    glEnable(GL_PRIMITIVE_RESTART_FIXED_INDEX);
  }

  // Each WebGL extension maps to one or more required ANGLE extensions.
  webGLToANGLEExtensions.insert({"STACKGL_destroy_context", {}});
  webGLToANGLEExtensions.insert({"STACKGL_resize_drawingbuffer", {}});
  webGLToANGLEExtensions.insert({"WEBGL_lose_context", {}});
  webGLToANGLEExtensions.insert({"WEBGL_debug_renderer_info", {}});
  webGLToANGLEExtensions.insert(
      {"EXT_texture_filter_anisotropic", {"GL_EXT_texture_filter_anisotropic"}});
  webGLToANGLEExtensions.insert({"OES_texture_float_linear", {"GL_OES_texture_float_linear"}});
  webGLToANGLEExtensions.insert({"EXT_float_blend", {"GL_EXT_float_blend"}});
  webGLToANGLEExtensions.insert(
      {"EXT_texture_mirror_clamp_to_edge", {"GL_EXT_texture_mirror_clamp_to_edge"}});
  webGLToANGLEExtensions.insert({"EXT_depth_clamp", {"GL_EXT_depth_clamp"}});
  webGLToANGLEExtensions.insert(
      {"WEBGL_compressed_texture_s3tc",
       {"GL_EXT_texture_compression_dxt1", "GL_ANGLE_texture_compression_dxt3",
        "GL_ANGLE_texture_compression_dxt5"}});
  webGLToANGLEExtensions.insert(
      {"WEBGL_compressed_texture_s3tc_srgb", {"GL_EXT_texture_compression_s3tc_srgb"}});
  webGLToANGLEExtensions.insert(
      {"EXT_texture_compression_rgtc", {"GL_EXT_texture_compression_rgtc"}});
  webGLToANGLEExtensions.insert(
      {"EXT_texture_compression_bptc", {"GL_EXT_texture_compression_bptc"}});
  webGLToANGLEExtensions.insert({"EXT_clip_control", {"GL_EXT_clip_control"}});
  webGLToANGLEExtensions.insert({"EXT_polygon_offset_clamp", {"GL_EXT_polygon_offset_clamp"}});
  webGLToANGLEExtensions.insert({"WEBGL_polygon_mode", {"GL_ANGLE_polygon_mode"}});
  webGLToANGLEExtensions.insert(
      {"WEBGL_debug_shaders", {"GL_ANGLE_translated_shader_source"}});
  webGLToANGLEExtensions.insert(
      {"WEBGL_blend_func_extended", {"GL_EXT_blend_func_extended"}});
  // ANGLE offers these compressed formats only where the GPU, or SwiftShader, decodes them itself, as browsers do.
  webGLToANGLEExtensions.insert(
      {"WEBGL_compressed_texture_astc", {"GL_KHR_texture_compression_astc_ldr"}});
  webGLToANGLEExtensions.insert(
      {"WEBGL_compressed_texture_etc", {"GL_ANGLE_compressed_texture_etc"}});
  webGLToANGLEExtensions.insert(
      {"WEBGL_compressed_texture_etc1", {"GL_OES_compressed_ETC1_RGB8_texture"}});
  webGLToANGLEExtensions.insert(
      {"WEBGL_compressed_texture_pvrtc", {"GL_IMG_texture_compression_pvrtc"}});
  // With it enabled, ANGLE compiles shaders and links programs on its own threads. Its OpenGL and OpenGL ES backends offer it too, but with Mesa, compileShader still waits for the compile, so it gains nothing there, and Khronos's test of it, which waits for a compile to take long enough to see, never finishes. Browsers compile in another process, which the page doesn't wait for.
  if (backend != "opengl" && backend != "opengles") {
    webGLToANGLEExtensions.insert(
        {"KHR_parallel_shader_compile", {"GL_KHR_parallel_shader_compile"}});
  }
  if (createWebGL2Context) {
    webGLToANGLEExtensions.insert({"EXT_color_buffer_float", {"GL_EXT_color_buffer_float"}});
    webGLToANGLEExtensions.insert({"WEBGL_provoking_vertex", {"GL_ANGLE_provoking_vertex"}});
    webGLToANGLEExtensions.insert({"OES_draw_buffers_indexed", {"GL_OES_draw_buffers_indexed"}});
    webGLToANGLEExtensions.insert(
        {"EXT_color_buffer_half_float", {"GL_EXT_color_buffer_half_float"}});
    webGLToANGLEExtensions.insert({"WEBGL_multi_draw", {"GL_ANGLE_multi_draw"}});
    webGLToANGLEExtensions.insert({"WEBGL_clip_cull_distance", {"GL_ANGLE_clip_cull_distance"}});
    webGLToANGLEExtensions.insert({"EXT_texture_norm16", {"GL_EXT_texture_norm16"}});
    webGLToANGLEExtensions.insert({"WEBGL_stencil_texturing", {"GL_ANGLE_stencil_texturing"}});
    webGLToANGLEExtensions.insert(
        {"WEBGL_render_shared_exponent", {"GL_QCOM_render_shared_exponent"}});
    webGLToANGLEExtensions.insert({"EXT_render_snorm", {"GL_EXT_render_snorm"}});
    webGLToANGLEExtensions.insert({"EXT_conservative_depth", {"GL_EXT_conservative_depth"}});
    webGLToANGLEExtensions.insert(
        {"NV_shader_noperspective_interpolation", {"GL_NV_shader_noperspective_interpolation"}});
    webGLToANGLEExtensions.insert({"OES_sample_variables", {"GL_OES_sample_variables"}});
    webGLToANGLEExtensions.insert(
        {"OES_shader_multisample_interpolation", {"GL_OES_shader_multisample_interpolation"}});
    webGLToANGLEExtensions.insert(
        {"EXT_disjoint_timer_query_webgl2", {"GL_EXT_disjoint_timer_query"}});
  } else {
    // ANGLE only makes 16-bit float color buffers renderable on WebGL1 with its OES_texture_half_float too. The JavaScript still rejects half-float textures until WebGL's OES_texture_half_float is enabled.
    webGLToANGLEExtensions.insert(
        {"EXT_color_buffer_half_float",
         {"GL_EXT_color_buffer_half_float", "GL_OES_texture_half_float"}});
    webGLToANGLEExtensions.insert({"ANGLE_instanced_arrays", {"GL_ANGLE_instanced_arrays"}});
    // WEBGL_multi_draw enables ANGLE_instanced_arrays too, as its spec says, for its instanced draws and the attribute divisors they use.
    webGLToANGLEExtensions.insert(
        {"WEBGL_multi_draw", {"GL_ANGLE_multi_draw", "GL_ANGLE_instanced_arrays"}});
    webGLToANGLEExtensions.insert({"OES_element_index_uint", {"GL_OES_element_index_uint"}});
    webGLToANGLEExtensions.insert({"EXT_blend_minmax", {"GL_EXT_blend_minmax"}});
    webGLToANGLEExtensions.insert({"OES_standard_derivatives", {"GL_OES_standard_derivatives"}});
    webGLToANGLEExtensions.insert({"OES_texture_float", {"GL_OES_texture_float"}});
    webGLToANGLEExtensions.insert({"WEBGL_draw_buffers", {"GL_EXT_draw_buffers"}});
    // Reading floats back with readPixels needs ANGLE's OES_texture_float too. The JavaScript still rejects float textures until WebGL's OES_texture_float is enabled.
    webGLToANGLEExtensions.insert(
        {"WEBGL_color_buffer_float",
         {"GL_CHROMIUM_color_buffer_float_rgba", "GL_OES_texture_float"}});
    webGLToANGLEExtensions.insert({"OES_vertex_array_object", {"GL_OES_vertex_array_object"}});
    webGLToANGLEExtensions.insert({"EXT_shader_texture_lod", {"GL_EXT_shader_texture_lod"}});
    webGLToANGLEExtensions.insert(
        {"OES_texture_half_float_linear", {"GL_OES_texture_half_float_linear"}});
    webGLToANGLEExtensions.insert({"OES_texture_half_float", {"GL_OES_texture_half_float"}});
    webGLToANGLEExtensions.insert({"EXT_sRGB", {"GL_EXT_sRGB"}});
    webGLToANGLEExtensions.insert({"OES_fbo_render_mipmap", {"GL_OES_fbo_render_mipmap"}});
    webGLToANGLEExtensions.insert({"EXT_frag_depth", {"GL_EXT_frag_depth"}});
    webGLToANGLEExtensions.insert({"EXT_disjoint_timer_query", {"GL_EXT_disjoint_timer_query"}});
    // ANGLE enables these, and OES_depth_texture, in every context. The JavaScript rejects depth textures until WEBGL_depth_texture is enabled, and then applies its limits, which OES_depth_texture doesn't have.
    webGLToANGLEExtensions.insert(
        {"WEBGL_depth_texture", {"GL_ANGLE_depth_texture", "GL_OES_packed_depth_stencil"}});
  }

  // ASTC's HDR profile, where ANGLE has it, which getSupportedProfiles then lists, as in Chrome.
  webGLToOptionalANGLEExtensions.insert(
      {"WEBGL_compressed_texture_astc", {"GL_KHR_texture_compression_astc_hdr"}});

  // The float color buffer extensions also enable EXT_float_blend where ANGLE supports it, as the EXT_float_blend spec requires.
  if (createWebGL2Context) {
    webGLToOptionalANGLEExtensions.insert({"EXT_color_buffer_float", {"GL_EXT_float_blend"}});
  } else {
    // OES_texture_float also makes float textures renderable where ANGLE can, as browsers do for content written before WEBGL_color_buffer_float. The conformance tests allow float textures that can't be rendered to, as with OpenGL ES drivers and RGB32F.
    webGLToOptionalANGLEExtensions.insert(
        {"OES_texture_float",
         {"GL_CHROMIUM_color_buffer_float_rgba", "GL_CHROMIUM_color_buffer_float_rgb",
          "GL_EXT_float_blend"}});
    webGLToOptionalANGLEExtensions.insert({"WEBGL_color_buffer_float", {"GL_EXT_float_blend"}});
    // As the OES_texture_half_float spec requires, it also enables EXT_color_buffer_half_float where ANGLE supports it.
    webGLToOptionalANGLEExtensions.insert(
        {"OES_texture_half_float", {"GL_EXT_color_buffer_half_float"}});
  }

  for (const auto &iter : webGLToANGLEExtensions) {
    const std::string &webGLExtension = iter.first;
    const std::vector<std::string> &angleExtensions = iter.second;
    if (ContextSupportsExtensions(this, angleExtensions)) {
      supportedWebGLExtensions.insert(webGLExtension);
    }
  }

#if defined(RENDERDOC_ENABLED)
  if (rdoc_api) {
    rdoc_api->StartFrameCapture(NULL, NULL);
  }
#endif
}

bool WebGLRenderingContext::setActive() {
  if (state == GLCONTEXT_STATE_LOST) {
    // No context is current while a lost context is ACTIVE, so that its calls do nothing, as they do for a context that ANGLE has lost, rather than reach another context. ANGLE releases the current context even when the display's device is lost.
    if (this != ACTIVE) {
      eglMakeCurrent(display, EGL_NO_SURFACE, EGL_NO_SURFACE, EGL_NO_CONTEXT);
      ACTIVE = this;
    }
    return true;
  }
  if (state != GLCONTEXT_STATE_OK) {
    return false;
  }
  if (this == ACTIVE) {
    return true;
  }
  if (!eglMakeCurrent(display, surface, surface, context)) {
    // As in the constructor, the context that was current may not be any more.
    ACTIVE = NULL;
    // ANGLE won't make a context current once its device is lost, as after a GPU reset on Direct3D 11 or Vulkan, which loses the context. Its calls then do nothing until the JavaScript finds that it's lost, rather than throw.
    if (eglGetError() == EGL_CONTEXT_LOST) {
      state = GLCONTEXT_STATE_LOST;
      return setActive();
    }
    state = GLCONTEXT_STATE_ERROR;
    return false;
  }
  ACTIVE = this;
  return true;
}

GLenum WebGLRenderingContext::getGraphicsResetStatus() {
  if (state == GLCONTEXT_STATE_LOST) {
    return GL_UNKNOWN_CONTEXT_RESET;
  }
  if (resetNotification) {
    return glGetGraphicsResetStatusEXT();
  }
  // Without reset notification, glGetGraphicsResetStatusEXT always gives NO_ERROR, but ANGLE still loses the context itself, as newer ANGLE does a WebGL context's after an error from the driver, and the context's calls then set CONTEXT_LOST.
  // A call that saved GL's errors, as the JavaScript does around some of its calls, may have taken that CONTEXT_LOST into errorSet already.
  auto lost = errorSet.find(GL_CONTEXT_LOST);
  if (lost != errorSet.end()) {
    errorSet.erase(lost);
    return GL_UNKNOWN_CONTEXT_RESET;
  }
  // Or no call may have set it since ANGLE lost the context, as when the call that lost it set the driver's error instead, such as OUT_OF_MEMORY. A query, which ANGLE answers with CONTEXT_LOST on a lost context, sets it now.
  GLint activeTexture = 0;
  glGetIntegerv(GL_ACTIVE_TEXTURE, &activeTexture);
  // Then this reads the errors GL has, and keeps the others for getError. GL has at most one of each kind of error, so the loop ends long before its limit.
  for (int i = 0; i < 16; i++) {
    GLenum error = glGetError();
    if (error == GL_NO_ERROR) {
      break;
    }
    if (error == GL_CONTEXT_LOST) {
      return GL_UNKNOWN_CONTEXT_RESET;
    }
    setError(error);
  }
  return GL_NO_ERROR;
}

void WebGLRenderingContext::setError(GLenum error) {
  if (error == GL_NO_ERROR || errorSet.count(error) > 0) {
    return;
  }
  errorSet.insert(error);
}

void WebGLRenderingContext::dispose() {

  // Finish RenderDoc frame capture
#if defined(RENDERDOC_ENABLED)
  if (rdoc_api) {
    rdoc_api->EndFrameCapture(NULL, NULL);
  }
#endif

  // Unregister context
  unregisterContext();

  // A lost context's calls run with no context current, so it makes its EGL context current here to delete its objects. Its textures are its display's share group's, which would keep them until the display is terminated, and ANGLE runs the calls of a context it lost itself once that's made current again, as after a GPU reset or running out of memory. A context whose display ResetDisplay terminated has nothing left to delete.
  // A context on a display whose device is lost can't be made current, so its textures stay until ResetDisplay terminates the display, when a context is next created on it.
  if (state == GLCONTEXT_STATE_LOST) {
    if (context == EGL_NO_CONTEXT || !eglMakeCurrent(display, surface, surface, context)) {
      objects.clear();
    }
    ACTIVE = NULL;
  } else if (!setActive()) {
    state = GLCONTEXT_STATE_ERROR;
    return;
  }

  // Update state
  state = GLCONTEXT_STATE_DESTROY;

  // Destroy all object references
  for (std::map<std::pair<GLuint, GLObjectType>, bool>::iterator iter = objects.begin();
       iter != objects.end(); ++iter) {

    GLuint obj = iter->first.first;

    switch (iter->first.second) {
    case GLOBJECT_TYPE_PROGRAM:
      glDeleteProgram(obj);
      break;
    case GLOBJECT_TYPE_BUFFER:
      glDeleteBuffers(1, &obj);
      break;
    case GLOBJECT_TYPE_FRAMEBUFFER:
      glDeleteFramebuffers(1, &obj);
      break;
    case GLOBJECT_TYPE_RENDERBUFFER:
      glDeleteRenderbuffers(1, &obj);
      break;
    case GLOBJECT_TYPE_SHADER:
      glDeleteShader(obj);
      break;
    case GLOBJECT_TYPE_TEXTURE:
      glDeleteTextures(1, &obj);
      break;
    case GLOBJECT_TYPE_VERTEX_ARRAY:
      glDeleteVertexArraysOES(1, &obj);
      break;
    default:
      break;
    }
  }

  // Deactivate context
  eglMakeCurrent(display, EGL_NO_SURFACE, EGL_NO_SURFACE, EGL_NO_CONTEXT);
  ACTIVE = NULL;

  // Destroy surface and context, unless ResetDisplay destroyed them already.
  if (surface != EGL_NO_SURFACE) {
    eglDestroySurface(display, surface);
  }
  if (context != EGL_NO_CONTEXT) {
    eglDestroyContext(display, context);
  }
}

WebGLRenderingContext::~WebGLRenderingContext() { dispose(); }

GL_METHOD(SetError) {
  GL_BOILERPLATE;
  inst->setError((GLenum)(Nan::To<int32_t>(info[0]).ToChecked()));
}

GL_METHOD(DisposeAll) {
  Nan::HandleScope();

  while (CONTEXT_LIST_HEAD) {
    CONTEXT_LIST_HEAD->dispose();
  }

  for (const auto &entry : WebGLRenderingContext::DISPLAYS) {
    eglTerminate(entry.second);
  }
  WebGLRenderingContext::DISPLAYS.clear();
}

GL_METHOD(New) {
  Nan::HandleScope();

  // The type of context, as createGL's contextType option names it. The JavaScript checks it, so another value is a bug.
  std::string contextType = info[0]->IsString() ? *Nan::Utf8String(info[0]) : "";
  if (contextType != "webgl" && contextType != "webgl2") {
    return Nan::ThrowTypeError(("Unknown context type " + contextType + ".").c_str());
  }
  bool createWebGL2Context = contextType == "webgl2";
  // The backend's name, or an empty string or undefined for ANGLE's default display.
  std::string backend = info[1]->IsString() ? *Nan::Utf8String(info[1]) : "";
  // Whether the context's powerPreference is 'high-performance'.
  bool highPerformance = info[2]->IsTrue();

  WebGLRenderingContext *instance =
      new WebGLRenderingContext(createWebGL2Context, backend, highPerformance);

  if (instance->state != GLCONTEXT_STATE_OK) {
    // The JavaScript lists the message under the backend, so it's only the reason.
    std::string message =
        instance->errorMessage.empty() ? "Couldn't create the context" : instance->errorMessage;
    delete instance;
    return Nan::ThrowError(message.c_str());
  }

  instance->Wrap(info.This());

  if (createWebGL2Context) {
    BindWebGL2(info);
  }

  info.GetReturnValue().Set(info.This());
}

GL_METHOD(Destroy) {
  GL_BOILERPLATE

  inst->dispose();
}

GL_METHOD(Uniform1f) {
  GL_BOILERPLATE;

  int location = Nan::To<int32_t>(info[0]).ToChecked();
  float x = (float)Nan::To<double>(info[1]).ToChecked();

  glUniform1f(location, x);
}

GL_METHOD(Uniform2f) {
  GL_BOILERPLATE;

  GLint location = Nan::To<int32_t>(info[0]).ToChecked();
  GLfloat x = static_cast<GLfloat>(Nan::To<double>(info[1]).ToChecked());
  GLfloat y = static_cast<GLfloat>(Nan::To<double>(info[2]).ToChecked());

  glUniform2f(location, x, y);
}

GL_METHOD(Uniform3f) {
  GL_BOILERPLATE;

  GLint location = Nan::To<int32_t>(info[0]).ToChecked();
  GLfloat x = static_cast<GLfloat>(Nan::To<double>(info[1]).ToChecked());
  GLfloat y = static_cast<GLfloat>(Nan::To<double>(info[2]).ToChecked());
  GLfloat z = static_cast<GLfloat>(Nan::To<double>(info[3]).ToChecked());

  glUniform3f(location, x, y, z);
}

GL_METHOD(Uniform4f) {
  GL_BOILERPLATE;

  GLint location = Nan::To<int32_t>(info[0]).ToChecked();
  GLfloat x = static_cast<GLfloat>(Nan::To<double>(info[1]).ToChecked());
  GLfloat y = static_cast<GLfloat>(Nan::To<double>(info[2]).ToChecked());
  GLfloat z = static_cast<GLfloat>(Nan::To<double>(info[3]).ToChecked());
  GLfloat w = static_cast<GLfloat>(Nan::To<double>(info[4]).ToChecked());

  glUniform4f(location, x, y, z, w);
}

GL_METHOD(Uniform1i) {
  GL_BOILERPLATE;

  GLint location = Nan::To<int32_t>(info[0]).ToChecked();
  GLint x = Nan::To<int32_t>(info[1]).ToChecked();

  glUniform1i(location, x);
}

GL_METHOD(Uniform2i) {
  GL_BOILERPLATE;

  GLint location = Nan::To<int32_t>(info[0]).ToChecked();
  GLint x = Nan::To<int32_t>(info[1]).ToChecked();
  GLint y = Nan::To<int32_t>(info[2]).ToChecked();

  glUniform2i(location, x, y);
}

GL_METHOD(Uniform3i) {
  GL_BOILERPLATE;

  GLint location = Nan::To<int32_t>(info[0]).ToChecked();
  GLint x = Nan::To<int32_t>(info[1]).ToChecked();
  GLint y = Nan::To<int32_t>(info[2]).ToChecked();
  GLint z = Nan::To<int32_t>(info[3]).ToChecked();

  glUniform3i(location, x, y, z);
}

GL_METHOD(Uniform4i) {
  GL_BOILERPLATE;

  GLint location = Nan::To<int32_t>(info[0]).ToChecked();
  GLint x = Nan::To<int32_t>(info[1]).ToChecked();
  GLint y = Nan::To<int32_t>(info[2]).ToChecked();
  GLint z = Nan::To<int32_t>(info[3]).ToChecked();
  GLint w = Nan::To<int32_t>(info[4]).ToChecked();

  glUniform4i(location, x, y, z, w);
}

GL_METHOD(PixelStorei) {
  GL_BOILERPLATE;

  GLenum pname = Nan::To<int32_t>(info[0]).ToChecked();
  GLenum param = Nan::To<int32_t>(info[1]).ToChecked();

  // Handle WebGL specific extensions
  switch (pname) {
  case 0x9240:
    inst->unpack_flip_y = param != 0;
    break;

  case 0x9241:
    inst->unpack_premultiply_alpha = param != 0;
    break;

  case 0x9243:
    inst->unpack_colorspace_conversion = param;
    break;

  case GL_UNPACK_ALIGNMENT:
    inst->unpack_alignment = param;
    glPixelStorei(pname, param);
    break;

  case GL_MAX_DRAW_BUFFERS_EXT:
    glPixelStorei(pname, param);
    break;

  default:
    glPixelStorei(pname, param);
    break;
  }
}

GL_METHOD(BindAttribLocation) {
  GL_BOILERPLATE;

  GLint program = Nan::To<int32_t>(info[0]).ToChecked();
  GLint index = Nan::To<int32_t>(info[1]).ToChecked();
  Nan::Utf8String name(info[2]);

  glBindAttribLocation(program, index, *name);
}

GLenum WebGLRenderingContext::getError() {
  GLenum error = GL_NO_ERROR;
  if (errorSet.empty()) {
    // A lost context's calls run with no context current, for which GL gives no errors, so it gives CONTEXT_LOST, as GL does for calls to a context that ANGLE has lost.
    error = state == GLCONTEXT_STATE_LOST ? GL_CONTEXT_LOST : glGetError();
  } else {
    error = *errorSet.begin();
    errorSet.erase(errorSet.begin());
  }
  return error;
}

GL_METHOD(GetError) {
  GL_BOILERPLATE;
  info.GetReturnValue().Set(Nan::New<v8::Integer>(inst->getError()));
}

// The context's graphics reset status: NO_ERROR, or why ANGLE lost the context, such as GUILTY_CONTEXT_RESET. A context without reset notification has no reason, so it's UNKNOWN_CONTEXT_RESET once ANGLE has lost the context.
GL_METHOD(GetGraphicsResetStatus) {
  GL_BOILERPLATE;
  info.GetReturnValue().Set(Nan::New<v8::Integer>(inst->getGraphicsResetStatus()));
}

// Makes the context's calls do nothing, as a lost context's do, until it's destroyed. The JavaScript does that when it finds that ANGLE has lost the context, and destroys it after the task, so that a method that found it partway through finishes rather than throw.
GL_METHOD(MarkLost) {
  GL_BOILERPLATE;
  if (inst->state == GLCONTEXT_STATE_OK) {
    inst->state = GLCONTEXT_STATE_LOST;
    // So that the next call releases the context, as setActive does for a lost one.
    ACTIVE = NULL;
  }
}

// Loses the context in ANGLE through GL_CHROMIUM_lose_context, as ANGLE loses it after a GPU reset, or after an error from the driver.
static void LoseInANGLE(WebGLRenderingContext *inst) {
  if (inst->requestableExtensions.count("GL_CHROMIUM_lose_context")) {
    glRequestExtensionANGLE("GL_CHROMIUM_lose_context");
  }
  glLoseContextCHROMIUM(GL_GUILTY_CONTEXT_RESET, GL_INNOCENT_CONTEXT_RESET);
}

// For tests: loses the context in ANGLE, as a GPU reset does, and returns true, or returns false for a context without reset notification, which ANGLE doesn't lose after a GPU reset, since it doesn't learn of one.
// With a truthy argument, it then also terminates its display, as headless-gl does when the display's device was lost, which loses the other contexts on it.
GL_METHOD(SimulateResetForTesting) {
  GL_BOILERPLATE;
  if (!inst->resetNotification) {
    info.GetReturnValue().Set(Nan::False());
    return;
  }
  LoseInANGLE(inst);
  if (Nan::To<bool>(info[0]).FromMaybe(false)) {
    ResetDisplay(inst->displayKey, inst->display);
  }
  info.GetReturnValue().Set(Nan::True());
}

// For tests: loses the context in ANGLE, as newer ANGLE does after an error from the driver, with or without reset notification.
GL_METHOD(LoseInANGLEForTesting) {
  GL_BOILERPLATE;
  LoseInANGLE(inst);
}

GL_METHOD(VertexAttribDivisorANGLE) {
  GL_BOILERPLATE;

  GLuint index = Nan::To<uint32_t>(info[0]).ToChecked();
  GLuint divisor = Nan::To<uint32_t>(info[1]).ToChecked();

  glVertexAttribDivisorANGLE(index, divisor);
}

GL_METHOD(DrawArraysInstancedANGLE) {
  GL_BOILERPLATE;

  GLenum mode = Nan::To<int32_t>(info[0]).ToChecked();
  GLint first = Nan::To<int32_t>(info[1]).ToChecked();
  GLuint count = Nan::To<uint32_t>(info[2]).ToChecked();
  GLuint icount = Nan::To<uint32_t>(info[3]).ToChecked();

  glDrawArraysInstancedANGLE(mode, first, count, icount);
  inst->markDrawingBufferChanged();
  RENDERDOC_COUNTER();
}

GL_METHOD(DrawElementsInstancedANGLE) {
  GL_BOILERPLATE;

  GLenum mode = Nan::To<int32_t>(info[0]).ToChecked();
  GLint count = Nan::To<int32_t>(info[1]).ToChecked();
  GLenum type = Nan::To<int32_t>(info[2]).ToChecked();
  GLint offset = Nan::To<int32_t>(info[3]).ToChecked();
  GLuint icount = Nan::To<uint32_t>(info[4]).ToChecked();

  glDrawElementsInstancedANGLE(mode, count, type,
                               reinterpret_cast<GLvoid *>(static_cast<uintptr_t>(offset)), icount);
  inst->markDrawingBufferChanged();
  RENDERDOC_COUNTER();
}

GL_METHOD(DrawArrays) {
  GL_BOILERPLATE;

  GLenum mode = Nan::To<int32_t>(info[0]).ToChecked();
  GLint first = Nan::To<int32_t>(info[1]).ToChecked();
  GLint count = Nan::To<int32_t>(info[2]).ToChecked();

  glDrawArrays(mode, first, count);
  inst->markDrawingBufferChanged();
  RENDERDOC_COUNTER();
}

GL_METHOD(UniformMatrix2fv) {
  GL_BOILERPLATE;
  SetUniformMatrices(info, "UniformMatrix2fv", 4, glUniformMatrix2fv);
}

GL_METHOD(UniformMatrix3fv) {
  GL_BOILERPLATE;
  SetUniformMatrices(info, "UniformMatrix3fv", 9, glUniformMatrix3fv);
}

GL_METHOD(UniformMatrix4fv) {
  GL_BOILERPLATE;
  SetUniformMatrices(info, "UniformMatrix4fv", 16, glUniformMatrix4fv);
}

GL_METHOD(GenerateMipmap) {
  GL_BOILERPLATE;

  GLint target = Nan::To<int32_t>(info[0]).ToChecked();
  glGenerateMipmap(target);
}

GL_METHOD(GetAttribLocation) {
  GL_BOILERPLATE;

  GLint program = Nan::To<int32_t>(info[0]).ToChecked();
  Nan::Utf8String name(info[1]);

  GLint result = glGetAttribLocation(program, *name);

  info.GetReturnValue().Set(Nan::New<v8::Integer>(result));
}

GL_METHOD(DepthFunc) {
  GL_BOILERPLATE;

  glDepthFunc(Nan::To<int32_t>(info[0]).ToChecked());
}

GL_METHOD(Viewport) {
  GL_BOILERPLATE;

  GLint x = Nan::To<int32_t>(info[0]).ToChecked();
  GLint y = Nan::To<int32_t>(info[1]).ToChecked();
  GLsizei width = Nan::To<int32_t>(info[2]).ToChecked();
  GLsizei height = Nan::To<int32_t>(info[3]).ToChecked();

  glViewport(x, y, width, height);
}

GL_METHOD(CreateShader) {
  GL_BOILERPLATE;

  GLuint shader = glCreateShader(Nan::To<int32_t>(info[0]).ToChecked());
  inst->registerGLObj(GLOBJECT_TYPE_SHADER, shader);

  info.GetReturnValue().Set(Nan::New<v8::Integer>(shader));
}

GL_METHOD(ShaderSource) {
  GL_BOILERPLATE;

  GLint id = Nan::To<int32_t>(info[0]).ToChecked();
  Nan::Utf8String code(info[1]);

  const char *codes[] = {*code};
  GLint length = code.length();

  glShaderSource(id, 1, codes, &length);
}

GL_METHOD(CompileShader) {
  GL_BOILERPLATE;

  glCompileShader(Nan::To<int32_t>(info[0]).ToChecked());
}

GL_METHOD(FrontFace) {
  GL_BOILERPLATE;

  glFrontFace(Nan::To<int32_t>(info[0]).ToChecked());
}

GL_METHOD(GetShaderParameter) {
  GL_BOILERPLATE;

  GLint shader = Nan::To<int32_t>(info[0]).ToChecked();
  GLenum pname = Nan::To<int32_t>(info[1]).ToChecked();

  GLint value = 0;
  glGetShaderiv(shader, pname, &value);

  info.GetReturnValue().Set(Nan::New<v8::Integer>(value));
}

GL_METHOD(GetShaderInfoLog) {
  GL_BOILERPLATE;

  GLint id = Nan::To<int32_t>(info[0]).ToChecked();

  GLint infoLogLength = 0;
  glGetShaderiv(id, GL_INFO_LOG_LENGTH, &infoLogLength);

  std::vector<char> error(infoLogLength + 1);
  glGetShaderInfoLog(id, infoLogLength + 1, &infoLogLength, error.data());

  info.GetReturnValue().Set(Nan::New<v8::String>(error.data()).ToLocalChecked());
}

// WEBGL_debug_shaders's method, for WebGL1 and WebGL2: the source ANGLE made from the shader's last successful compile, for the backend's own compiler, or '' when there's none.
GL_METHOD(GetTranslatedShaderSourceANGLE) {
  GL_BOILERPLATE;

  GLuint shader = Nan::To<uint32_t>(info[0]).ToChecked();

  // The length includes the null that ends the source, and is 0 when there's no source.
  GLint length = 0;
  glGetShaderiv(shader, GL_TRANSLATED_SHADER_SOURCE_LENGTH_ANGLE, &length);

  std::vector<char> source(std::max(length, 1), '\0');
  glGetTranslatedShaderSourceANGLE(shader, static_cast<GLsizei>(source.size()), nullptr,
                                   source.data());

  info.GetReturnValue().Set(Nan::New<v8::String>(source.data()).ToLocalChecked());
}

GL_METHOD(CreateProgram) {
  GL_BOILERPLATE;

  GLuint program = glCreateProgram();
  inst->registerGLObj(GLOBJECT_TYPE_PROGRAM, program);

  info.GetReturnValue().Set(Nan::New<v8::Integer>(program));
}

GL_METHOD(AttachShader) {
  GL_BOILERPLATE;

  GLint program = Nan::To<int32_t>(info[0]).ToChecked();
  GLint shader = Nan::To<int32_t>(info[1]).ToChecked();

  glAttachShader(program, shader);
}

GL_METHOD(ValidateProgram) {
  GL_BOILERPLATE;

  glValidateProgram(Nan::To<int32_t>(info[0]).ToChecked());
}

GL_METHOD(LinkProgram) {
  GL_BOILERPLATE;

  glLinkProgram(Nan::To<int32_t>(info[0]).ToChecked());
}

GL_METHOD(GetProgramParameter) {
  GL_BOILERPLATE;

  GLint program = Nan::To<int32_t>(info[0]).ToChecked();
  GLenum pname = (GLenum)(Nan::To<int32_t>(info[1]).ToChecked());
  GLint value = 0;

  glGetProgramiv(program, pname, &value);

  info.GetReturnValue().Set(Nan::New<v8::Integer>(value));
}

GL_METHOD(GetUniformLocation) {
  GL_BOILERPLATE;

  GLint program = Nan::To<int32_t>(info[0]).ToChecked();
  Nan::Utf8String name(info[1]);

  info.GetReturnValue().Set(Nan::New<v8::Integer>(glGetUniformLocation(program, *name)));
}

GL_METHOD(ClearColor) {
  GL_BOILERPLATE;

  GLfloat red = static_cast<GLfloat>(Nan::To<double>(info[0]).ToChecked());
  GLfloat green = static_cast<GLfloat>(Nan::To<double>(info[1]).ToChecked());
  GLfloat blue = static_cast<GLfloat>(Nan::To<double>(info[2]).ToChecked());
  GLfloat alpha = static_cast<GLfloat>(Nan::To<double>(info[3]).ToChecked());

  glClearColor(red, green, blue, alpha);
}

GL_METHOD(ClearDepth) {
  GL_BOILERPLATE;

  GLfloat depth = static_cast<GLfloat>(Nan::To<double>(info[0]).ToChecked());

  glClearDepthf(depth);
}

// Two specific enums are accepted by ANGLE when they shouldn't be. This shows up
// for headless, but not browsers, because browsers do additional validation.
// The ANGLE fix is to make EXT_multisample_compatibility "enableable".
bool IsBuggedANGLECap(GLenum cap) { return cap == GL_MULTISAMPLE || cap == GL_SAMPLE_ALPHA_TO_ONE; }

GL_METHOD(Disable) {
  GL_BOILERPLATE;

  GLenum cap = Nan::To<int32_t>(info[0]).ToChecked();

  if (IsBuggedANGLECap(cap)) {
    inst->setError(GL_INVALID_ENUM);
  } else {
    glDisable(cap);
  }
}

GL_METHOD(Enable) {
  GL_BOILERPLATE;

  GLenum cap = Nan::To<int32_t>(info[0]).ToChecked();

  if (IsBuggedANGLECap(cap)) {
    inst->setError(GL_INVALID_ENUM);
  } else {
    glEnable(cap);
  }
}

GL_METHOD(CreateTexture) {
  GL_BOILERPLATE;

  GLuint texture = 0;
  glGenTextures(1, &texture);
  inst->registerGLObj(GLOBJECT_TYPE_TEXTURE, texture);

  info.GetReturnValue().Set(Nan::New<v8::Integer>(texture));
}

GL_METHOD(BindTexture) {
  GL_BOILERPLATE;

  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLint texture = Nan::To<int32_t>(info[1]).ToChecked();

  glBindTexture(target, texture);
}

// Returns the size in bytes of a pixel of the given format and type, or 0 if the combination is unknown.
GLint GetPixelSize(GLenum format, GLenum type) {
  switch (type) {
  case GL_UNSIGNED_SHORT_5_6_5:
  case GL_UNSIGNED_SHORT_4_4_4_4:
  case GL_UNSIGNED_SHORT_5_5_5_1:
    return 2;
  case GL_UNSIGNED_INT_2_10_10_10_REV:
  case GL_UNSIGNED_INT_10F_11F_11F_REV:
  case GL_UNSIGNED_INT_5_9_9_9_REV:
  case GL_UNSIGNED_INT_24_8:
    return 4;
  case GL_FLOAT_32_UNSIGNED_INT_24_8_REV:
    return 8;
  }

  GLint channelSize = 0;
  switch (type) {
  case GL_UNSIGNED_BYTE:
  case GL_BYTE:
    channelSize = 1;
    break;
  case GL_UNSIGNED_SHORT:
  case GL_SHORT:
  case GL_HALF_FLOAT:
  case GL_HALF_FLOAT_OES:
    channelSize = 2;
    break;
  case GL_UNSIGNED_INT:
  case GL_INT:
  case GL_FLOAT:
    channelSize = 4;
    break;
  default:
    return 0;
  }

  switch (format) {
  case GL_ALPHA:
  case GL_LUMINANCE:
  case GL_RED:
  case GL_RED_INTEGER:
  case GL_DEPTH_COMPONENT:
    return channelSize;
  case GL_LUMINANCE_ALPHA:
  case GL_RG:
  case GL_RG_INTEGER:
    return channelSize * 2;
  case GL_RGB:
  case GL_RGB_INTEGER:
  case GL_SRGB_EXT:
    return channelSize * 3;
  case GL_RGBA:
  case GL_RGBA_INTEGER:
  case GL_SRGB_ALPHA_EXT:
    return channelSize * 4;
  }
  return 0;
}

template <typename T> T ReadValue(const uint8_t *data) {
  T value;
  memcpy(&value, data, sizeof(T));
  return value;
}

template <typename T> void WriteValue(uint8_t *data, T value) { memcpy(data, &value, sizeof(T)); }

float HalfToFloat(uint16_t half) {
  int exponent = (half >> 10) & 0x1f;
  int mantissa = half & 0x3ff;
  float value;
  if (exponent == 0) {
    value = std::ldexp(static_cast<float>(mantissa), -24);
  } else if (exponent == 31) {
    value = mantissa == 0 ? INFINITY : NAN;
  } else {
    value = std::ldexp(static_cast<float>(mantissa | 0x400), exponent - 25);
  }
  return (half & 0x8000) ? -value : value;
}

// Rounds to the nearest half float, with ties to even.
uint16_t FloatToHalf(float value) {
  uint32_t bits = std::bit_cast<uint32_t>(value);
  uint16_t sign = (bits >> 16) & 0x8000;
  int exponent = static_cast<int>((bits >> 23) & 0xff) - 127 + 15;
  uint32_t mantissa = bits & 0x7fffff;
  if (((bits >> 23) & 0xff) == 0xff) {
    return sign | 0x7c00 | (mantissa != 0 ? 0x200 : 0);
  }
  if (exponent >= 31) {
    return sign | 0x7c00;
  }
  if (exponent < -10) {
    return sign;
  }

  // Normal half floats drop 13 bits of the mantissa. Subnormal ones also shift in the implicit leading 1.
  int shift = 13;
  uint32_t half = (static_cast<uint32_t>(exponent) << 10) | (mantissa >> 13);
  if (exponent <= 0) {
    mantissa |= 0x800000;
    shift = 14 - exponent;
    half = mantissa >> shift;
  }
  uint32_t remainder = mantissa & ((1u << shift) - 1);
  uint32_t halfway = 1u << (shift - 1);
  if (remainder > halfway || (remainder == halfway && (half & 1))) {
    ++half;
  }
  return sign | static_cast<uint16_t>(half);
}

// Multiplies the color channels of a pixel by its alpha, for UNPACK_PREMULTIPLY_ALPHA_WEBGL. Formats without alpha, and integer formats, are left as they are.
void PremultiplyPixel(GLenum format, GLenum type, uint8_t *pixel) {
  // These types pack all four channels of an RGBA pixel into one value.
  switch (type) {
  case GL_UNSIGNED_SHORT_4_4_4_4: {
    uint16_t value = ReadValue<uint16_t>(pixel);
    uint16_t alpha = value & 0xf;
    uint16_t r = (value >> 12) * alpha / 15;
    uint16_t g = ((value >> 8) & 0xf) * alpha / 15;
    uint16_t b = ((value >> 4) & 0xf) * alpha / 15;
    WriteValue<uint16_t>(pixel, (r << 12) | (g << 8) | (b << 4) | alpha);
    return;
  }
  case GL_UNSIGNED_SHORT_5_5_5_1:
    // Alpha is 0 or 1, so the color is either cleared or kept.
    if ((ReadValue<uint16_t>(pixel) & 1) == 0) {
      WriteValue<uint16_t>(pixel, 0);
    }
    return;
  case GL_UNSIGNED_INT_2_10_10_10_REV: {
    uint32_t value = ReadValue<uint32_t>(pixel);
    uint32_t alpha = value >> 30;
    uint32_t r = (value & 0x3ff) * alpha / 3;
    uint32_t g = ((value >> 10) & 0x3ff) * alpha / 3;
    uint32_t b = ((value >> 20) & 0x3ff) * alpha / 3;
    WriteValue<uint32_t>(pixel, (alpha << 30) | (b << 20) | (g << 10) | r);
    return;
  }
  }

  int alphaIndex;
  switch (format) {
  case GL_LUMINANCE_ALPHA:
    alphaIndex = 1;
    break;
  case GL_RGBA:
  case GL_SRGB_ALPHA_EXT:
    alphaIndex = 3;
    break;
  default:
    return;
  }

  switch (type) {
  case GL_UNSIGNED_BYTE: {
    float scale = pixel[alphaIndex] / 255.0;
    for (int i = 0; i < alphaIndex; ++i) {
      pixel[i] *= scale;
    }
    break;
  }
  case GL_FLOAT: {
    float alpha = ReadValue<float>(pixel + alphaIndex * 4);
    for (int i = 0; i < alphaIndex; ++i) {
      WriteValue<float>(pixel + i * 4, ReadValue<float>(pixel + i * 4) * alpha);
    }
    break;
  }
  case GL_HALF_FLOAT:
  case GL_HALF_FLOAT_OES: {
    float alpha = HalfToFloat(ReadValue<uint16_t>(pixel + alphaIndex * 2));
    for (int i = 0; i < alphaIndex; ++i) {
      float color = HalfToFloat(ReadValue<uint16_t>(pixel + i * 2));
      WriteValue<uint16_t>(pixel + i * 2, FloatToHalf(color * alpha));
    }
    break;
  }
  }
}

std::vector<uint8_t> WebGLRenderingContext::unpackPixels(GLenum type, GLenum format, GLint width,
                                                         GLint height, const uint8_t *pixels,
                                                         size_t length) {
  GLint pixelSize = GetPixelSize(format, type);
  if (pixelSize == 0 || width <= 0 || height <= 0) {
    return {};
  }

  // WebGL2 can also take pixels from longer rows, and skip pixels and rows before them.
  GLint rowLength = 0;
  GLint skipPixels = 0;
  GLint skipRows = 0;
  if (isWebGL2) {
    glGetIntegerv(GL_UNPACK_ROW_LENGTH, &rowLength);
    glGetIntegerv(GL_UNPACK_SKIP_PIXELS, &skipPixels);
    glGetIntegerv(GL_UNPACK_SKIP_ROWS, &skipRows);
  }

  size_t rowSize = static_cast<size_t>(width) * pixelSize;
  size_t rowStride = static_cast<size_t>(rowLength > 0 ? rowLength : width) * pixelSize;
  rowStride = (rowStride + unpack_alignment - 1) / unpack_alignment * unpack_alignment;
  size_t start =
      static_cast<size_t>(skipRows) * rowStride + static_cast<size_t>(skipPixels) * pixelSize;
  size_t end = start + (height - 1) * rowStride + rowSize;
  if (length < end) {
    return {};
  }

  std::vector<uint8_t> unpacked(pixels, pixels + end);

  if (unpack_flip_y) {
    for (GLint row = 0; row < height; ++row) {
      memcpy(&unpacked[start + (height - 1 - row) * rowStride], pixels + start + row * rowStride,
             rowSize);
    }
  }

  if (unpack_premultiply_alpha) {
    for (GLint row = 0; row < height; ++row) {
      for (GLint col = 0; col < width; ++col) {
        PremultiplyPixel(format, type, &unpacked[start + row * rowStride + col * pixelSize]);
      }
    }
  }

  return unpacked;
}

// On WebGL1, ANGLE takes a sized float format only once its extension for rendering to it is on. OpenGL ES drivers can't render to RGB32F, so there RGB float textures keep the unsized format.
// WebGL2, as OpenGL ES 3.0, takes float textures only in sized formats, and ANGLE sets INVALID_OPERATION for an unsized one with GL_FLOAT, as browsers do.
bool CanSizeFloatingPointFormat(WebGLRenderingContext *inst, GLenum format) {
  if (inst->isWebGL2) {
    return false;
  }
  switch (format) {
  case GL_RGBA:
    return inst->enabledExtensions.count("GL_CHROMIUM_color_buffer_float_rgba") != 0;
  case GL_RGB:
    return inst->enabledExtensions.count("GL_CHROMIUM_color_buffer_float_rgb") != 0;
  default:
    return false;
  }
}

void CallTexImage2D(WebGLRenderingContext *inst, GLenum target, GLint level, GLenum internalformat,
                    GLsizei width, GLsizei height, GLint border, GLenum format, GLenum type,
                    GLsizei bufSize, const void *pixels) {
  // WebGL1 float textures use an unsized format with GL_FLOAT, which ANGLE accepts but only makes color-renderable with the sized format.
  // Uploading with the sized format keeps the texture mutable, unlike texture storage, so it can be resized, mipmapped and used for cube map faces.
  if (type == GL_FLOAT && CanSizeFloatingPointFormat(inst, internalformat)) {
    internalformat = SizeFloatingPointFormat(internalformat);
  }
  glTexImage2DRobustANGLE(target, level, internalformat, width, height, border, format, type,
                          bufSize, pixels);
}

// WebGL2 uploads from the pixel unpack buffer with a byte offset into it in place of the pixels.
// Returns false after setting INVALID_OPERATION when no pixel unpack buffer is bound, so an offset is never read as a pointer.
// Unless the upload is compressed data, which is never flipped or premultiplied, it does the same when UNPACK_FLIP_Y_WEBGL or UNPACK_PREMULTIPLY_ALPHA_WEBGL is set, since pixels in the buffer can't be flipped or premultiplied first.
bool GetUnpackBufferOffset(WebGLRenderingContext *inst, v8::Local<v8::Value> value,
                           const void **offset, bool compressed = false) {
  GLint unpackBuffer = 0;
  glGetIntegerv(GL_PIXEL_UNPACK_BUFFER_BINDING, &unpackBuffer);
  if (unpackBuffer == 0 ||
      (!compressed && (inst->unpack_flip_y || inst->unpack_premultiply_alpha))) {
    inst->setError(GL_INVALID_OPERATION);
    return false;
  }
  *offset =
      reinterpret_cast<const void *>(static_cast<intptr_t>(Nan::To<int64_t>(value).ToChecked()));
  return true;
}

GL_METHOD(TexImage2D) {
  GL_BOILERPLATE;

  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLint level = Nan::To<int32_t>(info[1]).ToChecked();
  GLenum internalformat = Nan::To<int32_t>(info[2]).ToChecked();
  GLsizei width = Nan::To<int32_t>(info[3]).ToChecked();
  GLsizei height = Nan::To<int32_t>(info[4]).ToChecked();
  GLint border = Nan::To<int32_t>(info[5]).ToChecked();
  GLenum format = Nan::To<int32_t>(info[6]).ToChecked();
  GLint type = Nan::To<int32_t>(info[7]).ToChecked();

  if (info[8]->IsNumber()) {
    const void *offset;
    if (GetUnpackBufferOffset(inst, info[8], &offset)) {
      CallTexImage2D(inst, target, level, internalformat, width, height, border, format, type, 0,
                     offset);
    }
    return;
  }

  std::span<uint8_t> pixels = GetArrayBufferViewContents<uint8_t>(info[8]);
  if (pixels.data() && (inst->unpack_flip_y || inst->unpack_premultiply_alpha)) {
    std::vector<uint8_t> unpacked =
        inst->unpackPixels(type, format, width, height, pixels.data(), pixels.size());
    if (!unpacked.empty()) {
      CallTexImage2D(inst, target, level, internalformat, width, height, border, format, type,
                     unpacked.size(), unpacked.data());
      return;
    }
  }
  CallTexImage2D(inst, target, level, internalformat, width, height, border, format, type,
                 pixels.size(), pixels.data());
}

GL_METHOD(TexSubImage2D) {
  GL_BOILERPLATE;

  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLint level = Nan::To<int32_t>(info[1]).ToChecked();
  GLint xoffset = Nan::To<int32_t>(info[2]).ToChecked();
  GLint yoffset = Nan::To<int32_t>(info[3]).ToChecked();
  GLsizei width = Nan::To<int32_t>(info[4]).ToChecked();
  GLsizei height = Nan::To<int32_t>(info[5]).ToChecked();
  GLenum format = Nan::To<int32_t>(info[6]).ToChecked();
  GLenum type = Nan::To<int32_t>(info[7]).ToChecked();

  if (info[8]->IsNumber()) {
    const void *offset;
    if (GetUnpackBufferOffset(inst, info[8], &offset)) {
      glTexSubImage2DRobustANGLE(target, level, xoffset, yoffset, width, height, format, type, 0,
                                 offset);
    }
    return;
  }

  std::span<uint8_t> pixels = GetArrayBufferViewContents<uint8_t>(info[8]);
  if (inst->unpack_flip_y || inst->unpack_premultiply_alpha) {
    if (!pixels.data()) {
      inst->setError(GL_INVALID_OPERATION);
      return;
    }
    std::vector<uint8_t> unpacked =
        inst->unpackPixels(type, format, width, height, pixels.data(), pixels.size());
    if (!unpacked.empty()) {
      glTexSubImage2DRobustANGLE(target, level, xoffset, yoffset, width, height, format, type,
                                 unpacked.size(), unpacked.data());
      return;
    }
  }
  glTexSubImage2DRobustANGLE(target, level, xoffset, yoffset, width, height, format, type,
                             pixels.size(), pixels.data());
}

GL_METHOD(CompressedTexImage2D) {
  GL_BOILERPLATE;

  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLint level = Nan::To<int32_t>(info[1]).ToChecked();
  GLenum internalformat = Nan::To<int32_t>(info[2]).ToChecked();
  GLsizei width = Nan::To<int32_t>(info[3]).ToChecked();
  GLsizei height = Nan::To<int32_t>(info[4]).ToChecked();
  GLint border = Nan::To<int32_t>(info[5]).ToChecked();
  // WebGL2 can pass an image size and an offset into the pixel unpack buffer instead of the data.
  if (info[6]->IsNumber()) {
    const void *offset;
    if (GetUnpackBufferOffset(inst, info[7], &offset, true)) {
      glCompressedTexImage2D(target, level, internalformat, width, height, border,
                             Nan::To<int32_t>(info[6]).ToChecked(), offset);
    }
    return;
  }
  auto data = GetArrayBufferViewContentsOrThrow<uint8_t>(info[6], "CompressedTexImage2D");
  if (!data) {
    return;
  }
  // GL reads imageSize bytes, which is the data's length, and checks it against the format and dimensions. ANGLE exports no robust version of these entry points.
  glCompressedTexImage2D(target, level, internalformat, width, height, border, data->size(),
                         data->data());
}

GL_METHOD(CompressedTexSubImage2D) {
  GL_BOILERPLATE;

  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLint level = Nan::To<int32_t>(info[1]).ToChecked();
  GLint xoffset = Nan::To<int32_t>(info[2]).ToChecked();
  GLint yoffset = Nan::To<int32_t>(info[3]).ToChecked();
  GLsizei width = Nan::To<int32_t>(info[4]).ToChecked();
  GLsizei height = Nan::To<int32_t>(info[5]).ToChecked();
  GLenum format = Nan::To<int32_t>(info[6]).ToChecked();
  if (info[7]->IsNumber()) {
    const void *offset;
    if (GetUnpackBufferOffset(inst, info[8], &offset, true)) {
      glCompressedTexSubImage2D(target, level, xoffset, yoffset, width, height, format,
                                Nan::To<int32_t>(info[7]).ToChecked(), offset);
    }
    return;
  }
  auto data = GetArrayBufferViewContentsOrThrow<uint8_t>(info[7], "CompressedTexSubImage2D");
  if (!data) {
    return;
  }
  glCompressedTexSubImage2D(target, level, xoffset, yoffset, width, height, format, data->size(),
                            data->data());
}

GL_METHOD(TexParameteri) {
  GL_BOILERPLATE;

  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLenum pname = Nan::To<int32_t>(info[1]).ToChecked();
  GLint param = Nan::To<int32_t>(info[2]).ToChecked();

  glTexParameteri(target, pname, param);
}

GL_METHOD(TexParameterf) {
  GL_BOILERPLATE;

  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLenum pname = Nan::To<int32_t>(info[1]).ToChecked();
  GLfloat param = static_cast<GLfloat>(Nan::To<double>(info[2]).ToChecked());

  glTexParameterf(target, pname, param);
}

GL_METHOD(Clear) {
  GL_BOILERPLATE;

  glClear(Nan::To<int32_t>(info[0]).ToChecked());
  inst->markDrawingBufferChanged();
}

GL_METHOD(UseProgram) {
  GL_BOILERPLATE;

  glUseProgram(Nan::To<int32_t>(info[0]).ToChecked());
}

GL_METHOD(CreateBuffer) {
  GL_BOILERPLATE;

  GLuint buffer = 0;
  glGenBuffers(1, &buffer);
  inst->registerGLObj(GLOBJECT_TYPE_BUFFER, buffer);

  info.GetReturnValue().Set(Nan::New<v8::Integer>(buffer));
}

GL_METHOD(BindBuffer) {
  GL_BOILERPLATE;

  GLenum target = (GLenum)Nan::To<int32_t>(info[0]).ToChecked();
  GLuint buffer = (GLuint)Nan::To<uint32_t>(info[1]).ToChecked();

  glBindBuffer(target, buffer);
}

GL_METHOD(CreateFramebuffer) {
  GL_BOILERPLATE;

  GLuint buffer = 0;
  glGenFramebuffers(1, &buffer);
  inst->registerGLObj(GLOBJECT_TYPE_FRAMEBUFFER, buffer);

  info.GetReturnValue().Set(Nan::New<v8::Integer>(buffer));
}

GL_METHOD(BindFramebuffer) {
  GL_BOILERPLATE;

  GLint target = (GLint)Nan::To<int32_t>(info[0]).ToChecked();
  GLint buffer = (GLint)(Nan::To<int32_t>(info[1]).ToChecked());

  glBindFramebuffer(target, buffer);
}

GL_METHOD(FramebufferTexture2D) {
  GL_BOILERPLATE;

  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLenum attachment = Nan::To<int32_t>(info[1]).ToChecked();
  GLint textarget = Nan::To<int32_t>(info[2]).ToChecked();
  GLint texture = Nan::To<int32_t>(info[3]).ToChecked();
  GLint level = Nan::To<int32_t>(info[4]).ToChecked();

  glFramebufferTexture2D(target, attachment, textarget, texture, level);
}

GL_METHOD(BufferData) {
  GL_BOILERPLATE;

  GLint target = Nan::To<int32_t>(info[0]).ToChecked();
  GLenum usage = Nan::To<int32_t>(info[2]).ToChecked();

  if (info[1]->IsObject()) {
    std::span<uint8_t> data = GetArrayBufferViewContents<uint8_t>(info[1]);
    glBufferData(target, data.size(), data.data(), usage);
  } else if (info[1]->IsNumber()) {
    glBufferData(target, Nan::To<int32_t>(info[1]).ToChecked(), NULL, usage);
  }
}

GL_METHOD(BufferSubData) {
  GL_BOILERPLATE;

  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLint offset = Nan::To<int32_t>(info[1]).ToChecked();
  std::span<uint8_t> data = GetArrayBufferViewContents<uint8_t>(info[2]);

  glBufferSubData(target, offset, data.size(), data.data());
}

GL_METHOD(BlendEquation) {
  GL_BOILERPLATE;

  GLenum mode = Nan::To<int32_t>(info[0]).ToChecked();

  glBlendEquation(mode);
}

GL_METHOD(BlendFunc) {
  GL_BOILERPLATE;

  GLenum sfactor = Nan::To<int32_t>(info[0]).ToChecked();
  GLenum dfactor = Nan::To<int32_t>(info[1]).ToChecked();

  glBlendFunc(sfactor, dfactor);
}

GL_METHOD(EnableVertexAttribArray) {
  GL_BOILERPLATE;

  glEnableVertexAttribArray(Nan::To<int32_t>(info[0]).ToChecked());
}

GL_METHOD(VertexAttribPointer) {
  GL_BOILERPLATE;

  GLint index = Nan::To<int32_t>(info[0]).ToChecked();
  GLint size = Nan::To<int32_t>(info[1]).ToChecked();
  GLenum type = Nan::To<int32_t>(info[2]).ToChecked();
  GLboolean normalized = Nan::To<bool>(info[3]).ToChecked();
  GLint stride = Nan::To<int32_t>(info[4]).ToChecked();
  size_t offset = Nan::To<uint32_t>(info[5]).ToChecked();

  glVertexAttribPointer(index, size, type, normalized, stride, reinterpret_cast<GLvoid *>(offset));
}

GL_METHOD(ActiveTexture) {
  GL_BOILERPLATE;

  glActiveTexture(Nan::To<int32_t>(info[0]).ToChecked());
}

GL_METHOD(DrawElements) {
  GL_BOILERPLATE;

  GLenum mode = Nan::To<int32_t>(info[0]).ToChecked();
  GLint count = Nan::To<int32_t>(info[1]).ToChecked();
  GLenum type = Nan::To<int32_t>(info[2]).ToChecked();
  GLintptr offset = Nan::To<int64_t>(info[3]).ToChecked();

  glDrawElements(mode, count, type, reinterpret_cast<const void *>(offset));
  inst->markDrawingBufferChanged();
  RENDERDOC_COUNTER();
}

GL_METHOD(Flush) {
  GL_BOILERPLATE;

  glFlush();
}

GL_METHOD(Finish) {
  GL_BOILERPLATE;

  glFinish();
}

GL_METHOD(VertexAttrib1f) {
  GL_BOILERPLATE;

  GLuint index = Nan::To<int32_t>(info[0]).ToChecked();
  GLfloat x = static_cast<GLfloat>(Nan::To<double>(info[1]).ToChecked());

  glVertexAttrib1f(index, x);
}

GL_METHOD(VertexAttrib2f) {
  GL_BOILERPLATE;

  GLuint index = Nan::To<int32_t>(info[0]).ToChecked();
  GLfloat x = static_cast<GLfloat>(Nan::To<double>(info[1]).ToChecked());
  GLfloat y = static_cast<GLfloat>(Nan::To<double>(info[2]).ToChecked());

  glVertexAttrib2f(index, x, y);
}

GL_METHOD(VertexAttrib3f) {
  GL_BOILERPLATE;

  GLuint index = Nan::To<int32_t>(info[0]).ToChecked();
  GLfloat x = static_cast<GLfloat>(Nan::To<double>(info[1]).ToChecked());
  GLfloat y = static_cast<GLfloat>(Nan::To<double>(info[2]).ToChecked());
  GLfloat z = static_cast<GLfloat>(Nan::To<double>(info[3]).ToChecked());

  glVertexAttrib3f(index, x, y, z);
}

GL_METHOD(VertexAttrib4f) {
  GL_BOILERPLATE;

  GLuint index = Nan::To<int32_t>(info[0]).ToChecked();
  GLfloat x = static_cast<GLfloat>(Nan::To<double>(info[1]).ToChecked());
  GLfloat y = static_cast<GLfloat>(Nan::To<double>(info[2]).ToChecked());
  GLfloat z = static_cast<GLfloat>(Nan::To<double>(info[3]).ToChecked());
  GLfloat w = static_cast<GLfloat>(Nan::To<double>(info[4]).ToChecked());

  glVertexAttrib4f(index, x, y, z, w);
}

GL_METHOD(BlendColor) {
  GL_BOILERPLATE;

  GLclampf r = static_cast<GLclampf>(Nan::To<double>(info[0]).ToChecked());
  GLclampf g = static_cast<GLclampf>(Nan::To<double>(info[1]).ToChecked());
  GLclampf b = static_cast<GLclampf>(Nan::To<double>(info[2]).ToChecked());
  GLclampf a = static_cast<GLclampf>(Nan::To<double>(info[3]).ToChecked());

  glBlendColor(r, g, b, a);
}

GL_METHOD(BlendEquationSeparate) {
  GL_BOILERPLATE;

  GLenum mode_rgb = Nan::To<int32_t>(info[0]).ToChecked();
  GLenum mode_alpha = Nan::To<int32_t>(info[1]).ToChecked();

  glBlendEquationSeparate(mode_rgb, mode_alpha);
}

GL_METHOD(BlendFuncSeparate) {
  GL_BOILERPLATE;

  GLenum src_rgb = Nan::To<int32_t>(info[0]).ToChecked();
  GLenum dst_rgb = Nan::To<int32_t>(info[1]).ToChecked();
  GLenum src_alpha = Nan::To<int32_t>(info[2]).ToChecked();
  GLenum dst_alpha = Nan::To<int32_t>(info[3]).ToChecked();

  glBlendFuncSeparate(src_rgb, dst_rgb, src_alpha, dst_alpha);
}

GL_METHOD(ClearStencil) {
  GL_BOILERPLATE;

  GLint s = Nan::To<int32_t>(info[0]).ToChecked();

  glClearStencil(s);
}

GL_METHOD(ColorMask) {
  GL_BOILERPLATE;

  GLboolean r = (Nan::To<bool>(info[0]).ToChecked());
  GLboolean g = (Nan::To<bool>(info[1]).ToChecked());
  GLboolean b = (Nan::To<bool>(info[2]).ToChecked());
  GLboolean a = (Nan::To<bool>(info[3]).ToChecked());

  glColorMask(r, g, b, a);
}

GL_METHOD(CopyTexImage2D) {
  GL_BOILERPLATE;
  DrawingBufferReadScope drawingBufferRead(inst);

  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLint level = Nan::To<int32_t>(info[1]).ToChecked();
  GLenum internalformat = Nan::To<int32_t>(info[2]).ToChecked();
  GLint x = Nan::To<int32_t>(info[3]).ToChecked();
  GLint y = Nan::To<int32_t>(info[4]).ToChecked();
  GLsizei width = Nan::To<int32_t>(info[5]).ToChecked();
  GLsizei height = Nan::To<int32_t>(info[6]).ToChecked();
  GLint border = Nan::To<int32_t>(info[7]).ToChecked();

  glCopyTexImage2D(target, level, internalformat, x, y, width, height, border);
}

GL_METHOD(CopyTexSubImage2D) {
  GL_BOILERPLATE;
  DrawingBufferReadScope drawingBufferRead(inst);

  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLint level = Nan::To<int32_t>(info[1]).ToChecked();
  GLint xoffset = Nan::To<int32_t>(info[2]).ToChecked();
  GLint yoffset = Nan::To<int32_t>(info[3]).ToChecked();
  GLint x = Nan::To<int32_t>(info[4]).ToChecked();
  GLint y = Nan::To<int32_t>(info[5]).ToChecked();
  GLsizei width = Nan::To<int32_t>(info[6]).ToChecked();
  GLsizei height = Nan::To<int32_t>(info[7]).ToChecked();

  glCopyTexSubImage2D(target, level, xoffset, yoffset, x, y, width, height);
}

GL_METHOD(CullFace) {
  GL_BOILERPLATE;

  GLenum mode = Nan::To<int32_t>(info[0]).ToChecked();

  glCullFace(mode);
}

GL_METHOD(DepthMask) {
  GL_BOILERPLATE;

  GLboolean flag = (Nan::To<bool>(info[0]).ToChecked());

  glDepthMask(flag);
}

GL_METHOD(DepthRange) {
  GL_BOILERPLATE;

  GLclampf zNear = static_cast<GLclampf>(Nan::To<double>(info[0]).ToChecked());
  GLclampf zFar = static_cast<GLclampf>(Nan::To<double>(info[1]).ToChecked());

  glDepthRangef(zNear, zFar);
}

GL_METHOD(DisableVertexAttribArray) {
  GL_BOILERPLATE;

  GLuint index = Nan::To<int32_t>(info[0]).ToChecked();

  glDisableVertexAttribArray(index);
}

GL_METHOD(Hint) {
  GL_BOILERPLATE;

  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLenum mode = Nan::To<int32_t>(info[1]).ToChecked();

  glHint(target, mode);
}

GL_METHOD(IsEnabled) {
  GL_BOILERPLATE;

  GLenum cap = Nan::To<int32_t>(info[0]).ToChecked();
  bool ret = glIsEnabled(cap) != 0;

  info.GetReturnValue().Set(Nan::New<v8::Boolean>(ret));
}

GL_METHOD(LineWidth) {
  GL_BOILERPLATE;

  GLfloat width = (GLfloat)(Nan::To<double>(info[0]).ToChecked());

  glLineWidth(width);
}

GL_METHOD(PolygonOffset) {
  GL_BOILERPLATE;

  GLfloat factor = static_cast<GLfloat>(Nan::To<double>(info[0]).ToChecked());
  GLfloat units = static_cast<GLfloat>(Nan::To<double>(info[1]).ToChecked());

  glPolygonOffset(factor, units);
}

GL_METHOD(SampleCoverage) {
  GL_BOILERPLATE;

  GLclampf value = static_cast<GLclampf>(Nan::To<double>(info[0]).ToChecked());
  GLboolean invert = (Nan::To<bool>(info[1]).ToChecked());

  glSampleCoverage(value, invert);
}

GL_METHOD(Scissor) {
  GL_BOILERPLATE;

  GLint x = Nan::To<int32_t>(info[0]).ToChecked();
  GLint y = Nan::To<int32_t>(info[1]).ToChecked();
  GLsizei width = Nan::To<int32_t>(info[2]).ToChecked();
  GLsizei height = Nan::To<int32_t>(info[3]).ToChecked();

  glScissor(x, y, width, height);
}

GL_METHOD(StencilFunc) {
  GL_BOILERPLATE;

  GLenum func = Nan::To<int32_t>(info[0]).ToChecked();
  GLint ref = Nan::To<int32_t>(info[1]).ToChecked();
  GLuint mask = Nan::To<uint32_t>(info[2]).ToChecked();

  glStencilFunc(func, ref, mask);
}

GL_METHOD(StencilFuncSeparate) {
  GL_BOILERPLATE;

  GLenum face = Nan::To<int32_t>(info[0]).ToChecked();
  GLenum func = Nan::To<int32_t>(info[1]).ToChecked();
  GLint ref = Nan::To<int32_t>(info[2]).ToChecked();
  GLuint mask = Nan::To<uint32_t>(info[3]).ToChecked();

  glStencilFuncSeparate(face, func, ref, mask);
}

GL_METHOD(StencilMask) {
  GL_BOILERPLATE;

  GLuint mask = Nan::To<uint32_t>(info[0]).ToChecked();

  glStencilMask(mask);
}

GL_METHOD(StencilMaskSeparate) {
  GL_BOILERPLATE;

  GLenum face = Nan::To<int32_t>(info[0]).ToChecked();
  GLuint mask = Nan::To<uint32_t>(info[1]).ToChecked();

  glStencilMaskSeparate(face, mask);
}

GL_METHOD(StencilOp) {
  GL_BOILERPLATE;

  GLenum fail = Nan::To<int32_t>(info[0]).ToChecked();
  GLenum zfail = Nan::To<int32_t>(info[1]).ToChecked();
  GLenum zpass = Nan::To<int32_t>(info[2]).ToChecked();

  glStencilOp(fail, zfail, zpass);
}

GL_METHOD(StencilOpSeparate) {
  GL_BOILERPLATE;

  GLenum face = Nan::To<int32_t>(info[0]).ToChecked();
  GLenum fail = Nan::To<int32_t>(info[1]).ToChecked();
  GLenum zfail = Nan::To<int32_t>(info[2]).ToChecked();
  GLenum zpass = Nan::To<int32_t>(info[3]).ToChecked();

  glStencilOpSeparate(face, fail, zfail, zpass);
}

GL_METHOD(BindRenderbuffer) {
  GL_BOILERPLATE;

  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLuint buffer = Nan::To<uint32_t>(info[1]).ToChecked();

  glBindRenderbuffer(target, buffer);
}

GL_METHOD(CreateRenderbuffer) {
  GL_BOILERPLATE;

  GLuint renderbuffers = 0;
  glGenRenderbuffers(1, &renderbuffers);

  inst->registerGLObj(GLOBJECT_TYPE_RENDERBUFFER, renderbuffers);

  info.GetReturnValue().Set(Nan::New<v8::Integer>(renderbuffers));
}

GL_METHOD(DeleteBuffer) {
  GL_BOILERPLATE;

  GLuint buffer = (GLuint)Nan::To<uint32_t>(info[0]).ToChecked();

  inst->unregisterGLObj(GLOBJECT_TYPE_BUFFER, buffer);

  glDeleteBuffers(1, &buffer);
}

GL_METHOD(DeleteFramebuffer) {
  GL_BOILERPLATE;

  GLuint buffer = Nan::To<uint32_t>(info[0]).ToChecked();

  inst->unregisterGLObj(GLOBJECT_TYPE_FRAMEBUFFER, buffer);

  glDeleteFramebuffers(1, &buffer);
}

GL_METHOD(DeleteProgram) {
  GL_BOILERPLATE;

  GLuint program = Nan::To<uint32_t>(info[0]).ToChecked();

  inst->unregisterGLObj(GLOBJECT_TYPE_PROGRAM, program);

  glDeleteProgram(program);
}

GL_METHOD(DeleteRenderbuffer) {
  GL_BOILERPLATE;

  GLuint renderbuffer = Nan::To<uint32_t>(info[0]).ToChecked();

  inst->unregisterGLObj(GLOBJECT_TYPE_RENDERBUFFER, renderbuffer);

  glDeleteRenderbuffers(1, &renderbuffer);
}

GL_METHOD(DeleteShader) {
  GL_BOILERPLATE;

  GLuint shader = Nan::To<uint32_t>(info[0]).ToChecked();

  inst->unregisterGLObj(GLOBJECT_TYPE_SHADER, shader);

  glDeleteShader(shader);
}

GL_METHOD(DeleteTexture) {
  GL_BOILERPLATE;

  GLuint texture = Nan::To<uint32_t>(info[0]).ToChecked();

  inst->unregisterGLObj(GLOBJECT_TYPE_TEXTURE, texture);

  glDeleteTextures(1, &texture);
}

GL_METHOD(DetachShader) {
  GL_BOILERPLATE;

  GLuint program = Nan::To<uint32_t>(info[0]).ToChecked();
  GLuint shader = Nan::To<uint32_t>(info[1]).ToChecked();

  glDetachShader(program, shader);
}

GL_METHOD(FramebufferRenderbuffer) {
  GL_BOILERPLATE;

  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLenum attachment = Nan::To<int32_t>(info[1]).ToChecked();
  GLenum renderbuffertarget = Nan::To<int32_t>(info[2]).ToChecked();
  GLuint renderbuffer = Nan::To<uint32_t>(info[3]).ToChecked();

  glFramebufferRenderbuffer(target, attachment, renderbuffertarget, renderbuffer);
}

GL_METHOD(GetVertexAttribOffset) {
  GL_BOILERPLATE;

  GLuint index = Nan::To<uint32_t>(info[0]).ToChecked();
  GLenum pname = Nan::To<int32_t>(info[1]).ToChecked();

  void *ret = NULL;
  glGetVertexAttribPointerv(index, pname, &ret);

  GLuint offset = static_cast<GLuint>(reinterpret_cast<size_t>(ret));
  info.GetReturnValue().Set(Nan::New<v8::Integer>(offset));
}

GL_METHOD(IsBuffer) {
  GL_BOILERPLATE;

  info.GetReturnValue().Set(
      Nan::New<v8::Boolean>(glIsBuffer(Nan::To<uint32_t>(info[0]).ToChecked()) != 0));
}

GL_METHOD(IsFramebuffer) {
  GL_BOILERPLATE;

  info.GetReturnValue().Set(
      Nan::New<v8::Boolean>(glIsFramebuffer(Nan::To<uint32_t>(info[0]).ToChecked()) != 0));
}

GL_METHOD(IsProgram) {
  GL_BOILERPLATE;

  info.GetReturnValue().Set(
      Nan::New<v8::Boolean>(glIsProgram(Nan::To<uint32_t>(info[0]).ToChecked()) != 0));
}

GL_METHOD(IsRenderbuffer) {
  GL_BOILERPLATE;

  info.GetReturnValue().Set(
      Nan::New<v8::Boolean>(glIsRenderbuffer(Nan::To<uint32_t>(info[0]).ToChecked()) != 0));
}

GL_METHOD(IsShader) {
  GL_BOILERPLATE;

  info.GetReturnValue().Set(
      Nan::New<v8::Boolean>(glIsShader(Nan::To<uint32_t>(info[0]).ToChecked()) != 0));
}

GL_METHOD(IsTexture) {
  GL_BOILERPLATE;

  info.GetReturnValue().Set(
      Nan::New<v8::Boolean>(glIsTexture(Nan::To<uint32_t>(info[0]).ToChecked()) != 0));
}

GL_METHOD(RenderbufferStorage) {
  GL_BOILERPLATE;

  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLenum internalformat = Nan::To<int32_t>(info[1]).ToChecked();
  GLsizei width = Nan::To<int32_t>(info[2]).ToChecked();
  GLsizei height = Nan::To<int32_t>(info[3]).ToChecked();

  // In WebGL, we map GL_DEPTH_STENCIL to GL_DEPTH24_STENCIL8
  if (internalformat == GL_DEPTH_STENCIL_OES) {
    internalformat = GL_DEPTH24_STENCIL8_OES;
  } else if (internalformat == GL_DEPTH_COMPONENT32_OES) {
    internalformat = inst->preferredDepth;
  }

  glRenderbufferStorage(target, internalformat, width, height);
}

GL_METHOD(ReadPixels) {
  GL_BOILERPLATE;
  DrawingBufferReadScope drawingBufferRead(inst);

  GLint x = Nan::To<int32_t>(info[0]).ToChecked();
  GLint y = Nan::To<int32_t>(info[1]).ToChecked();
  GLsizei width = Nan::To<int32_t>(info[2]).ToChecked();
  GLsizei height = Nan::To<int32_t>(info[3]).ToChecked();
  GLenum format = Nan::To<int32_t>(info[4]).ToChecked();
  GLenum type = Nan::To<int32_t>(info[5]).ToChecked();

  // WebGL2 passes a byte offset into the pixel pack buffer instead of an array.
  // WebGL1 has no pixel pack buffer, so its binding is only queried here.
  if (info[6]->IsNumber()) {
    GLint packBuffer = 0;
    glGetIntegerv(GL_PIXEL_PACK_BUFFER_BINDING, &packBuffer);
    if (packBuffer == 0) {
      inst->setError(GL_INVALID_OPERATION);
      return;
    }
    GLintptr offset = Nan::To<int64_t>(info[6]).ToChecked();
    glReadPixels(x, y, width, height, format, type, reinterpret_cast<void *>(offset));
    return;
  }

  std::span<uint8_t> pixels = GetArrayBufferViewContents<uint8_t>(info[6]);
  glReadPixelsRobustANGLE(x, y, width, height, format, type, pixels.size(), nullptr, nullptr,
                          nullptr, pixels.data());
}

GL_METHOD(GetTexParameter) {
  GL_BOILERPLATE;

  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLenum pname = Nan::To<int32_t>(info[1]).ToChecked();

  // The level of detail limits and anisotropy are floats, which the integer query would round.
  if (pname == GL_TEXTURE_MAX_ANISOTROPY_EXT || pname == GL_TEXTURE_MIN_LOD ||
      pname == GL_TEXTURE_MAX_LOD) {
    GLfloat param_value = 0;
    glGetTexParameterfv(target, pname, &param_value);
    info.GetReturnValue().Set(Nan::New<v8::Number>(param_value));
  } else {
    GLint param_value = 0;
    glGetTexParameteriv(target, pname, &param_value);
    info.GetReturnValue().Set(Nan::New<v8::Integer>(param_value));
  }
}

GL_METHOD(GetActiveAttrib) {
  GL_BOILERPLATE;

  GLuint program = Nan::To<int32_t>(info[0]).ToChecked();
  GLuint index = Nan::To<int32_t>(info[1]).ToChecked();

  GLint maxLength = 0;
  glGetProgramiv(program, GL_ACTIVE_ATTRIBUTE_MAX_LENGTH, &maxLength);

  std::vector<char> name(maxLength);
  GLsizei length = 0;
  GLenum type;
  GLsizei size;
  glGetActiveAttrib(program, index, maxLength, &length, &size, &type, name.data());

  if (length > 0) {
    v8::Local<v8::Object> activeInfo = Nan::New<v8::Object>();
    Nan::Set(activeInfo, Nan::New<v8::String>("size").ToLocalChecked(),
             Nan::New<v8::Integer>(size));
    Nan::Set(activeInfo, Nan::New<v8::String>("type").ToLocalChecked(),
             Nan::New<v8::Integer>(type));
    Nan::Set(activeInfo, Nan::New<v8::String>("name").ToLocalChecked(),
             Nan::New<v8::String>(name.data()).ToLocalChecked());
    info.GetReturnValue().Set(activeInfo);
  } else {
    info.GetReturnValue().SetNull();
  }
}

GL_METHOD(GetActiveUniform) {
  GL_BOILERPLATE;

  GLuint program = Nan::To<int32_t>(info[0]).ToChecked();
  GLuint index = Nan::To<int32_t>(info[1]).ToChecked();

  GLint maxLength = 0;
  glGetProgramiv(program, GL_ACTIVE_UNIFORM_MAX_LENGTH, &maxLength);

  std::vector<char> name(maxLength);
  GLsizei length = 0;
  GLenum type;
  GLsizei size;
  glGetActiveUniform(program, index, maxLength, &length, &size, &type, name.data());

  if (length > 0) {
    v8::Local<v8::Object> activeInfo = Nan::New<v8::Object>();
    Nan::Set(activeInfo, Nan::New<v8::String>("size").ToLocalChecked(),
             Nan::New<v8::Integer>(size));
    Nan::Set(activeInfo, Nan::New<v8::String>("type").ToLocalChecked(),
             Nan::New<v8::Integer>(type));
    Nan::Set(activeInfo, Nan::New<v8::String>("name").ToLocalChecked(),
             Nan::New<v8::String>(name.data()).ToLocalChecked());
    info.GetReturnValue().Set(activeInfo);
  } else {
    info.GetReturnValue().SetNull();
  }
}

GL_METHOD(GetAttachedShaders) {
  GL_BOILERPLATE;

  GLuint program = Nan::To<int32_t>(info[0]).ToChecked();

  GLint numAttachedShaders = 0;
  glGetProgramiv(program, GL_ATTACHED_SHADERS, &numAttachedShaders);

  // ANGLE sets INVALID_VALUE for a null array even when there's nothing to write, so the vector, whose data() is null when it's empty, always has an element.
  std::vector<GLuint> shaders(std::max(numAttachedShaders, 1));
  GLsizei count = 0;
  glGetAttachedShaders(program, numAttachedShaders, &count, shaders.data());

  v8::Local<v8::Array> shadersArr = Nan::New<v8::Array>(count);
  for (int i = 0; i < count; i++) {
    Nan::Set(shadersArr, i, Nan::New<v8::Integer>((int)shaders[i]));
  }

  info.GetReturnValue().Set(shadersArr);
}

template <typename T>
void ReturnParamValueOrNull(Nan::NAN_METHOD_ARGS_TYPE info, v8::Local<T> value,
                            GLsizei bytesWritten) {
  if (bytesWritten > 0) {
    info.GetReturnValue().Set(value);
  } else {
    info.GetReturnValue().Set(Nan::Null());
  }
}

GL_METHOD(GetParameter) {
  GL_BOILERPLATE;
  GLenum name = Nan::To<int32_t>(info[0]).ToChecked();

  GLsizei bytesWritten = 0;

  switch (name) {
  case 0x9240 /* UNPACK_FLIP_Y_WEBGL */:
    info.GetReturnValue().Set(Nan::New<v8::Boolean>(inst->unpack_flip_y));
    return;

  case 0x9241 /* UNPACK_PREMULTIPLY_ALPHA_WEBGL*/:
    info.GetReturnValue().Set(Nan::New<v8::Boolean>(inst->unpack_premultiply_alpha));
    return;

  case 0x9243 /* UNPACK_COLORSPACE_CONVERSION_WEBGL */:
    info.GetReturnValue().Set(Nan::New<v8::Integer>(inst->unpack_colorspace_conversion));
    return;

  case GL_BLEND:
  case GL_CLIP_DISTANCE0_EXT:
  case GL_CLIP_DISTANCE1_EXT:
  case GL_CLIP_DISTANCE2_EXT:
  case GL_CLIP_DISTANCE3_EXT:
  case GL_CLIP_DISTANCE4_EXT:
  case GL_CLIP_DISTANCE5_EXT:
  case GL_CLIP_DISTANCE6_EXT:
  case GL_CLIP_DISTANCE7_EXT:
  case GL_CULL_FACE:
  case GL_DEPTH_CLAMP_EXT:
  case GL_DEPTH_TEST:
  case GL_DEPTH_WRITEMASK:
  case GL_DITHER:
  case GL_GPU_DISJOINT_EXT:
  case GL_POLYGON_OFFSET_FILL:
  case GL_POLYGON_OFFSET_LINE_ANGLE:
  case GL_RASTERIZER_DISCARD:
  case GL_SAMPLE_ALPHA_TO_COVERAGE:
  case GL_SAMPLE_COVERAGE:
  case GL_SAMPLE_COVERAGE_INVERT:
  case GL_SCISSOR_TEST:
  case GL_STENCIL_TEST:
  case GL_TRANSFORM_FEEDBACK_ACTIVE:
  case GL_TRANSFORM_FEEDBACK_PAUSED: {
    GLboolean params = GL_FALSE;
    glGetBooleanvRobustANGLE(name, sizeof(GLboolean), &bytesWritten, &params);

    ReturnParamValueOrNull(info, Nan::New<v8::Boolean>(params != 0), bytesWritten);

    return;
  }

  case GL_DEPTH_CLEAR_VALUE:
  case GL_LINE_WIDTH:
  case GL_POLYGON_OFFSET_FACTOR:
  case GL_POLYGON_OFFSET_UNITS:
  case GL_SAMPLE_COVERAGE_VALUE:
  case GL_POLYGON_OFFSET_CLAMP_EXT:
  case GL_MIN_FRAGMENT_INTERPOLATION_OFFSET_OES:
  case GL_MAX_FRAGMENT_INTERPOLATION_OFFSET_OES:
  case GL_MAX_TEXTURE_MAX_ANISOTROPY_EXT: {
    GLfloat params = 0;
    glGetFloatvRobustANGLE(name, sizeof(GLfloat), &bytesWritten, &params);

    ReturnParamValueOrNull(info, Nan::New<v8::Number>(params), bytesWritten);

    return;
  }

  // EXT_disjoint_timer_query's GPU time, in nanoseconds, which can be more than 32 bits hold.
  case GL_TIMESTAMP_EXT: {
    GLint64 params = 0;
    glGetInteger64vRobustANGLE(name, sizeof(GLint64), &bytesWritten, &params);

    ReturnParamValueOrNull(info, Nan::New<v8::Number>(static_cast<double>(params)), bytesWritten);

    return;
  }

  case GL_RENDERER:
  case GL_SHADING_LANGUAGE_VERSION:
  case GL_VENDOR:
  case GL_VERSION:
  case GL_EXTENSIONS: {
    const char *params = reinterpret_cast<const char *>(glGetString(name));
    if (params) {
      info.GetReturnValue().Set(Nan::New<v8::String>(params).ToLocalChecked());
    }
    return;
  }

  case GL_COMPRESSED_TEXTURE_FORMATS: {
    // A value for each format of the enabled compressed texture extensions.
    GLint count = 0;
    glGetIntegerv(GL_NUM_COMPRESSED_TEXTURE_FORMATS, &count);
    std::vector<GLint> formats(count > 0 ? count : 0);
    if (!formats.empty()) {
      glGetIntegervRobustANGLE(name, formats.size(), &bytesWritten, formats.data());
    }
    v8::Local<v8::Array> arr = Nan::New<v8::Array>(formats.size());
    for (size_t i = 0; i < formats.size(); i++) {
      Nan::Set(arr, i, Nan::New<v8::Integer>(formats[i]));
    }
    info.GetReturnValue().Set(arr);
    return;
  }

  case GL_MAX_VIEWPORT_DIMS: {
    GLint params[2] = {};
    glGetIntegervRobustANGLE(name, sizeof(GLint) * 2, &bytesWritten, params);

    v8::Local<v8::Array> arr = Nan::New<v8::Array>(2);
    Nan::Set(arr, 0, Nan::New<v8::Integer>(params[0]));
    Nan::Set(arr, 1, Nan::New<v8::Integer>(params[1]));
    ReturnParamValueOrNull(info, arr, bytesWritten);

    return;
  }

  case GL_SCISSOR_BOX:
  case GL_VIEWPORT: {
    GLint params[4] = {};
    glGetIntegervRobustANGLE(name, sizeof(GLint) * 4, &bytesWritten, params);

    v8::Local<v8::Array> arr = Nan::New<v8::Array>(4);
    Nan::Set(arr, 0, Nan::New<v8::Integer>(params[0]));
    Nan::Set(arr, 1, Nan::New<v8::Integer>(params[1]));
    Nan::Set(arr, 2, Nan::New<v8::Integer>(params[2]));
    Nan::Set(arr, 3, Nan::New<v8::Integer>(params[3]));
    ReturnParamValueOrNull(info, arr, bytesWritten);

    return;
  }

  case GL_ALIASED_LINE_WIDTH_RANGE:
  case GL_ALIASED_POINT_SIZE_RANGE:
  case GL_DEPTH_RANGE: {
    GLfloat params[2] = {};
    glGetFloatvRobustANGLE(name, sizeof(GLfloat) * 2, &bytesWritten, params);

    v8::Local<v8::Array> arr = Nan::New<v8::Array>(2);
    Nan::Set(arr, 0, Nan::New<v8::Number>(params[0]));
    Nan::Set(arr, 1, Nan::New<v8::Number>(params[1]));
    ReturnParamValueOrNull(info, arr, bytesWritten);

    return;
  }

  case GL_BLEND_COLOR:
  case GL_COLOR_CLEAR_VALUE: {
    GLfloat params[4] = {};
    glGetFloatvRobustANGLE(name, sizeof(GLfloat) * 4, &bytesWritten, params);

    v8::Local<v8::Array> arr = Nan::New<v8::Array>(4);
    Nan::Set(arr, 0, Nan::New<v8::Number>(params[0]));
    Nan::Set(arr, 1, Nan::New<v8::Number>(params[1]));
    Nan::Set(arr, 2, Nan::New<v8::Number>(params[2]));
    Nan::Set(arr, 3, Nan::New<v8::Number>(params[3]));
    ReturnParamValueOrNull(info, arr, bytesWritten);

    return;
  }

  case GL_COLOR_WRITEMASK: {
    GLboolean params[4] = {};
    glGetBooleanvRobustANGLE(name, sizeof(GLboolean) * 4, &bytesWritten, params);

    v8::Local<v8::Array> arr = Nan::New<v8::Array>(4);
    Nan::Set(arr, 0, Nan::New<v8::Boolean>(params[0] == GL_TRUE));
    Nan::Set(arr, 1, Nan::New<v8::Boolean>(params[1] == GL_TRUE));
    Nan::Set(arr, 2, Nan::New<v8::Boolean>(params[2] == GL_TRUE));
    Nan::Set(arr, 3, Nan::New<v8::Boolean>(params[3] == GL_TRUE));
    ReturnParamValueOrNull(info, arr, bytesWritten);

    return;
  }

  default: {
    GLint params = 0;
    glGetIntegervRobustANGLE(name, sizeof(GLint), &bytesWritten, &params);
    ReturnParamValueOrNull(info, Nan::New<v8::Integer>(params), bytesWritten);
    return;
  }
  }
}

GL_METHOD(GetBufferParameter) {
  GL_BOILERPLATE;

  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLenum pname = Nan::To<int32_t>(info[1]).ToChecked();

  GLint params = 0;
  glGetBufferParameteriv(target, pname, &params);

  info.GetReturnValue().Set(Nan::New<v8::Integer>(params));
}

GL_METHOD(GetFramebufferAttachmentParameter) {
  GL_BOILERPLATE;

  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLenum attachment = Nan::To<int32_t>(info[1]).ToChecked();
  GLenum pname = Nan::To<int32_t>(info[2]).ToChecked();

  GLint params = 0;
  glGetFramebufferAttachmentParameteriv(target, attachment, pname, &params);

  info.GetReturnValue().Set(Nan::New<v8::Integer>(params));
}

GL_METHOD(GetProgramInfoLog) {
  GL_BOILERPLATE;

  GLuint program = Nan::To<int32_t>(info[0]).ToChecked();

  GLint infoLogLength = 0;
  glGetProgramiv(program, GL_INFO_LOG_LENGTH, &infoLogLength);

  std::vector<char> error(infoLogLength + 1);
  glGetProgramInfoLog(program, infoLogLength + 1, &infoLogLength, error.data());

  info.GetReturnValue().Set(Nan::New<v8::String>(error.data()).ToLocalChecked());
}

GL_METHOD(GetShaderPrecisionFormat) {
  GL_BOILERPLATE;

  GLenum shaderType = Nan::To<int32_t>(info[0]).ToChecked();
  GLenum precisionType = Nan::To<int32_t>(info[1]).ToChecked();

  GLint range[2] = {0, 0};
  GLint precision = 0;

  glGetShaderPrecisionFormat(shaderType, precisionType, range, &precision);

  v8::Local<v8::Object> result = Nan::New<v8::Object>();
  Nan::Set(result, Nan::New<v8::String>("rangeMin").ToLocalChecked(),
           Nan::New<v8::Integer>(range[0]));
  Nan::Set(result, Nan::New<v8::String>("rangeMax").ToLocalChecked(),
           Nan::New<v8::Integer>(range[1]));
  Nan::Set(result, Nan::New<v8::String>("precision").ToLocalChecked(),
           Nan::New<v8::Integer>(precision));

  info.GetReturnValue().Set(result);
}

GL_METHOD(GetRenderbufferParameter) {
  GL_BOILERPLATE;

  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLenum pname = Nan::To<int32_t>(info[1]).ToChecked();

  int value = 0;
  glGetRenderbufferParameteriv(target, pname, &value);

  info.GetReturnValue().Set(Nan::New<v8::Integer>(value));
}

GL_METHOD(GetUniform) {
  GL_BOILERPLATE;

  GLint program = Nan::To<int32_t>(info[0]).ToChecked();
  GLint location = Nan::To<int32_t>(info[1]).ToChecked();
  GLenum type = Nan::To<int32_t>(info[2]).ToChecked();

  // Each type is read with the call for its components, since a float holds an integer exactly only up to 2^24. Ints, bools, and samplers are all read as ints.
  switch (type) {
  case GL_FLOAT:
  case GL_FLOAT_VEC2:
  case GL_FLOAT_VEC3:
  case GL_FLOAT_VEC4:
  case GL_FLOAT_MAT2:
  case GL_FLOAT_MAT3:
  case GL_FLOAT_MAT4:
  case GL_FLOAT_MAT2x3:
  case GL_FLOAT_MAT2x4:
  case GL_FLOAT_MAT3x2:
  case GL_FLOAT_MAT3x4:
  case GL_FLOAT_MAT4x2:
  case GL_FLOAT_MAT4x3:
    info.GetReturnValue().Set(GetUniformValues(program, location, glGetUniformfv));
    break;
  case GL_UNSIGNED_INT:
  case GL_UNSIGNED_INT_VEC2:
  case GL_UNSIGNED_INT_VEC3:
  case GL_UNSIGNED_INT_VEC4:
    info.GetReturnValue().Set(GetUniformValues(program, location, glGetUniformuiv));
    break;
  default:
    info.GetReturnValue().Set(GetUniformValues(program, location, glGetUniformiv));
    break;
  }
}

GL_METHOD(GetVertexAttrib) {
  GL_BOILERPLATE;

  GLint index = Nan::To<int32_t>(info[0]).ToChecked();
  GLenum pname = Nan::To<int32_t>(info[1]).ToChecked();

  GLint value = 0;

  switch (pname) {
  case GL_VERTEX_ATTRIB_ARRAY_INTEGER:
    if (!inst->isWebGL2) {
      break;
    }
    [[fallthrough]];
  case GL_VERTEX_ATTRIB_ARRAY_ENABLED:
  case GL_VERTEX_ATTRIB_ARRAY_NORMALIZED: {
    glGetVertexAttribiv(index, pname, &value);
    info.GetReturnValue().Set(Nan::New<v8::Boolean>(value != 0));
    return;
  }

  // WebGL1 has it only with ANGLE_instanced_arrays, as VERTEX_ATTRIB_ARRAY_DIVISOR_ANGLE, which has the same value.
  case GL_VERTEX_ATTRIB_ARRAY_DIVISOR:
    if (!inst->isWebGL2 && inst->enabledExtensions.count("GL_ANGLE_instanced_arrays") == 0) {
      break;
    }
    [[fallthrough]];
  case GL_VERTEX_ATTRIB_ARRAY_SIZE:
  case GL_VERTEX_ATTRIB_ARRAY_STRIDE:
  case GL_VERTEX_ATTRIB_ARRAY_TYPE:
  case GL_VERTEX_ATTRIB_ARRAY_BUFFER_BINDING: {
    glGetVertexAttribiv(index, pname, &value);
    info.GetReturnValue().Set(Nan::New<v8::Integer>(value));
    return;
  }

  case GL_CURRENT_VERTEX_ATTRIB: {
    float vextex_attribs[4];

    glGetVertexAttribfv(index, pname, vextex_attribs);

    v8::Local<v8::Array> arr = Nan::New<v8::Array>(4);
    Nan::Set(arr, 0, Nan::New<v8::Number>(vextex_attribs[0]));
    Nan::Set(arr, 1, Nan::New<v8::Number>(vextex_attribs[1]));
    Nan::Set(arr, 2, Nan::New<v8::Number>(vextex_attribs[2]));
    Nan::Set(arr, 3, Nan::New<v8::Number>(vextex_attribs[3]));
    info.GetReturnValue().Set(arr);
    return;
  }

  default:
    break;
  }

  inst->setError(GL_INVALID_ENUM);
  info.GetReturnValue().SetNull();
}

GL_METHOD(GetSupportedExtensions) {
  GL_BOILERPLATE;

  std::string extensions = JoinStringSet(inst->supportedWebGLExtensions);

  v8::Local<v8::String> exts = Nan::New<v8::String>(extensions).ToLocalChecked();

  info.GetReturnValue().Set(exts);
}

GL_METHOD(GetExtension) {
  GL_BOILERPLATE;

  Nan::Utf8String name(info[0]);

  auto extsIter = inst->webGLToANGLEExtensions.find(*name);
  if (extsIter == inst->webGLToANGLEExtensions.end()) {
    printf("Warning: no record of ANGLE exts for WebGL extension: %s\n", *name);
  } else {
    for (const std::string &ext : extsIter->second) {
      // ANGLE doesn't list extensions that are already enabled as requestable.
      if (inst->enabledExtensions.count(ext.c_str()) != 0) {
        continue;
      }
      if (inst->requestableExtensions.count(ext.c_str()) == 0) {
        printf("Warning: could not enable ANGLE extension: %s\n", ext.c_str());
      } else {
        glRequestExtensionANGLE(ext.c_str());
        RecordEnabledExtensions(inst);
      }
    }
  }

  auto optionalIter = inst->webGLToOptionalANGLEExtensions.find(*name);
  if (optionalIter != inst->webGLToOptionalANGLEExtensions.end()) {
    for (const std::string &ext : optionalIter->second) {
      if (inst->requestableExtensions.count(ext.c_str()) != 0 &&
          inst->enabledExtensions.count(ext.c_str()) == 0) {
        glRequestExtensionANGLE(ext.c_str());
        RecordEnabledExtensions(inst);
      }
    }
  }
}

GL_METHOD(CheckFramebufferStatus) {
  GL_BOILERPLATE;

  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();

  info.GetReturnValue().Set(
      Nan::New<v8::Integer>(static_cast<int>(glCheckFramebufferStatus(target))));
}

GL_METHOD(DrawBuffersWEBGL) {
  GL_BOILERPLATE;

  v8::Local<v8::Array> buffersArray = v8::Local<v8::Array>::Cast(info[0]);
  GLuint numBuffers = buffersArray->Length();
  std::vector<GLenum> buffers(numBuffers);

  for (GLuint i = 0; i < numBuffers; i++) {
    buffers[i] = Nan::Get(buffersArray, i)
                     .ToLocalChecked()
                     ->Uint32Value(Nan::GetCurrentContext())
                     .ToChecked();
  }

  glDrawBuffersEXT(numBuffers, buffers.data());
}

GL_METHOD(EXTWEBGL_draw_buffers) {
  v8::Local<v8::Object> result = Nan::New<v8::Object>();
  Nan::Set(result, Nan::New("COLOR_ATTACHMENT0_WEBGL").ToLocalChecked(),
           Nan::New<v8::Number>(GL_COLOR_ATTACHMENT0_EXT));
  Nan::Set(result, Nan::New("COLOR_ATTACHMENT1_WEBGL").ToLocalChecked(),
           Nan::New<v8::Number>(GL_COLOR_ATTACHMENT1_EXT));
  Nan::Set(result, Nan::New("COLOR_ATTACHMENT2_WEBGL").ToLocalChecked(),
           Nan::New<v8::Number>(GL_COLOR_ATTACHMENT2_EXT));
  Nan::Set(result, Nan::New("COLOR_ATTACHMENT3_WEBGL").ToLocalChecked(),
           Nan::New<v8::Number>(GL_COLOR_ATTACHMENT3_EXT));
  Nan::Set(result, Nan::New("COLOR_ATTACHMENT4_WEBGL").ToLocalChecked(),
           Nan::New<v8::Number>(GL_COLOR_ATTACHMENT4_EXT));
  Nan::Set(result, Nan::New("COLOR_ATTACHMENT5_WEBGL").ToLocalChecked(),
           Nan::New<v8::Number>(GL_COLOR_ATTACHMENT5_EXT));
  Nan::Set(result, Nan::New("COLOR_ATTACHMENT6_WEBGL").ToLocalChecked(),
           Nan::New<v8::Number>(GL_COLOR_ATTACHMENT6_EXT));
  Nan::Set(result, Nan::New("COLOR_ATTACHMENT7_WEBGL").ToLocalChecked(),
           Nan::New<v8::Number>(GL_COLOR_ATTACHMENT7_EXT));
  Nan::Set(result, Nan::New("COLOR_ATTACHMENT8_WEBGL").ToLocalChecked(),
           Nan::New<v8::Number>(GL_COLOR_ATTACHMENT8_EXT));
  Nan::Set(result, Nan::New("COLOR_ATTACHMENT9_WEBGL").ToLocalChecked(),
           Nan::New<v8::Number>(GL_COLOR_ATTACHMENT9_EXT));
  Nan::Set(result, Nan::New("COLOR_ATTACHMENT10_WEBGL").ToLocalChecked(),
           Nan::New<v8::Number>(GL_COLOR_ATTACHMENT10_EXT));
  Nan::Set(result, Nan::New("COLOR_ATTACHMENT11_WEBGL").ToLocalChecked(),
           Nan::New<v8::Number>(GL_COLOR_ATTACHMENT11_EXT));
  Nan::Set(result, Nan::New("COLOR_ATTACHMENT12_WEBGL").ToLocalChecked(),
           Nan::New<v8::Number>(GL_COLOR_ATTACHMENT12_EXT));
  Nan::Set(result, Nan::New("COLOR_ATTACHMENT13_WEBGL").ToLocalChecked(),
           Nan::New<v8::Number>(GL_COLOR_ATTACHMENT13_EXT));
  Nan::Set(result, Nan::New("COLOR_ATTACHMENT14_WEBGL").ToLocalChecked(),
           Nan::New<v8::Number>(GL_COLOR_ATTACHMENT14_EXT));
  Nan::Set(result, Nan::New("COLOR_ATTACHMENT15_WEBGL").ToLocalChecked(),
           Nan::New<v8::Number>(GL_COLOR_ATTACHMENT15_EXT));

  Nan::Set(result, Nan::New("DRAW_BUFFER0_WEBGL").ToLocalChecked(),
           Nan::New<v8::Number>(GL_DRAW_BUFFER0_EXT));
  Nan::Set(result, Nan::New("DRAW_BUFFER1_WEBGL").ToLocalChecked(),
           Nan::New<v8::Number>(GL_DRAW_BUFFER1_EXT));
  Nan::Set(result, Nan::New("DRAW_BUFFER2_WEBGL").ToLocalChecked(),
           Nan::New<v8::Number>(GL_DRAW_BUFFER2_EXT));
  Nan::Set(result, Nan::New("DRAW_BUFFER3_WEBGL").ToLocalChecked(),
           Nan::New<v8::Number>(GL_DRAW_BUFFER3_EXT));
  Nan::Set(result, Nan::New("DRAW_BUFFER4_WEBGL").ToLocalChecked(),
           Nan::New<v8::Number>(GL_DRAW_BUFFER4_EXT));
  Nan::Set(result, Nan::New("DRAW_BUFFER5_WEBGL").ToLocalChecked(),
           Nan::New<v8::Number>(GL_DRAW_BUFFER5_EXT));
  Nan::Set(result, Nan::New("DRAW_BUFFER6_WEBGL").ToLocalChecked(),
           Nan::New<v8::Number>(GL_DRAW_BUFFER6_EXT));
  Nan::Set(result, Nan::New("DRAW_BUFFER7_WEBGL").ToLocalChecked(),
           Nan::New<v8::Number>(GL_DRAW_BUFFER7_EXT));
  Nan::Set(result, Nan::New("DRAW_BUFFER8_WEBGL").ToLocalChecked(),
           Nan::New<v8::Number>(GL_DRAW_BUFFER8_EXT));
  Nan::Set(result, Nan::New("DRAW_BUFFER9_WEBGL").ToLocalChecked(),
           Nan::New<v8::Number>(GL_DRAW_BUFFER9_EXT));
  Nan::Set(result, Nan::New("DRAW_BUFFER10_WEBGL").ToLocalChecked(),
           Nan::New<v8::Number>(GL_DRAW_BUFFER10_EXT));
  Nan::Set(result, Nan::New("DRAW_BUFFER11_WEBGL").ToLocalChecked(),
           Nan::New<v8::Number>(GL_DRAW_BUFFER11_EXT));
  Nan::Set(result, Nan::New("DRAW_BUFFER12_WEBGL").ToLocalChecked(),
           Nan::New<v8::Number>(GL_DRAW_BUFFER12_EXT));
  Nan::Set(result, Nan::New("DRAW_BUFFER13_WEBGL").ToLocalChecked(),
           Nan::New<v8::Number>(GL_DRAW_BUFFER13_EXT));
  Nan::Set(result, Nan::New("DRAW_BUFFER14_WEBGL").ToLocalChecked(),
           Nan::New<v8::Number>(GL_DRAW_BUFFER14_EXT));
  Nan::Set(result, Nan::New("DRAW_BUFFER15_WEBGL").ToLocalChecked(),
           Nan::New<v8::Number>(GL_DRAW_BUFFER15_EXT));

  Nan::Set(result, Nan::New("MAX_COLOR_ATTACHMENTS_WEBGL").ToLocalChecked(),
           Nan::New<v8::Number>(GL_MAX_COLOR_ATTACHMENTS_EXT));
  Nan::Set(result, Nan::New("MAX_DRAW_BUFFERS_WEBGL").ToLocalChecked(),
           Nan::New<v8::Number>(GL_MAX_DRAW_BUFFERS_EXT));

  info.GetReturnValue().Set(result);
}

GL_METHOD(BindVertexArrayOES) {
  GL_BOILERPLATE;

  GLuint array = Nan::To<uint32_t>(info[0]).ToChecked();

  glBindVertexArrayOES(array);
}

GL_METHOD(CreateVertexArrayOES) {
  GL_BOILERPLATE;

  GLuint array = 0;
  glGenVertexArraysOES(1, &array);
  inst->registerGLObj(GLOBJECT_TYPE_VERTEX_ARRAY, array);

  info.GetReturnValue().Set(Nan::New<v8::Integer>(array));
}

GL_METHOD(DeleteVertexArrayOES) {
  GL_BOILERPLATE;

  GLuint array = Nan::To<uint32_t>(info[0]).ToChecked();
  inst->unregisterGLObj(GLOBJECT_TYPE_VERTEX_ARRAY, array);

  glDeleteVertexArraysOES(1, &array);
}

GL_METHOD(ProvokingVertexANGLE) {
  GL_BOILERPLATE;

  glProvokingVertexANGLE(Nan::To<int32_t>(info[0]).ToChecked());
}

// WEBGL_polygon_mode's method, for WebGL1 and WebGL2. ANGLE takes only FRONT_AND_BACK, and LINE_ANGLE or FILL_ANGLE, as the WebGL extension does.
GL_METHOD(PolygonModeANGLE) {
  GL_BOILERPLATE;

  GLenum face = Nan::To<int32_t>(info[0]).ToChecked();
  GLenum mode = Nan::To<int32_t>(info[1]).ToChecked();
  glPolygonModeANGLE(face, mode);
}

// OES_draw_buffers_indexed's methods, for WebGL2. ANGLE checks the targets, the draw buffer indices, and the enums.
GL_METHOD(EnableiOES) {
  GL_BOILERPLATE;
  glEnableiOES(Nan::To<int32_t>(info[0]).ToChecked(), Nan::To<uint32_t>(info[1]).ToChecked());
}

GL_METHOD(DisableiOES) {
  GL_BOILERPLATE;
  glDisableiOES(Nan::To<int32_t>(info[0]).ToChecked(), Nan::To<uint32_t>(info[1]).ToChecked());
}

GL_METHOD(BlendEquationiOES) {
  GL_BOILERPLATE;
  glBlendEquationiOES(Nan::To<uint32_t>(info[0]).ToChecked(),
                      Nan::To<int32_t>(info[1]).ToChecked());
}

GL_METHOD(BlendEquationSeparateiOES) {
  GL_BOILERPLATE;
  glBlendEquationSeparateiOES(Nan::To<uint32_t>(info[0]).ToChecked(),
                              Nan::To<int32_t>(info[1]).ToChecked(),
                              Nan::To<int32_t>(info[2]).ToChecked());
}

GL_METHOD(BlendFunciOES) {
  GL_BOILERPLATE;
  glBlendFunciOES(Nan::To<uint32_t>(info[0]).ToChecked(), Nan::To<int32_t>(info[1]).ToChecked(),
                  Nan::To<int32_t>(info[2]).ToChecked());
}

GL_METHOD(BlendFuncSeparateiOES) {
  GL_BOILERPLATE;
  glBlendFuncSeparateiOES(
      Nan::To<uint32_t>(info[0]).ToChecked(), Nan::To<int32_t>(info[1]).ToChecked(),
      Nan::To<int32_t>(info[2]).ToChecked(), Nan::To<int32_t>(info[3]).ToChecked(),
      Nan::To<int32_t>(info[4]).ToChecked());
}

GL_METHOD(ColorMaskiOES) {
  GL_BOILERPLATE;
  glColorMaskiOES(Nan::To<uint32_t>(info[0]).ToChecked(), Nan::To<bool>(info[1]).ToChecked(),
                  Nan::To<bool>(info[2]).ToChecked(), Nan::To<bool>(info[3]).ToChecked(),
                  Nan::To<bool>(info[4]).ToChecked());
}

// WEBGL_multi_draw's methods, for WebGL1 and WebGL2. Each list is an Int32Array, followed by the offset in it of the first of the drawcount values the draws use, which the JavaScript has checked are there. ANGLE checks the mode, the type, and each draw, as it does for drawArrays and drawElements.
// Returns the drawcount values of the Int32Array in info[index] from the offset in info[index + 1], or nothing after throwing, so that a wrong argument can't read past the array.
static std::optional<std::span<const GLint>> GetMultiDrawList(Nan::NAN_METHOD_ARGS_TYPE info,
                                                              int index, GLsizei drawcount,
                                                              const char *method) {
  if (!info[index]->IsInt32Array()) {
    Nan::ThrowTypeError((std::string(method) + ": expected an Int32Array").c_str());
    return std::nullopt;
  }
  std::span<const GLint> list = GetArrayBufferViewContents<const GLint>(info[index]);
  double offset = Nan::To<double>(info[index + 1]).ToChecked();
  if (drawcount < 0 || !(offset >= 0 && offset <= static_cast<double>(list.size())) ||
      list.size() - static_cast<size_t>(offset) < static_cast<size_t>(drawcount)) {
    Nan::ThrowRangeError((std::string(method) + ": the list is too short").c_str());
    return std::nullopt;
  }
  return list.subspan(static_cast<size_t>(offset), static_cast<size_t>(drawcount));
}

// The element offsets of multiDrawElements, as the pointers ANGLE takes them as.
static std::vector<const void *> GetMultiDrawIndices(std::span<const GLint> offsets) {
  std::vector<const void *> indices(offsets.size());
  for (size_t i = 0; i < offsets.size(); i++) {
    indices[i] = reinterpret_cast<const void *>(static_cast<GLintptr>(offsets[i]));
  }
  return indices;
}

GL_METHOD(MultiDrawArraysANGLE) {
  GL_BOILERPLATE;
  GLenum mode = Nan::To<int32_t>(info[0]).ToChecked();
  GLsizei drawcount = Nan::To<int32_t>(info[5]).ToChecked();
  auto firsts = GetMultiDrawList(info, 1, drawcount, "multiDrawArraysWEBGL");
  if (!firsts) {
    return;
  }
  auto counts = GetMultiDrawList(info, 3, drawcount, "multiDrawArraysWEBGL");
  if (!counts) {
    return;
  }
  glMultiDrawArraysANGLE(mode, firsts->data(), counts->data(), drawcount);
  inst->markDrawingBufferChanged();
  RENDERDOC_COUNTER();
}

GL_METHOD(MultiDrawElementsANGLE) {
  GL_BOILERPLATE;
  GLenum mode = Nan::To<int32_t>(info[0]).ToChecked();
  GLenum type = Nan::To<int32_t>(info[3]).ToChecked();
  GLsizei drawcount = Nan::To<int32_t>(info[6]).ToChecked();
  auto counts = GetMultiDrawList(info, 1, drawcount, "multiDrawElementsWEBGL");
  if (!counts) {
    return;
  }
  auto offsets = GetMultiDrawList(info, 4, drawcount, "multiDrawElementsWEBGL");
  if (!offsets) {
    return;
  }
  std::vector<const void *> indices = GetMultiDrawIndices(*offsets);
  glMultiDrawElementsANGLE(mode, counts->data(), type, indices.data(), drawcount);
  inst->markDrawingBufferChanged();
  RENDERDOC_COUNTER();
}

GL_METHOD(MultiDrawArraysInstancedANGLE) {
  GL_BOILERPLATE;
  GLenum mode = Nan::To<int32_t>(info[0]).ToChecked();
  GLsizei drawcount = Nan::To<int32_t>(info[7]).ToChecked();
  auto firsts = GetMultiDrawList(info, 1, drawcount, "multiDrawArraysInstancedWEBGL");
  if (!firsts) {
    return;
  }
  auto counts = GetMultiDrawList(info, 3, drawcount, "multiDrawArraysInstancedWEBGL");
  if (!counts) {
    return;
  }
  auto instanceCounts = GetMultiDrawList(info, 5, drawcount, "multiDrawArraysInstancedWEBGL");
  if (!instanceCounts) {
    return;
  }
  glMultiDrawArraysInstancedANGLE(mode, firsts->data(), counts->data(), instanceCounts->data(),
                                  drawcount);
  inst->markDrawingBufferChanged();
  RENDERDOC_COUNTER();
}

GL_METHOD(MultiDrawElementsInstancedANGLE) {
  GL_BOILERPLATE;
  GLenum mode = Nan::To<int32_t>(info[0]).ToChecked();
  GLenum type = Nan::To<int32_t>(info[3]).ToChecked();
  GLsizei drawcount = Nan::To<int32_t>(info[8]).ToChecked();
  auto counts = GetMultiDrawList(info, 1, drawcount, "multiDrawElementsInstancedWEBGL");
  if (!counts) {
    return;
  }
  auto offsets = GetMultiDrawList(info, 4, drawcount, "multiDrawElementsInstancedWEBGL");
  if (!offsets) {
    return;
  }
  auto instanceCounts = GetMultiDrawList(info, 6, drawcount, "multiDrawElementsInstancedWEBGL");
  if (!instanceCounts) {
    return;
  }
  std::vector<const void *> indices = GetMultiDrawIndices(*offsets);
  glMultiDrawElementsInstancedANGLE(mode, counts->data(), type, indices.data(),
                                    instanceCounts->data(), drawcount);
  inst->markDrawingBufferChanged();
  RENDERDOC_COUNTER();
}

// EXT_clip_control's method, for WebGL1 and WebGL2. ANGLE checks the enums, and getParameter reads the state back as CLIP_ORIGIN_EXT and CLIP_DEPTH_MODE_EXT once the extension is enabled.
GL_METHOD(ClipControlEXT) {
  GL_BOILERPLATE;
  glClipControlEXT(Nan::To<int32_t>(info[0]).ToChecked(), Nan::To<int32_t>(info[1]).ToChecked());
}

// EXT_polygon_offset_clamp's method, for WebGL1 and WebGL2: polygonOffset with a limit on the offset, which is at most clamp when clamp is positive, and at least clamp when it's negative. 0 and NaN don't limit it, and polygonOffset sets it to 0. getParameter reads it back as POLYGON_OFFSET_CLAMP_EXT once the extension is enabled.
GL_METHOD(PolygonOffsetClampEXT) {
  GL_BOILERPLATE;

  GLfloat factor = static_cast<GLfloat>(Nan::To<double>(info[0]).ToChecked());
  GLfloat units = static_cast<GLfloat>(Nan::To<double>(info[1]).ToChecked());
  GLfloat clamp = static_cast<GLfloat>(Nan::To<double>(info[2]).ToChecked());

  glPolygonOffsetClampEXT(factor, units, clamp);
}

// Whether this context has an ANGLE extension enabled, such as an optional one that enabling a WebGL extension asked for.
GL_METHOD(IsANGLEExtensionEnabled) {
  GL_BOILERPLATE;
  Nan::Utf8String name(info[0]);
  info.GetReturnValue().Set(Nan::New<v8::Boolean>(inst->enabledExtensions.count(*name) != 0));
}

// Prepares the context for a multisampled drawing buffer, and returns the number of samples it should have: 4, or fewer when that's all the context allows, or 0 when it can't multisample.
// WebGL1's OpenGL ES 2 context needs ANGLE's multisampled renderbuffers, blits, and RGBA8 renderbuffers, which it requests. WebGL1 doesn't have them, so getSupportedExtensions doesn't list them, and the JavaScript checks what they'd let through, as browsers do.
// It requests them only when it can have all three, so that a context that can't multisample doesn't have any of them.
GL_METHOD(EnableMultisampling) {
  GL_BOILERPLATE;
  if (!inst->isWebGL2) {
    const char *extensions[] = {"GL_ANGLE_framebuffer_multisample", "GL_ANGLE_framebuffer_blit",
                                "GL_OES_rgb8_rgba8"};
    for (const char *extension : extensions) {
      if (!inst->enabledExtensions.count(extension) &&
          !inst->requestableExtensions.count(extension)) {
        info.GetReturnValue().Set(0);
        return;
      }
    }
    for (const char *extension : extensions) {
      if (!inst->enabledExtensions.count(extension)) {
        glRequestExtensionANGLE(extension);
      }
    }
    // As after getExtension's requests, so that the record of what's enabled includes them.
    RecordEnabledExtensions(inst);
  }
  GLint maxSamples = 0;
  glGetIntegerv(GL_MAX_SAMPLES_ANGLE, &maxSamples);
  info.GetReturnValue().Set(std::min(maxSamples, 4));
}

// Records the drawing buffer's multisampled framebuffer, which is 0 without antialiasing, the single-sample framebuffer it's resolved into, and their size, for DrawingBufferReadScope.
GL_METHOD(SetMultisampleDrawingBuffer) {
  GL_BOILERPLATE;
  inst->multisampleFramebuffer = Nan::To<uint32_t>(info[0]).ToChecked();
  inst->resolveFramebuffer = Nan::To<uint32_t>(info[1]).ToChecked();
  inst->drawingBufferWidth = Nan::To<int32_t>(info[2]).ToChecked();
  inst->drawingBufferHeight = Nan::To<int32_t>(info[3]).ToChecked();
  inst->drawingBufferChanged = true;
}

// Whether another context, or this one, is on this context's display, and both are in its texture share group, so that CopyDrawingBuffer can copy its drawing buffer.
static bool SharesTextures(WebGLRenderingContext *inst, WebGLRenderingContext *source) {
  return source && source->state == GLCONTEXT_STATE_OK && inst->state == GLCONTEXT_STATE_OK &&
         source->display == inst->display && source->textureShareGroup && inst->textureShareGroup;
}

// The source context of SharesTexturesWith and CopyDrawingBuffer, or null for anything else.
static WebGLRenderingContext *SourceContext(v8::Local<v8::Value> value) {
  if (!value->IsObject() || value.As<v8::Object>()->InternalFieldCount() <= 0) {
    return nullptr;
  }
  return node::ObjectWrap::Unwrap<WebGLRenderingContext>(value.As<v8::Object>());
}

// Whether the context, another or this one, shares its textures with this one, as SharesTextures says, so that uploads of its canvas can copy it on the GPU.
GL_METHOD(SharesTexturesWith) {
  GL_BOILERPLATE;
  info.GetReturnValue().Set(Nan::New<v8::Boolean>(SharesTextures(inst, SourceContext(info[0]))));
}

// Copies a rectangle of a context's drawing buffer, another's or this one's, into a level of one of this context's textures on the GPU, with ANGLE's CHROMIUM_copy_texture, which can flip it and multiply or divide its colors by alpha, as Chrome uploads a WebGL canvas. The drawing buffer's color texture is this context's too when both are in their display's texture share group. With antialiasing, the source resolves its drawing buffer first, as reading it does.
// The arguments are the source context, its drawing buffer's color texture, the target, the texture, and the level, the x and y offsets in the level, the rectangle's x, y, width, and height in the color texture, whose first row is the drawing buffer's bottom row, and whether to flip the rectangle, premultiply it, and unpremultiply it.
// It returns false without copying when the contexts can't share the texture, and otherwise true, leaving any error that the copy set for getError.
GL_METHOD(CopyDrawingBuffer) {
  GL_BOILERPLATE;
  WebGLRenderingContext *source = SourceContext(info[0]);
  if (!SharesTextures(inst, source)) {
    info.GetReturnValue().Set(Nan::False());
    return;
  }
  GLuint sourceTexture = Nan::To<uint32_t>(info[1]).ToChecked();
  GLenum target = Nan::To<uint32_t>(info[2]).ToChecked();
  GLuint texture = Nan::To<uint32_t>(info[3]).ToChecked();
  GLint level = Nan::To<int32_t>(info[4]).ToChecked();
  GLint xoffset = Nan::To<int32_t>(info[5]).ToChecked();
  GLint yoffset = Nan::To<int32_t>(info[6]).ToChecked();
  GLint x = Nan::To<int32_t>(info[7]).ToChecked();
  GLint y = Nan::To<int32_t>(info[8]).ToChecked();
  GLsizei width = Nan::To<int32_t>(info[9]).ToChecked();
  GLsizei height = Nan::To<int32_t>(info[10]).ToChecked();
  GLboolean flipY = Nan::To<bool>(info[11]).FromMaybe(false);
  GLboolean premultiply = Nan::To<bool>(info[12]).FromMaybe(false);
  GLboolean unpremultiply = Nan::To<bool>(info[13]).FromMaybe(false);

  // setActive can find that the device was lost since the JavaScript checked, as after a GPU reset on Direct3D 11 or Vulkan, and then loses the context and leaves none current, so each context's state is checked after it's made current.
  if (source->multisampleFramebuffer && source->drawingBufferChanged) {
    if (!source->setActive() || source->state != GLCONTEXT_STATE_OK) {
      info.GetReturnValue().Set(Nan::False());
      return;
    }
    GLint readFramebuffer = 0;
    glGetIntegerv(GL_READ_FRAMEBUFFER_BINDING, &readFramebuffer);
    glBindFramebuffer(GL_READ_FRAMEBUFFER, source->multisampleFramebuffer);
    source->resolveDrawingBuffer();
    glBindFramebuffer(GL_READ_FRAMEBUFFER, readFramebuffer);
    if (!inst->setActive() || inst->state != GLCONTEXT_STATE_OK) {
      info.GetReturnValue().Set(Nan::False());
      return;
    }
  }

  glCopySubTextureCHROMIUM(sourceTexture, 0, target, texture, level, xoffset, yoffset, x, y, width,
                           height, flipY, premultiply, unpremultiply);
  info.GetReturnValue().Set(Nan::True());
}

GL_METHOD(IsVertexArrayOES) {
  GL_BOILERPLATE;

  info.GetReturnValue().Set(
      Nan::New<v8::Boolean>(glIsVertexArrayOES(Nan::To<uint32_t>(info[0]).ToChecked()) != 0));
}

GL_METHOD(CopyBufferSubData) {
  GL_BOILERPLATE;
  GLenum readTarget = Nan::To<int32_t>(info[0]).ToChecked();
  GLenum writeTarget = Nan::To<int32_t>(info[1]).ToChecked();
  GLintptr readOffset = Nan::To<int64_t>(info[2]).ToChecked();
  GLintptr writeOffset = Nan::To<int64_t>(info[3]).ToChecked();
  GLsizeiptr size = Nan::To<int64_t>(info[4]).ToChecked();
  glCopyBufferSubData(readTarget, writeTarget, readOffset, writeOffset, size);
}

GL_METHOD(GetBufferSubData) {
  GL_BOILERPLATE;

  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLintptr srcByteOffset = Nan::To<int64_t>(info[1]).ToChecked();
  auto buffer = GetArrayBufferViewContentsOrThrow<uint8_t>(info[2], "GetBufferSubData");
  if (!buffer) {
    return;
  }
  // GL can't map an empty range, and there's nothing to read.
  if (buffer->empty()) {
    return;
  }

  // OpenGL ES has no glGetBufferSubData, so the range is mapped and copied out.
  // When the range can't be mapped, GL has set the error.
  void *mapped = glMapBufferRange(target, srcByteOffset, buffer->size(), GL_MAP_READ_BIT);
  if (mapped == nullptr) {
    return;
  }
  memcpy(buffer->data(), mapped, buffer->size());
  glUnmapBuffer(target);
}

GL_METHOD(BlitFramebuffer) {
  GL_BOILERPLATE;
  GLint srcX0 = Nan::To<int32_t>(info[0]).ToChecked();
  GLint srcY0 = Nan::To<int32_t>(info[1]).ToChecked();
  GLint srcX1 = Nan::To<int32_t>(info[2]).ToChecked();
  GLint srcY1 = Nan::To<int32_t>(info[3]).ToChecked();
  GLint dstX0 = Nan::To<int32_t>(info[4]).ToChecked();
  GLint dstY0 = Nan::To<int32_t>(info[5]).ToChecked();
  GLint dstX1 = Nan::To<int32_t>(info[6]).ToChecked();
  GLint dstY1 = Nan::To<int32_t>(info[7]).ToChecked();
  GLbitfield mask = Nan::To<uint32_t>(info[8]).ToChecked();
  GLenum filter = Nan::To<int32_t>(info[9]).ToChecked();
  glBlitFramebuffer(srcX0, srcY0, srcX1, srcY1, dstX0, dstY0, dstX1, dstY1, mask, filter);
  inst->markDrawingBufferChanged();
}

GL_METHOD(FramebufferTextureLayer) {
  GL_BOILERPLATE;
  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLenum attachment = Nan::To<int32_t>(info[1]).ToChecked();
  GLuint texture = Nan::To<uint32_t>(info[2]).ToChecked();
  GLint level = Nan::To<int32_t>(info[3]).ToChecked();
  GLint layer = Nan::To<int32_t>(info[4]).ToChecked();
  glFramebufferTextureLayer(target, attachment, texture, level, layer);
}

GL_METHOD(InvalidateFramebuffer) {
  GL_BOILERPLATE;
  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  auto attachments = info[1].As<v8::Array>();
  GLsizei count = attachments->Length();
  std::vector<GLenum> attachmentList(count);
  for (GLsizei i = 0; i < count; i++)
    attachmentList[i] = Nan::To<int32_t>(Nan::Get(attachments, i).ToLocalChecked()).ToChecked();
  glInvalidateFramebuffer(target, count, attachmentList.data());
}

GL_METHOD(InvalidateSubFramebuffer) {
  GL_BOILERPLATE;
  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  auto attachments = info[1].As<v8::Array>();
  GLsizei count = attachments->Length();
  std::vector<GLenum> attachmentList(count);
  for (GLsizei i = 0; i < count; i++)
    attachmentList[i] = Nan::To<int32_t>(Nan::Get(attachments, i).ToLocalChecked()).ToChecked();
  GLint x = Nan::To<int32_t>(info[2]).ToChecked();
  GLint y = Nan::To<int32_t>(info[3]).ToChecked();
  GLsizei width = Nan::To<int32_t>(info[4]).ToChecked();
  GLsizei height = Nan::To<int32_t>(info[5]).ToChecked();
  glInvalidateSubFramebuffer(target, count, attachmentList.data(), x, y, width, height);
}

GL_METHOD(ReadBuffer) {
  GL_BOILERPLATE;
  GLenum src = OverrideDrawBufferEnum(Nan::To<int32_t>(info[0]).ToChecked());
  glReadBuffer(src);
}

GL_METHOD(GetInternalformatParameter) {
  GL_BOILERPLATE;
  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLenum internalformat = Nan::To<int32_t>(info[1]).ToChecked();
  GLenum pname = Nan::To<int32_t>(info[2]).ToChecked();

  // SAMPLES gives a value for each sample count the format supports, and NUM_SAMPLE_COUNTS says how many.
  if (pname == GL_SAMPLES) {
    GLint count = 0;
    glGetInternalformativ(target, internalformat, GL_NUM_SAMPLE_COUNTS, 1, &count);
    std::vector<GLint> samples(count > 0 ? count : 0);
    // With no sample counts, GL has either set an error, which asking again would set again, or has none to give.
    if (!samples.empty()) {
      glGetInternalformativ(target, internalformat, pname, samples.size(), samples.data());
    }
    v8::Local<v8::Array> result = Nan::New<v8::Array>(samples.size());
    for (size_t i = 0; i < samples.size(); i++) {
      Nan::Set(result, i, Nan::New(samples[i]));
    }
    info.GetReturnValue().Set(result);
    return;
  }

  GLint result = 0;
  glGetInternalformativ(target, internalformat, pname, 1, &result);
  info.GetReturnValue().Set(Nan::New(result));
}

GL_METHOD(RenderbufferStorageMultisample) {
  GL_BOILERPLATE;
  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLsizei samples = Nan::To<int32_t>(info[1]).ToChecked();
  GLenum internalformat = Nan::To<int32_t>(info[2]).ToChecked();
  GLsizei width = Nan::To<int32_t>(info[3]).ToChecked();
  GLsizei height = Nan::To<int32_t>(info[4]).ToChecked();
  // As in RenderbufferStorage, the drawing buffer's depth without stencil is the preferred depth.
  if (internalformat == GL_DEPTH_COMPONENT32_OES) {
    internalformat = inst->preferredDepth;
  }
  // Only the drawing buffer is multisampled in WebGL1, whose OpenGL ES 2 context has ANGLE_framebuffer_multisample's function instead.
  if (inst->isWebGL2) {
    glRenderbufferStorageMultisample(target, samples, internalformat, width, height);
  } else {
    glRenderbufferStorageMultisampleANGLE(target, samples, internalformat, width, height);
  }
}

GL_METHOD(TexStorage2D) {
  GL_BOILERPLATE;
  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLsizei levels = Nan::To<int32_t>(info[1]).ToChecked();
  GLenum internalformat = Nan::To<int32_t>(info[2]).ToChecked();
  GLsizei width = Nan::To<int32_t>(info[3]).ToChecked();
  GLsizei height = Nan::To<int32_t>(info[4]).ToChecked();
  glTexStorage2D(target, levels, internalformat, width, height);
}

GL_METHOD(TexStorage3D) {
  GL_BOILERPLATE;
  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLsizei levels = Nan::To<int32_t>(info[1]).ToChecked();
  GLenum internalformat = Nan::To<int32_t>(info[2]).ToChecked();
  GLsizei width = Nan::To<int32_t>(info[3]).ToChecked();
  GLsizei height = Nan::To<int32_t>(info[4]).ToChecked();
  GLsizei depth = Nan::To<int32_t>(info[5]).ToChecked();
  glTexStorage3D(target, levels, internalformat, width, height, depth);
}

GL_METHOD(TexImage3D) {
  GL_BOILERPLATE;
  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLint level = Nan::To<int32_t>(info[1]).ToChecked();
  GLint internalformat = Nan::To<int32_t>(info[2]).ToChecked();
  GLsizei width = Nan::To<int32_t>(info[3]).ToChecked();
  GLsizei height = Nan::To<int32_t>(info[4]).ToChecked();
  GLsizei depth = Nan::To<int32_t>(info[5]).ToChecked();
  GLint border = Nan::To<int32_t>(info[6]).ToChecked();
  GLenum format = Nan::To<int32_t>(info[7]).ToChecked();
  GLenum type = Nan::To<int32_t>(info[8]).ToChecked();

  if (info[9]->IsNullOrUndefined()) {
    glTexImage3D(target, level, internalformat, width, height, depth, border, format, type,
                 nullptr);
  } else if (info[9]->IsNumber()) {
    const void *offset;
    if (GetUnpackBufferOffset(inst, info[9], &offset)) {
      glTexImage3DRobustANGLE(target, level, internalformat, width, height, depth, border, format,
                              type, 0, offset);
    }
  } else if (auto pixels = GetArrayBufferViewContentsOrThrow<uint8_t>(info[9], "TexImage3D")) {
    glTexImage3DRobustANGLE(target, level, internalformat, width, height, depth, border, format,
                            type, pixels->size(), pixels->data());
  }
}

GL_METHOD(TexSubImage3D) {
  GL_BOILERPLATE;
  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLint level = Nan::To<int32_t>(info[1]).ToChecked();
  GLint xoffset = Nan::To<int32_t>(info[2]).ToChecked();
  GLint yoffset = Nan::To<int32_t>(info[3]).ToChecked();
  GLint zoffset = Nan::To<int32_t>(info[4]).ToChecked();
  GLsizei width = Nan::To<int32_t>(info[5]).ToChecked();
  GLsizei height = Nan::To<int32_t>(info[6]).ToChecked();
  GLsizei depth = Nan::To<int32_t>(info[7]).ToChecked();
  GLenum format = Nan::To<int32_t>(info[8]).ToChecked();
  GLenum type = Nan::To<int32_t>(info[9]).ToChecked();

  if (info[10]->IsNumber()) {
    const void *offset;
    if (GetUnpackBufferOffset(inst, info[10], &offset)) {
      glTexSubImage3DRobustANGLE(target, level, xoffset, yoffset, zoffset, width, height, depth,
                                 format, type, 0, offset);
    }
    return;
  }

  std::span<uint8_t> pixels = GetArrayBufferViewContents<uint8_t>(info[10]);
  glTexSubImage3DRobustANGLE(target, level, xoffset, yoffset, zoffset, width, height, depth, format,
                             type, pixels.size(), pixels.data());
}

GL_METHOD(CopyTexSubImage3D) {
  GL_BOILERPLATE;
  DrawingBufferReadScope drawingBufferRead(inst);
  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLint level = Nan::To<int32_t>(info[1]).ToChecked();
  GLint xoffset = Nan::To<int32_t>(info[2]).ToChecked();
  GLint yoffset = Nan::To<int32_t>(info[3]).ToChecked();
  GLint zoffset = Nan::To<int32_t>(info[4]).ToChecked();
  GLint x = Nan::To<int32_t>(info[5]).ToChecked();
  GLint y = Nan::To<int32_t>(info[6]).ToChecked();
  GLsizei width = Nan::To<int32_t>(info[7]).ToChecked();
  GLsizei height = Nan::To<int32_t>(info[8]).ToChecked();
  glCopyTexSubImage3D(target, level, xoffset, yoffset, zoffset, x, y, width, height);
}

GL_METHOD(CompressedTexImage3D) {
  GL_BOILERPLATE;
  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLint level = Nan::To<int32_t>(info[1]).ToChecked();
  GLenum internalformat = Nan::To<int32_t>(info[2]).ToChecked();
  GLsizei width = Nan::To<int32_t>(info[3]).ToChecked();
  GLsizei height = Nan::To<int32_t>(info[4]).ToChecked();
  GLsizei depth = Nan::To<int32_t>(info[5]).ToChecked();
  GLint border = Nan::To<int32_t>(info[6]).ToChecked();
  if (info[7]->IsNumber()) {
    const void *offset;
    if (GetUnpackBufferOffset(inst, info[8], &offset, true)) {
      glCompressedTexImage3D(target, level, internalformat, width, height, depth, border,
                             Nan::To<int32_t>(info[7]).ToChecked(), offset);
    }
    return;
  }
  auto data = GetArrayBufferViewContentsOrThrow<uint8_t>(info[7], "CompressedTexImage3D");
  if (!data) {
    return;
  }
  // GL reads imageSize bytes, which is the data's length, as for CompressedTexImage2D.
  glCompressedTexImage3D(target, level, internalformat, width, height, depth, border, data->size(),
                         data->data());
}

GL_METHOD(CompressedTexSubImage3D) {
  GL_BOILERPLATE;
  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLint level = Nan::To<int32_t>(info[1]).ToChecked();
  GLint xoffset = Nan::To<int32_t>(info[2]).ToChecked();
  GLint yoffset = Nan::To<int32_t>(info[3]).ToChecked();
  GLint zoffset = Nan::To<int32_t>(info[4]).ToChecked();
  GLsizei width = Nan::To<int32_t>(info[5]).ToChecked();
  GLsizei height = Nan::To<int32_t>(info[6]).ToChecked();
  GLsizei depth = Nan::To<int32_t>(info[7]).ToChecked();
  GLenum format = Nan::To<int32_t>(info[8]).ToChecked();
  if (info[9]->IsNumber()) {
    const void *offset;
    if (GetUnpackBufferOffset(inst, info[10], &offset, true)) {
      glCompressedTexSubImage3D(target, level, xoffset, yoffset, zoffset, width, height, depth,
                                format, Nan::To<int32_t>(info[9]).ToChecked(), offset);
    }
    return;
  }
  auto data = GetArrayBufferViewContentsOrThrow<uint8_t>(info[9], "CompressedTexSubImage3D");
  if (!data) {
    return;
  }
  glCompressedTexSubImage3D(target, level, xoffset, yoffset, zoffset, width, height, depth, format,
                            data->size(), data->data());
}

GL_METHOD(GetFragDataLocation) {
  GL_BOILERPLATE;
  GLuint program = Nan::To<uint32_t>(info[0]).ToChecked();
  Nan::Utf8String name(info[1]);
  GLint location = glGetFragDataLocation(program, *name);
  info.GetReturnValue().Set(Nan::New(location));
}

GL_METHOD(Uniform1ui) {
  GL_BOILERPLATE;
  GLuint location = Nan::To<uint32_t>(info[0]).ToChecked();
  GLuint v0 = Nan::To<uint32_t>(info[1]).ToChecked();
  glUniform1ui(location, v0);
}

GL_METHOD(Uniform2ui) {
  GL_BOILERPLATE;
  GLuint location = Nan::To<uint32_t>(info[0]).ToChecked();
  GLuint v0 = Nan::To<uint32_t>(info[1]).ToChecked();
  GLuint v1 = Nan::To<uint32_t>(info[2]).ToChecked();
  glUniform2ui(location, v0, v1);
}

GL_METHOD(Uniform3ui) {
  GL_BOILERPLATE;
  GLuint location = Nan::To<uint32_t>(info[0]).ToChecked();
  GLuint v0 = Nan::To<uint32_t>(info[1]).ToChecked();
  GLuint v1 = Nan::To<uint32_t>(info[2]).ToChecked();
  GLuint v2 = Nan::To<uint32_t>(info[3]).ToChecked();
  glUniform3ui(location, v0, v1, v2);
}

GL_METHOD(Uniform4ui) {
  GL_BOILERPLATE;
  GLuint location = Nan::To<uint32_t>(info[0]).ToChecked();
  GLuint v0 = Nan::To<uint32_t>(info[1]).ToChecked();
  GLuint v1 = Nan::To<uint32_t>(info[2]).ToChecked();
  GLuint v2 = Nan::To<uint32_t>(info[3]).ToChecked();
  GLuint v3 = Nan::To<uint32_t>(info[4]).ToChecked();
  glUniform4ui(location, v0, v1, v2, v3);
}

GL_METHOD(Uniform1uiv) {
  GL_BOILERPLATE;
  SetUniformUiv(info, "Uniform1uiv", 1, glUniform1uiv);
}

GL_METHOD(Uniform2uiv) {
  GL_BOILERPLATE;
  SetUniformUiv(info, "Uniform2uiv", 2, glUniform2uiv);
}

GL_METHOD(Uniform3uiv) {
  GL_BOILERPLATE;
  SetUniformUiv(info, "Uniform3uiv", 3, glUniform3uiv);
}

GL_METHOD(Uniform4uiv) {
  GL_BOILERPLATE;
  SetUniformUiv(info, "Uniform4uiv", 4, glUniform4uiv);
}

GL_METHOD(UniformMatrix3x2fv) {
  GL_BOILERPLATE;
  SetUniformMatrices(info, "UniformMatrix3x2fv", 6, glUniformMatrix3x2fv);
}

GL_METHOD(UniformMatrix4x2fv) {
  GL_BOILERPLATE;
  SetUniformMatrices(info, "UniformMatrix4x2fv", 8, glUniformMatrix4x2fv);
}

GL_METHOD(UniformMatrix2x3fv) {
  GL_BOILERPLATE;
  SetUniformMatrices(info, "UniformMatrix2x3fv", 6, glUniformMatrix2x3fv);
}

GL_METHOD(UniformMatrix4x3fv) {
  GL_BOILERPLATE;
  SetUniformMatrices(info, "UniformMatrix4x3fv", 12, glUniformMatrix4x3fv);
}

GL_METHOD(UniformMatrix2x4fv) {
  GL_BOILERPLATE;
  SetUniformMatrices(info, "UniformMatrix2x4fv", 8, glUniformMatrix2x4fv);
}

GL_METHOD(UniformMatrix3x4fv) {
  GL_BOILERPLATE;
  SetUniformMatrices(info, "UniformMatrix3x4fv", 12, glUniformMatrix3x4fv);
}

GL_METHOD(VertexAttribI4i) {
  GL_BOILERPLATE;
  GLuint index = Nan::To<uint32_t>(info[0]).ToChecked();
  GLint x = Nan::To<int32_t>(info[1]).ToChecked();
  GLint y = Nan::To<int32_t>(info[2]).ToChecked();
  GLint z = Nan::To<int32_t>(info[3]).ToChecked();
  GLint w = Nan::To<int32_t>(info[4]).ToChecked();
  glVertexAttribI4i(index, x, y, z, w);
}

GL_METHOD(VertexAttribI4iv) {
  GL_BOILERPLATE;
  GLuint index = Nan::To<uint32_t>(info[0]).ToChecked();
  auto values = GetArrayBufferViewContentsOrThrow<GLint>(info[1], "VertexAttribI4iv");
  if (!values) {
    return;
  }
  glVertexAttribI4iv(index, values->data());
}

GL_METHOD(VertexAttribI4ui) {
  GL_BOILERPLATE;
  GLuint index = Nan::To<uint32_t>(info[0]).ToChecked();
  GLuint x = Nan::To<uint32_t>(info[1]).ToChecked();
  GLuint y = Nan::To<uint32_t>(info[2]).ToChecked();
  GLuint z = Nan::To<uint32_t>(info[3]).ToChecked();
  GLuint w = Nan::To<uint32_t>(info[4]).ToChecked();
  glVertexAttribI4ui(index, x, y, z, w);
}

GL_METHOD(VertexAttribI4uiv) {
  GL_BOILERPLATE;
  GLuint index = Nan::To<uint32_t>(info[0]).ToChecked();
  auto values = GetArrayBufferViewContentsOrThrow<GLuint>(info[1], "VertexAttribI4uiv");
  if (!values) {
    return;
  }
  glVertexAttribI4uiv(index, values->data());
}

GL_METHOD(VertexAttribIPointer) {
  GL_BOILERPLATE;
  GLuint index = Nan::To<uint32_t>(info[0]).ToChecked();
  GLint size = Nan::To<int32_t>(info[1]).ToChecked();
  GLenum type = Nan::To<int32_t>(info[2]).ToChecked();
  GLsizei stride = Nan::To<int32_t>(info[3]).ToChecked();
  GLintptr offset = Nan::To<int64_t>(info[4]).ToChecked();
  glVertexAttribIPointer(index, size, type, stride, reinterpret_cast<const void *>(offset));
}

GL_METHOD(VertexAttribDivisor) {
  GL_BOILERPLATE;
  GLuint index = Nan::To<uint32_t>(info[0]).ToChecked();
  GLuint divisor = Nan::To<uint32_t>(info[1]).ToChecked();
  glVertexAttribDivisor(index, divisor);
}

GL_METHOD(DrawArraysInstanced) {
  GL_BOILERPLATE;
  GLenum mode = Nan::To<int32_t>(info[0]).ToChecked();
  GLint first = Nan::To<int32_t>(info[1]).ToChecked();
  GLsizei count = Nan::To<int32_t>(info[2]).ToChecked();
  GLsizei instanceCount = Nan::To<int32_t>(info[3]).ToChecked();
  glDrawArraysInstanced(mode, first, count, instanceCount);
  inst->markDrawingBufferChanged();
  RENDERDOC_COUNTER();
}

GL_METHOD(DrawElementsInstanced) {
  GL_BOILERPLATE;
  GLenum mode = Nan::To<int32_t>(info[0]).ToChecked();
  GLsizei count = Nan::To<int32_t>(info[1]).ToChecked();
  GLenum type = Nan::To<int32_t>(info[2]).ToChecked();
  GLintptr offset = Nan::To<int64_t>(info[3]).ToChecked();
  GLsizei instanceCount = Nan::To<int32_t>(info[4]).ToChecked();
  glDrawElementsInstanced(mode, count, type, reinterpret_cast<const void *>(offset), instanceCount);
  inst->markDrawingBufferChanged();
  RENDERDOC_COUNTER();
}

GL_METHOD(DrawRangeElements) {
  GL_BOILERPLATE;
  GLenum mode = Nan::To<int32_t>(info[0]).ToChecked();
  GLuint start = Nan::To<uint32_t>(info[1]).ToChecked();
  GLuint end = Nan::To<uint32_t>(info[2]).ToChecked();
  GLsizei count = Nan::To<int32_t>(info[3]).ToChecked();
  GLenum type = Nan::To<int32_t>(info[4]).ToChecked();
  GLintptr offset = Nan::To<int64_t>(info[5]).ToChecked();
  glDrawRangeElements(mode, start, end, count, type, reinterpret_cast<const void *>(offset));
  inst->markDrawingBufferChanged();
  RENDERDOC_COUNTER();
}

GL_METHOD(DrawBuffers) {
  GL_BOILERPLATE;
  auto buffers = info[0].As<v8::Array>();
  GLsizei count = buffers->Length();
  std::vector<GLenum> bufferList(count);
  for (GLsizei i = 0; i < count; i++) {
    GLenum buffer = Nan::To<int32_t>(Nan::Get(buffers, i).ToLocalChecked()).ToChecked();
    bufferList[i] = OverrideDrawBufferEnum(buffer);
  }
  glDrawBuffers(count, bufferList.data());
}

GL_METHOD(ClearBufferfv) {
  GL_BOILERPLATE;
  GLenum buffer = Nan::To<int32_t>(info[0]).ToChecked();
  GLint drawbuffer = Nan::To<int32_t>(info[1]).ToChecked();
  auto values = GetArrayBufferViewContentsOrThrow<GLfloat>(info[2], "ClearBufferfv");
  if (!values) {
    return;
  }
  glClearBufferfv(buffer, drawbuffer, values->data());
  inst->markDrawingBufferChanged();
}

GL_METHOD(ClearBufferiv) {
  GL_BOILERPLATE;
  GLenum buffer = Nan::To<int32_t>(info[0]).ToChecked();
  GLint drawbuffer = Nan::To<int32_t>(info[1]).ToChecked();
  auto values = GetArrayBufferViewContentsOrThrow<GLint>(info[2], "ClearBufferiv");
  if (!values) {
    return;
  }
  glClearBufferiv(buffer, drawbuffer, values->data());
  inst->markDrawingBufferChanged();
}

GL_METHOD(ClearBufferuiv) {
  GL_BOILERPLATE;
  GLenum buffer = Nan::To<int32_t>(info[0]).ToChecked();
  GLint drawbuffer = Nan::To<int32_t>(info[1]).ToChecked();
  auto values = GetArrayBufferViewContentsOrThrow<GLuint>(info[2], "ClearBufferuiv");
  if (!values) {
    return;
  }
  glClearBufferuiv(buffer, drawbuffer, values->data());
  inst->markDrawingBufferChanged();
}

GL_METHOD(ClearBufferfi) {
  GL_BOILERPLATE;
  GLenum buffer = Nan::To<int32_t>(info[0]).ToChecked();
  GLint drawbuffer = Nan::To<int32_t>(info[1]).ToChecked();
  GLfloat depth = Nan::To<double>(info[2]).ToChecked();
  GLint stencil = Nan::To<int32_t>(info[3]).ToChecked();
  glClearBufferfi(buffer, drawbuffer, depth, stencil);
  inst->markDrawingBufferChanged();
}

GL_METHOD(CreateQuery) {
  GL_BOILERPLATE;
  GLuint query = 0;
  glGenQueries(1, &query);
  info.GetReturnValue().Set(Nan::New(query));
}

GL_METHOD(DeleteQuery) {
  GL_BOILERPLATE;
  GLuint query = Nan::To<uint32_t>(info[0]).ToChecked();
  glDeleteQueries(1, &query);
}

GL_METHOD(IsQuery) {
  GL_BOILERPLATE;
  GLuint query = Nan::To<uint32_t>(info[0]).ToChecked();
  GLboolean result = glIsQuery(query);
  info.GetReturnValue().Set(Nan::New(result != GL_FALSE));
}

GL_METHOD(BeginQuery) {
  GL_BOILERPLATE;
  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLuint query = Nan::To<uint32_t>(info[1]).ToChecked();
  glBeginQuery(target, query);
}

GL_METHOD(EndQuery) {
  GL_BOILERPLATE;
  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  glEndQuery(target);
}

GL_METHOD(GetQuery) {
  GL_BOILERPLATE;
  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLenum pname = Nan::To<int32_t>(info[1]).ToChecked();
  GLuint result = 0;
  glGetQueryiv(target, pname, reinterpret_cast<GLint *>(&result));
  info.GetReturnValue().Set(Nan::New(result));
}

GL_METHOD(GetQueryParameter) {
  GL_BOILERPLATE;
  GLuint query = Nan::To<uint32_t>(info[0]).ToChecked();
  GLenum pname = Nan::To<int32_t>(info[1]).ToChecked();
  // With EXT_disjoint_timer_query_webgl2, a result can be a number of nanoseconds, or a timestamp in them, which can be more than 32 bits hold. ANGLE's 64-bit query needs the extension enabled.
  if (pname == GL_QUERY_RESULT && inst->enabledExtensions.count("GL_EXT_disjoint_timer_query") != 0) {
    GLuint64 result = 0;
    glGetQueryObjectui64vEXT(query, pname, &result);
    info.GetReturnValue().Set(Nan::New<v8::Number>(static_cast<double>(result)));
    return;
  }
  GLuint result = 0;
  glGetQueryObjectuiv(query, pname, &result);
  info.GetReturnValue().Set(Nan::New(result));
}

// EXT_disjoint_timer_query's and EXT_disjoint_timer_query_webgl2's queryCounterEXT, which records the GPU's time in the query once the commands before it finish. ANGLE takes only TIMESTAMP_EXT, and a query that hasn't been used with another target.
GL_METHOD(QueryCounterEXT) {
  GL_BOILERPLATE;
  GLuint query = Nan::To<uint32_t>(info[0]).ToChecked();
  GLenum target = Nan::To<int32_t>(info[1]).ToChecked();
  glQueryCounterEXT(query, target);
}

// EXT_disjoint_timer_query's query methods, for WebGL1, which doesn't have OpenGL ES 3.0's. ANGLE checks the targets, the parameters, and the query's state, as it does for WebGL2's.
GL_METHOD(CreateQueryEXT) {
  GL_BOILERPLATE;
  GLuint query = 0;
  glGenQueriesEXT(1, &query);
  info.GetReturnValue().Set(Nan::New(query));
}

GL_METHOD(DeleteQueryEXT) {
  GL_BOILERPLATE;
  GLuint query = Nan::To<uint32_t>(info[0]).ToChecked();
  glDeleteQueriesEXT(1, &query);
}

GL_METHOD(IsQueryEXT) {
  GL_BOILERPLATE;
  GLuint query = Nan::To<uint32_t>(info[0]).ToChecked();
  info.GetReturnValue().Set(Nan::New<v8::Boolean>(glIsQueryEXT(query) != GL_FALSE));
}

GL_METHOD(BeginQueryEXT) {
  GL_BOILERPLATE;
  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLuint query = Nan::To<uint32_t>(info[1]).ToChecked();
  glBeginQueryEXT(target, query);
}

GL_METHOD(EndQueryEXT) {
  GL_BOILERPLATE;
  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  glEndQueryEXT(target);
}

GL_METHOD(GetQueryEXT) {
  GL_BOILERPLATE;
  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLenum pname = Nan::To<int32_t>(info[1]).ToChecked();
  GLint result = 0;
  glGetQueryivEXT(target, pname, &result);
  info.GetReturnValue().Set(Nan::New(result));
}

GL_METHOD(GetQueryObjectEXT) {
  GL_BOILERPLATE;
  GLuint query = Nan::To<uint32_t>(info[0]).ToChecked();
  GLenum pname = Nan::To<int32_t>(info[1]).ToChecked();
  // A result is a number of nanoseconds, or a timestamp in them, which can be more than 32 bits hold.
  if (pname == GL_QUERY_RESULT_EXT) {
    GLuint64 result = 0;
    glGetQueryObjectui64vEXT(query, pname, &result);
    info.GetReturnValue().Set(Nan::New<v8::Number>(static_cast<double>(result)));
    return;
  }
  GLuint result = 0;
  glGetQueryObjectuivEXT(query, pname, &result);
  info.GetReturnValue().Set(Nan::New(result));
}

GL_METHOD(CreateSampler) {
  GL_BOILERPLATE;
  GLuint sampler = 0;
  glGenSamplers(1, &sampler);
  info.GetReturnValue().Set(Nan::New(sampler));
}

GL_METHOD(DeleteSampler) {
  GL_BOILERPLATE;
  GLuint sampler = Nan::To<uint32_t>(info[0]).ToChecked();
  glDeleteSamplers(1, &sampler);
}

GL_METHOD(IsSampler) {
  GL_BOILERPLATE;
  GLuint sampler = Nan::To<uint32_t>(info[0]).ToChecked();
  GLboolean result = glIsSampler(sampler);
  info.GetReturnValue().Set(Nan::New(result != GL_FALSE));
}

GL_METHOD(BindSampler) {
  GL_BOILERPLATE;
  GLuint unit = Nan::To<uint32_t>(info[0]).ToChecked();
  GLuint sampler = Nan::To<uint32_t>(info[1]).ToChecked();
  glBindSampler(unit, sampler);
}

GL_METHOD(SamplerParameteri) {
  GL_BOILERPLATE;
  GLuint sampler = Nan::To<uint32_t>(info[0]).ToChecked();
  GLenum pname = Nan::To<int32_t>(info[1]).ToChecked();
  GLint param = Nan::To<int32_t>(info[2]).ToChecked();
  glSamplerParameteri(sampler, pname, param);
}

GL_METHOD(SamplerParameterf) {
  GL_BOILERPLATE;
  GLuint sampler = Nan::To<uint32_t>(info[0]).ToChecked();
  GLenum pname = Nan::To<int32_t>(info[1]).ToChecked();
  GLfloat param = Nan::To<double>(info[2]).ToChecked();
  glSamplerParameterf(sampler, pname, param);
}

GL_METHOD(GetSamplerParameter) {
  GL_BOILERPLATE;
  GLuint sampler = Nan::To<uint32_t>(info[0]).ToChecked();
  GLenum pname = Nan::To<int32_t>(info[1]).ToChecked();
  // The level of detail limits and anisotropy are floats, which the integer query would round.
  if (pname == GL_TEXTURE_MIN_LOD || pname == GL_TEXTURE_MAX_LOD ||
      pname == GL_TEXTURE_MAX_ANISOTROPY_EXT) {
    GLfloat result = 0;
    glGetSamplerParameterfv(sampler, pname, &result);
    info.GetReturnValue().Set(Nan::New<v8::Number>(result));
    return;
  }
  GLint result = 0;
  glGetSamplerParameteriv(sampler, pname, &result);
  info.GetReturnValue().Set(Nan::New(result));
}

// ANGLE internally stores GLsync values as integer handles, so this is safe on ANGLE.
GLsync IntToSync(uint32_t intValue) {
  return reinterpret_cast<GLsync>(static_cast<uintptr_t>(intValue));
}

uint32_t SyncToInt(GLsync sync) { return static_cast<uint32_t>(reinterpret_cast<uintptr_t>(sync)); }

GL_METHOD(FenceSync) {
  GL_BOILERPLATE;
  GLenum condition = Nan::To<int32_t>(info[0]).ToChecked();
  GLbitfield flags = Nan::To<uint32_t>(info[1]).ToChecked();
  GLsync sync = glFenceSync(condition, flags);
  info.GetReturnValue().Set(Nan::New(SyncToInt(sync)));
}

GL_METHOD(IsSync) {
  GL_BOILERPLATE;
  GLsync sync = IntToSync(Nan::To<uint32_t>(info[0]).ToChecked());
  GLboolean result = glIsSync(sync);
  info.GetReturnValue().Set(Nan::New(result != GL_FALSE));
}

GL_METHOD(DeleteSync) {
  GL_BOILERPLATE;
  GLsync sync = IntToSync(Nan::To<uint32_t>(info[0]).ToChecked());
  glDeleteSync(sync);
}

GL_METHOD(ClientWaitSync) {
  GL_BOILERPLATE;
  GLsync sync = IntToSync(Nan::To<uint32_t>(info[0]).ToChecked());
  GLbitfield flags = Nan::To<uint32_t>(info[1]).ToChecked();
  GLuint64 timeout = Nan::To<int64_t>(info[2]).ToChecked();
  GLenum result = glClientWaitSync(sync, flags, timeout);
  info.GetReturnValue().Set(Nan::New(result));
}

GL_METHOD(WaitSync) {
  GL_BOILERPLATE;
  GLsync sync = IntToSync(Nan::To<uint32_t>(info[0]).ToChecked());
  GLbitfield flags = Nan::To<uint32_t>(info[1]).ToChecked();
  GLint64 timeout = Nan::To<int64_t>(info[2]).ToChecked();
  glWaitSync(sync, flags, timeout);
}

GL_METHOD(GetSyncParameter) {
  GL_BOILERPLATE;
  GLsync sync = IntToSync(Nan::To<uint32_t>(info[0]).ToChecked());
  GLenum pname = Nan::To<int32_t>(info[1]).ToChecked();
  GLint result = 0;
  glGetSynciv(sync, pname, 1, nullptr, &result);
  info.GetReturnValue().Set(Nan::New(result));
}

GL_METHOD(CreateTransformFeedback) {
  GL_BOILERPLATE;
  GLuint tf = 0;
  glGenTransformFeedbacks(1, &tf);
  info.GetReturnValue().Set(Nan::New(tf));
}

GL_METHOD(DeleteTransformFeedback) {
  GL_BOILERPLATE;
  GLuint tf = Nan::To<uint32_t>(info[0]).ToChecked();
  glDeleteTransformFeedbacks(1, &tf);
}

GL_METHOD(IsTransformFeedback) {
  GL_BOILERPLATE;
  GLuint tf = Nan::To<uint32_t>(info[0]).ToChecked();
  GLboolean result = glIsTransformFeedback(tf);
  info.GetReturnValue().Set(Nan::New(result != GL_FALSE));
}

GL_METHOD(BindTransformFeedback) {
  GL_BOILERPLATE;
  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLuint tf = Nan::To<uint32_t>(info[1]).ToChecked();
  glBindTransformFeedback(target, tf);
}

GL_METHOD(BeginTransformFeedback) {
  GL_BOILERPLATE;
  GLenum primitiveMode = Nan::To<int32_t>(info[0]).ToChecked();
  glBeginTransformFeedback(primitiveMode);
}

GL_METHOD(EndTransformFeedback) {
  GL_BOILERPLATE;
  glEndTransformFeedback();
}

GL_METHOD(TransformFeedbackVaryings) {
  GL_BOILERPLATE;
  GLuint program = Nan::To<uint32_t>(info[0]).ToChecked();
  auto varyings = info[1].As<v8::Array>();
  GLenum bufferMode = Nan::To<int32_t>(info[2]).ToChecked();
  GLsizei count = varyings->Length();
  // Each Nan::Utf8String frees its characters when it goes out of scope, so the names are copied into strings that last until GL has read them.
  std::vector<std::string> names(count);
  std::vector<const char *> namePointers(count);
  for (GLsizei i = 0; i < count; i++) {
    Nan::Utf8String name(Nan::Get(varyings, i).ToLocalChecked());
    names[i] = std::string(*name, name.length());
    namePointers[i] = names[i].c_str();
  }
  glTransformFeedbackVaryings(program, count, namePointers.data(), bufferMode);
}

GL_METHOD(GetTransformFeedbackVarying) {
  GL_BOILERPLATE;
  GLuint program = Nan::To<uint32_t>(info[0]).ToChecked();
  GLuint index = Nan::To<uint32_t>(info[1]).ToChecked();
  // The longest name's length counts its null terminator, and is 0 when the program captures no varyings, in which case GL still sets the error for the index.
  GLint maxLength = 0;
  glGetProgramiv(program, GL_TRANSFORM_FEEDBACK_VARYING_MAX_LENGTH, &maxLength);
  std::vector<char> name(std::max(maxLength, 1));
  GLsizei length = 0;
  GLsizei size = 0;
  GLenum type = 0;
  glGetTransformFeedbackVarying(program, index, maxLength, &length, &size, &type, name.data());
  // GL sets an error, and writes nothing, for an index past the last varying.
  if (length <= 0) {
    info.GetReturnValue().SetNull();
    return;
  }
  v8::Local<v8::Object> result = Nan::New<v8::Object>();
  Nan::Set(result, Nan::New("name").ToLocalChecked(),
           Nan::New(name.data(), length).ToLocalChecked());
  Nan::Set(result, Nan::New("size").ToLocalChecked(), Nan::New(size));
  Nan::Set(result, Nan::New("type").ToLocalChecked(), Nan::New(type));
  info.GetReturnValue().Set(result);
}

GL_METHOD(PauseTransformFeedback) {
  GL_BOILERPLATE;
  glPauseTransformFeedback();
}

GL_METHOD(ResumeTransformFeedback) {
  GL_BOILERPLATE;
  glResumeTransformFeedback();
}

GL_METHOD(BindBufferBase) {
  GL_BOILERPLATE;
  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLuint index = Nan::To<uint32_t>(info[1]).ToChecked();
  GLuint buffer = Nan::To<uint32_t>(info[2]).ToChecked();
  glBindBufferBase(target, index, buffer);
}

GL_METHOD(BindBufferRange) {
  GL_BOILERPLATE;
  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLuint index = Nan::To<uint32_t>(info[1]).ToChecked();
  GLuint buffer = Nan::To<uint32_t>(info[2]).ToChecked();
  GLintptr offset = Nan::To<int64_t>(info[3]).ToChecked();
  GLsizeiptr size = Nan::To<int64_t>(info[4]).ToChecked();
  glBindBufferRange(target, index, buffer, offset, size);
}

GL_METHOD(GetIndexedParameter) {
  GL_BOILERPLATE;
  GLenum target = Nan::To<int32_t>(info[0]).ToChecked();
  GLuint index = Nan::To<uint32_t>(info[1]).ToChecked();

  // With OES_draw_buffers_indexed, a draw buffer's COLOR_WRITEMASK is four booleans. Without it, it's left to glGetIntegeri_v, which sets INVALID_ENUM for it, as WebGL requires.
  // glGetBooleani_v is an OpenGL ES 3.1 entry point, which ANGLE rejects in a 3.0 context, and none of the ANGLE libraries headless-gl ships export its robust form, so the mask is read as integers, with the robust form of glGetIntegeri_v, which writes no more than the four values there's room for.
  if (target == GL_COLOR_WRITEMASK &&
      inst->enabledExtensions.count("GL_OES_draw_buffers_indexed")) {
    GLint mask[4] = {};
    GLsizei length = 0;
    glGetIntegeri_vRobustANGLE(target, index, 4, &length, mask);
    v8::Local<v8::Array> result = Nan::New<v8::Array>(4);
    for (uint32_t i = 0; i < 4; i++) {
      Nan::Set(result, i, Nan::New<v8::Boolean>(mask[i] != 0));
    }
    info.GetReturnValue().Set(result);
    return;
  }

  GLint result = 0;
  glGetIntegeri_v(target, index, &result);
  info.GetReturnValue().Set(Nan::New(result));
}

GL_METHOD(GetUniformIndices) {
  GL_BOILERPLATE;
  GLuint program = Nan::To<uint32_t>(info[0]).ToChecked();
  auto uniformNames = info[1].As<v8::Array>();
  GLsizei count = uniformNames->Length();
  // Each Nan::Utf8String frees its characters when it goes out of scope, so the names are copied into strings that last until GL has read them.
  std::vector<std::string> names(count);
  std::vector<const char *> namePointers(count);
  for (GLsizei i = 0; i < count; i++) {
    Nan::Utf8String name(Nan::Get(uniformNames, i).ToLocalChecked());
    names[i] = std::string(*name, name.length());
    namePointers[i] = names[i].c_str();
  }
  std::vector<GLuint> indices(count, GL_INVALID_INDEX);
  glGetUniformIndices(program, count, namePointers.data(), indices.data());
  v8::Local<v8::Array> result = Nan::New<v8::Array>(count);
  for (GLsizei i = 0; i < count; i++) {
    Nan::Set(result, i, Nan::New(indices[i]));
  }
  info.GetReturnValue().Set(result);
}

GL_METHOD(GetActiveUniforms) {
  GL_BOILERPLATE;
  GLuint program = Nan::To<uint32_t>(info[0]).ToChecked();
  auto uniformIndices = info[1].As<v8::Array>();
  GLsizei count = uniformIndices->Length();
  std::vector<GLuint> indices(count);
  for (GLsizei i = 0; i < count; i++) {
    indices[i] = Nan::To<uint32_t>(Nan::Get(uniformIndices, i).ToLocalChecked()).ToChecked();
  }
  GLenum pname = Nan::To<int32_t>(info[2]).ToChecked();
  // Every parameter has one value for each uniform.
  std::vector<GLint> params(count);
  glGetActiveUniformsiv(program, count, indices.data(), pname, params.data());
  v8::Local<v8::Array> result = Nan::New<v8::Array>(count);
  for (GLsizei i = 0; i < count; i++) {
    Nan::Set(result, i, Nan::New(params[i]));
  }
  info.GetReturnValue().Set(result);
}

GL_METHOD(GetUniformBlockIndex) {
  GL_BOILERPLATE;
  GLuint program = Nan::To<uint32_t>(info[0]).ToChecked();
  Nan::Utf8String blockName(info[1]);
  GLuint index = glGetUniformBlockIndex(program, *blockName);
  info.GetReturnValue().Set(Nan::New(index));
}

GL_METHOD(GetActiveUniformBlockParameter) {
  GL_BOILERPLATE;
  GLuint program = Nan::To<uint32_t>(info[0]).ToChecked();
  GLuint uniformBlockIndex = Nan::To<uint32_t>(info[1]).ToChecked();
  GLenum pname = Nan::To<int32_t>(info[2]).ToChecked();

  // UNIFORM_BLOCK_ACTIVE_UNIFORM_INDICES gives an index for each of the block's uniforms, and every other parameter one value. The robust query keeps GL from writing past either.
  if (pname == GL_UNIFORM_BLOCK_ACTIVE_UNIFORM_INDICES) {
    GLint count = 0;
    glGetActiveUniformBlockiv(program, uniformBlockIndex, GL_UNIFORM_BLOCK_ACTIVE_UNIFORMS, &count);
    // A count of 0 means GL has set an error, and asking again would set another.
    if (count <= 0) {
      info.GetReturnValue().SetNull();
      return;
    }
    std::vector<GLint> indices(count);
    glGetActiveUniformBlockivRobustANGLE(program, uniformBlockIndex, pname, count, nullptr,
                                         indices.data());
    v8::Local<v8::Array> result = Nan::New<v8::Array>(count);
    for (GLint i = 0; i < count; i++) {
      Nan::Set(result, i, Nan::New(indices[i]));
    }
    info.GetReturnValue().Set(result);
    return;
  }

  GLint result = 0;
  glGetActiveUniformBlockivRobustANGLE(program, uniformBlockIndex, pname, 1, nullptr, &result);
  info.GetReturnValue().Set(Nan::New(result));
}

GL_METHOD(GetActiveUniformBlockName) {
  GL_BOILERPLATE;
  GLuint program = Nan::To<uint32_t>(info[0]).ToChecked();
  GLuint uniformBlockIndex = Nan::To<uint32_t>(info[1]).ToChecked();
  // The name's length counts its null terminator, and stays 0 when GL sets an error.
  GLint nameLength = 0;
  glGetActiveUniformBlockiv(program, uniformBlockIndex, GL_UNIFORM_BLOCK_NAME_LENGTH, &nameLength);
  if (nameLength <= 0) {
    info.GetReturnValue().SetNull();
    return;
  }
  std::vector<char> name(nameLength);
  GLsizei length = 0;
  glGetActiveUniformBlockName(program, uniformBlockIndex, nameLength, &length, name.data());
  info.GetReturnValue().Set(Nan::New(name.data(), length).ToLocalChecked());
}

GL_METHOD(UniformBlockBinding) {
  GL_BOILERPLATE;
  GLuint program = Nan::To<uint32_t>(info[0]).ToChecked();
  GLuint uniformBlockIndex = Nan::To<uint32_t>(info[1]).ToChecked();
  GLuint uniformBlockBinding = Nan::To<uint32_t>(info[2]).ToChecked();
  glUniformBlockBinding(program, uniformBlockIndex, uniformBlockBinding);
}

GL_METHOD(CreateVertexArray) {
  GL_BOILERPLATE;
  GLuint vao = 0;
  glGenVertexArrays(1, &vao);
  info.GetReturnValue().Set(Nan::New(vao));
}

GL_METHOD(DeleteVertexArray) {
  GL_BOILERPLATE;
  GLuint vao = Nan::To<uint32_t>(info[0]).ToChecked();
  glDeleteVertexArrays(1, &vao);
}

GL_METHOD(IsVertexArray) {
  GL_BOILERPLATE;
  GLuint vao = Nan::To<uint32_t>(info[0]).ToChecked();
  GLboolean result = glIsVertexArray(vao);
  info.GetReturnValue().Set(Nan::New(result != GL_FALSE));
}

GL_METHOD(BindVertexArray) {
  GL_BOILERPLATE;
  GLuint vao = Nan::To<uint32_t>(info[0]).ToChecked();
  glBindVertexArray(vao);
}
