# gl

[![ci](https://github.com/stackgl/headless-gl/actions/workflows/ci.yml/badge.svg)](https://github.com/stackgl/headless-gl/actions/workflows/ci.yml)
[![js-standard-style](https://img.shields.io/badge/code%20style-standard-brightgreen.svg)](http://standardjs.com/)

`gl` lets you create a WebGL context in [Node.js](https://nodejs.org/en/) without making a window or loading a full browser environment.

* **WebGL 1 and WebGL 2**, with [most of their extensions](#what-extensions-are-supported).
* **Rendered by [ANGLE](https://chromium.googlesource.com/angle/angle)**, which Chrome and Safari render WebGL with: on the GPU with Metal on macOS and Direct3D 11 on Windows, and on Linux with OpenGL when there's an X server, or otherwise on the CPU with SwiftShader, which needs no X server or GPU. See [Backends](#backends).
* **Prebuilt binaries** for Node.js 22, 24, and 26 on macOS, Windows, and Linux (glibc, and musl as on Alpine), on x64 and arm64.
* **Canvases:** [`createCanvas`](#canvases) makes a canvas whose `getContext` creates the context, for code written for browsers, such as three.js.
* **TypeScript types** are included.

It aspires to fully conform to the [WebGL 1.0.3 specification](https://www.khronos.org/registry/webgl/specs/1.0.3/). Of the 636 tests in the [WebGL 1.0.3 conformance suite](https://www.khronos.org/registry/webgl/conformance-suites/1.0.3/webgl-conformance-tests.html) that can run outside a browser, it runs 633, and they all pass on every backend our CI tests: Metal and OpenGL on macOS; OpenGL, OpenGL ES, and SwiftShader on Linux; and Direct3D 11 on Windows. One more is skipped with Direct3D 11, and one with Apple's software OpenGL renderer. The other three need a browser's compositing or the browser's own context classes. The suite's remaining 42 tests need a browser, for example for image and video elements, workers, or a page to show the canvas on.

Every WebGL2 method is implemented, and Khronos's [WebGL 2 conformance tests](https://registry.khronos.org/webgl/sdk/tests/webgl-conformance-tests.html) run in CI, but not all of them pass yet. The files in [`test/webgl2-conformance/expectations`](test/webgl2-conformance/expectations) list the ones that don't, for each backend that CI runs them on.

## Install
Installing `headless-gl` on a supported platform is a snap using one of the prebuilt binaries. Using [npm](https://www.npmjs.com/), run the command

```
npm install gl
```

On Linux, also install the X11 client libraries, which ANGLE needs even when it renders without an X server:

* Debian and Ubuntu: `sudo apt-get install -y libx11-6 libxext6 libxcb1`
* RHEL, Fedora, and Amazon Linux: `sudo dnf install -y libX11 libXext libxcb`
* Alpine: `apk add libx11`

macOS and Windows need nothing else.

npm 12 and later don't run the install scripts of dependencies you haven't approved, and `gl` uses its install script to download a prebuilt binary or build one from source. If loading `gl` fails with "Could not locate the bindings file", approve the script and rebuild:

```
npm install-scripts approve --no-allow-scripts-pin gl
npm rebuild gl
```

Without `--no-allow-scripts-pin`, the approval only covers the installed version, so upgrading `gl` needs approving again. For a global install or `npx`, pass `--allow-scripts=gl`. pnpm and Bun also skip dependencies' install scripts until you allow them, with `pnpm approve-builds gl` or `bun pm trust gl`.

Prebuilt binaries are generally available for LTS Node.js versions (e.g. 22, 24, 26) until they reach EOL. If your system is not supported, then please see the [system dependencies](#system-dependencies) section on how to configure your build environment. Patches to improve support are always welcome!

To build from source even where a prebuilt binary exists, set the environment variable `npm_config_build_from_source` to `gl` when installing or rebuilding it, for example `npm_config_build_from_source=gl npm rebuild gl`. Setting it to `true` instead also builds from source any other dependency that downloads prebuilt binaries the same way.

When `gl` builds from source, it downloads the ANGLE libraries for your platform from this repository's [GitHub releases](https://github.com/stackgl/headless-gl/releases), since the npm package doesn't include them. To build without access to GitHub, set `HEADLESS_GL_ANGLE_MIRROR` to a URL or a local folder with the same `.gz` files.

## Supported platforms and Node.js versions

| Platform | Architectures | Prebuilt binaries need | Default backend |
|---|---|---|---|
| macOS | arm64, x64 | macOS 13 or later | Metal, or OpenGL on Macs without Metal |
| Linux with glibc | x64, arm64 | glibc 2.34 or later, as in Debian 12, Ubuntu 22.04, RHEL 9, and Amazon Linux 2023 | OpenGL when there's an X server, otherwise SwiftShader |
| Linux with musl | x64, arm64 | musl, as in Alpine 3.22 or later | OpenGL when there's an X server, otherwise SwiftShader |
| Windows | x64, arm64 | Windows 10 or later | Direct3D 11 |

Node.js 22, 24, and 26 are tested and have prebuilt binaries. Other versions from 22 up build from source, as [System dependencies](#system-dependencies) describes.

## Quick start

```javascript
import createGL from 'gl'

// A 64×64 WebGL context, with nothing shown on screen.
const gl = createGL(64, 64)

// Clear it to red, and read back one pixel.
gl.clearColor(1, 0, 0, 1)
gl.clear(gl.COLOR_BUFFER_BIT)
const pixel = new Uint8Array(4)
gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
console.log(pixel) // Uint8Array(4) [ 255, 0, 0, 255 ]
```

* For WebGL2, create the context with `createGL(64, 64, {}, { contextType: 'webgl2' })`.
* For libraries that take a canvas, such as three.js, use [`createCanvas`](#canvases).
* To save what you've drawn as an image, see the [sharp example](#canvases) under Canvases.

The examples in this README are ES modules, so put them in a `.mjs` file, or in a package whose `package.json` has `"type": "module"`. In CommonJS, `const createGL = require('gl')` loads the same function, with the other exports, such as `createCanvas`, as its properties.

## API

`headless-gl` exports a function which you can use to create a WebGL context with the given context attributes, and [`createCanvas`](#canvases), which creates a canvas whose `getContext` creates one, as in browsers:

```javascript
import createGL from 'gl'

const gl = createGL(width, height)
```

* `width` is the width of the drawing buffer
* `height` is the height of the drawing buffer
* `contextAttributes` is an optional object whose properties are the [WebGL context attributes](https://www.khronos.org/registry/webgl/specs/latest/1.0/#5.2). `alpha`, `depth`, `stencil`, and `antialias` change the drawing buffer, and `antialias` is on by default, as [Antialiasing](#antialiasing) describes. Nothing composites the drawing buffer in Node, so it's always preserved whatever `preserveDrawingBuffer` is. `premultipliedAlpha` says whether uploading `gl.canvas` as a texture takes the drawing buffer's colors to be premultiplied by alpha. `failIfMajorPerformanceCaveat` makes creating the context fail when it would render on the CPU, as in browsers: with Mesa's llvmpipe, SwiftShader, Windows's WARP, or Apple's software renderer. `'auto'` then skips the [backends](#backends) that would, and fails only when they all would. With Metal, `powerPreference` can choose the GPU, as [Backends](#backends) says. The rest only change what `getContextAttributes` reports.
* `options` is an optional object whose `contextType` property is the type of context to create, as `getContext` takes it: `'webgl'`, the default, for WebGL1, or `'webgl2'` for WebGL2. Its `backend` property chooses what renders the context, as [Backends](#backends) describes.

If `width` or `height` is larger than the GPU allows, the drawing buffer is made as large as it allows, as in browsers, and `gl.drawingBufferWidth` and `gl.drawingBufferHeight` give its size. The `STACKGL_resize_drawingbuffer` extension does the same.

Every context has a `canvas`, as in browsers, which [Canvases](#canvases) describes.

**Returns** A new `WebGLRenderingContext` object, or a `WebGL2RenderingContext` when `options.contextType` is `'webgl2'`.

**Throws** an `Error` with the code `HEADLESS_GL_CONTEXT_CREATION_FAILED` if the context can't be created, for example when a library that ANGLE needs isn't installed, or the backend can't work on this machine. Throws a `RangeError` if `width` or `height` is less than 1, and a `TypeError` if `options.contextType` isn't `'webgl'` or `'webgl2'`, the backend isn't one of the [backends](#backends), or `contextAttributes.powerPreference` isn't `'default'`, `'low-power'`, or `'high-performance'`.

The message of an error with that code lists each backend that couldn't be used, with the reason, such as:

```
Couldn't create a WebGL context:
- opengl: Could not open the default X display (eglInitialize: EGL_NOT_INITIALIZED)
- swiftshader: Renders on the CPU, with ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver)
failIfMajorPerformanceCaveat is true, which refuses backends that render on the CPU.
```

A backend that isn't available on this OS or in this build gives a message of one line instead, which lists the backends this build supports.

The function also has `WebGLRenderingContext` and `WebGL2RenderingContext` properties, the classes of the contexts it creates, which you can also import by name. Use them with `instanceof` to check a context's version:

```javascript
import { WebGL2RenderingContext } from 'gl'

gl instanceof WebGL2RenderingContext
```

The classes of the objects contexts return are exported the same way, as browsers have them as globals: `WebGLActiveInfo`, `WebGLBuffer`, `WebGLFramebuffer`, `WebGLProgram`, `WebGLQuery`, `WebGLRenderbuffer`, `WebGLSampler`, `WebGLShader`, `WebGLShaderPrecisionFormat`, `WebGLSync`, `WebGLTexture`, `WebGLTransformFeedback`, `WebGLUniformLocation`, and `WebGLVertexArrayObject`. So `gl.createProgram() instanceof WebGLProgram` is true.

None of these classes can be constructed directly.

### Canvases

`createCanvas(width, height, options)` creates a canvas without a context, for code that calls `getContext` itself, as code written for browsers, and libraries that expect a browser's canvas, do. `options` is optional, and its `backend` property chooses what renders the context, as [Backends](#backends) describes:

```javascript
import { createCanvas } from 'gl'

const canvas = createCanvas(256, 256)
const gl = canvas.getContext('webgl2', { alpha: false })
```

* `getContext('webgl')`, or the legacy `'experimental-webgl'`, creates a WebGL1 context with the context attributes it's given, and `getContext('webgl2')` a WebGL2 one. Later calls return the same context, or `null` for the other version, and other context ids give `null`, as in browsers.
* When the context can't be created, `getContext` fires a `webglcontextcreationerror` event at the canvas, whose `statusMessage` gives the reason, and returns `null`, as browsers do, where `createGL` throws. The event's class is exported as `WebGLContextEvent`.
* As on an `OffscreenCanvas`, `width` and `height` are required, and fractions are truncated. A size that's missing, negative, infinite, or above `Number.MAX_SAFE_INTEGER` throws a `TypeError`. A width or height of 0 makes the drawing buffer 1 pixel in that direction, while `createGL` needs at least 1×1.
* The canvas's class is exported as `HeadlessCanvas`, for `instanceof` checks, and `new HeadlessCanvas(width, height, options)` is the same as `createCanvas(width, height, options)`.

Every context has a canvas, which `gl.canvas` returns, including contexts from `createGL`:

* Setting its `width` or `height` to a new value resizes the drawing buffer and clears it. As in browsers, setting the size it already has does nothing.
* Texture uploads take the canvas as an image of its drawing buffer, as browsers do, and so does another library's canvas whose `getContext` returns a headless-gl context. Either can be another context's canvas or the uploading context's own. When the canvas's context is on the uploading context's backend, `texImage2D` and `texSubImage2D` copy the drawing buffer on the GPU, as Chrome does. For a 1920×1080 canvas with Metal on an M2 Pro, that took a median of 1.2 ms, against 7.4 ms to read it back. A backend that renders on the CPU, such as SwiftShader or llvmpipe, reads it back, which is faster there, and so do `texImage3D` and an upload whose `unpackColorSpace` isn't the canvas's `drawingBufferColorSpace`.
* Its `style` is an object that nothing reads, for code that styles a canvas as it resizes it, as three.js's `setSize` does.
* Assigning `gl.canvas` replaces it, for libraries that wrap a context in a canvas of their own. The context's events then go to the replacement, through its `dispatchEvent`. A replacement without `dispatchEvent` gets none, so its context can't be restored after a loss.
* Posting it to a worker throws a `DataCloneError`, in Node 22.10 and later, since a context can't move to another thread. To draw in a worker, load `gl` only in that worker, never in the main thread, and create the canvas there. `gl` works in only one thread per process: once a thread has loaded it, loading it in another thread throws "Module did not self-register".
* Its `[Symbol.dispose]()` destroys its context, as `STACKGL_destroy_context` does, so `using canvas = createCanvas(width, height)` frees the context when the block ends, in Node versions with `using` declarations (24 and later). Browsers' canvases don't have it.

Canvases have no `toDataURL`, `toBlob`, or `convertToBlob`. To save what a context has drawn as an image, read its pixels with `readPixels` and encode them with an image library, such as [sharp](https://sharp.pixelplumbing.com):

```javascript
import sharp from 'sharp'

const width = gl.drawingBufferWidth
const height = gl.drawingBufferHeight
const pixels = new Uint8Array(width * height * 4)
gl.bindFramebuffer(gl.FRAMEBUFFER, null)
gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)

// readPixels gives the bottom row first, so flip the image to put the top row first.
await sharp(pixels, { raw: { width, height, channels: 4 } }).flip().toFile('image.png')
```

### TypeScript

headless-gl includes TypeScript types for its contexts, so projects don't need TypeScript's DOM types. They follow the DOM's WebGL types, except that a context's `canvas` is headless-gl's own, and texture uploads take an object with pixel data, like `ImageData`, an object with a 2D context, like a node-canvas `Canvas`, or a headless-gl canvas, instead of DOM elements.

To pass a context to code that expects the DOM's `WebGLRenderingContext`, such as three.js, cast it with `gl as WebGLRenderingContext`. That's why `gl.canvas` is typed without `[Symbol.dispose]`, which a DOM `<canvas>` doesn't have; cast it to `HeadlessCanvas` to call that. To type every context as the DOM's, add this to your project:

```ts
declare module 'gl' {
  interface CustomContextTypes {
    WebGLRenderingContext: globalThis.WebGLRenderingContext
    WebGL2RenderingContext: globalThis.WebGL2RenderingContext
  }
}
```

Both need the DOM types in your project.

### Extensions

In addition to all the usual WebGL methods, `headless-gl` exposes some custom extensions to make it easier to manage WebGL context resources in a server side environment:

#### `STACKGL_resize_drawingbuffer`

This extension provides a mechanism to resize the drawing buffer of a WebGL context once it is created.

It sets the canvas's size, like setting `gl.canvas.width` and `gl.canvas.height`, except that it throws for a width or height below 1.

##### Example

```javascript
import assert from 'node:assert'
import createGL from 'gl'

const gl = createGL(10, 10)
assert(gl.drawingBufferHeight === 10 && gl.drawingBufferWidth === 10)

const ext = gl.getExtension('STACKGL_resize_drawingbuffer')
ext.resize(20, 5)
assert(gl.drawingBufferWidth === 20 && gl.drawingBufferHeight === 5)
```

##### IDL
```
[NoInterfaceObject]
interface STACKGL_resize_drawingbuffer {
    void resize(GLint width, GLint height);
};
```

##### `ext.resize(width, height)`
Resizes the drawing buffer of a WebGL rendering context

* `width` is the new width of the drawing buffer for the context
* `height` is the new height of the drawing buffer for the context

Unlike the spec's extensions, it stays the same object through a loss and resizes the restored context, as `WEBGL_lose_context` keeps working, so it can be kept from when the context was created. While the context is lost, it sets the canvas's size, which the restored context gets, as setting the canvas's `width` and `height` does, and as in browsers.

#### `STACKGL_destroy_context`

Destroys the WebGL context immediately, reclaiming all resources associated with it.

For long-running jobs, garbage collection of contexts is often not fast enough. To prevent the system from becoming overloaded with unused contexts, you can force the system to reclaim a WebGL context immediately by calling `.destroy()`.

##### Example

```javascript
import createGL from 'gl'

const gl = createGL(10, 10)

const ext = gl.getExtension('STACKGL_destroy_context')
ext.destroy()
```

##### IDL

```
[NoInterfaceObject]
interface STACKGL_destroy_context {
    void destroy();
};
```

##### `gl.getExtension('STACKGL_destroy_context').destroy()`
Immediately destroys the context and all associated resources, which loses the context for good. It then behaves as a lost context does in browsers: `isContextLost()` returns `true`, `getError()` returns `CONTEXT_LOST_WEBGL` once, and the other methods do nothing and return `null`, or the values the WebGL spec gives for a lost context, so code that deletes its objects afterwards still works. As for any loss, `webglcontextlost` fires at the canvas after the current task, but unlike after `WEBGL_lose_context`'s `loseContext()`, canceling it doesn't let `restoreContext()` restore the context. Calling `destroy()` again does nothing. A canvas's `[Symbol.dispose]()` destroys its context the same way.

Unlike the spec's extensions, it stays the same object through a loss and destroys the restored context, as `WEBGL_lose_context` keeps working, so code that keeps it from when it created the context can still destroy the context, as a browser's canvas can be disposed of after a loss. `getExtension()` still gives it while a context is lost, too, so `gl.getExtension('STACKGL_destroy_context').destroy()` works after a library has lost the context, as PixiJS does when it's destroyed. Calling it while the context is lost stops the context from being restored.

### WebGL2

To create a WebGL2 context, set the `contextType` property to `'webgl2'` in the `options` argument:

```javascript
const gl = createGL(width, height, {}, { contextType: 'webgl2' })
```

Unlike in browsers, query results, including those of `EXT_disjoint_timer_query` in WebGL1, and sync objects are ready as soon as the GPU finishes, which can be before control returns to the event loop, and `clientWaitSync` can wait for up to `MAX_CLIENT_WAIT_TIMEOUT_WEBGL` nanoseconds, which is `Number.MAX_SAFE_INTEGER`. Code that waits the way browsers require, by checking again in a later callback, works the same.

The GPU only starts on commands once they've been submitted, and nothing submits them while Node is idle, as compositing the page does in a browser, so a single check after a delay can still find a result pending. Checking a pending query or fence submits them, as in Chrome, so checking again in a later callback gets the result. Calling `gl.flush()` after `endQuery()` or `fenceSync()` gets it a callback sooner, in browsers too. After `gl.finish()`, every result is ready, though browsers only give it in a later callback.

### Antialiasing

As in browsers, the `antialias` context attribute is on by default: the drawing buffer is multisampled, with up to 4 samples, so the edges of triangles, lines, and points are smooth. Reading it, with `readPixels`, a texture copy, or by uploading `gl.canvas` as a texture, gives the resolved pixels. Where a backend can't multisample, the context draws without antialiasing, and `getContextAttributes()` reports `antialias: false`. Before version 10, headless-gl ignored `antialias` and never antialiased.

Antialiasing costs time and memory. In our measurements, a frame of 64 overlapping triangles drawn into a 1024×1024 canvas and read back took a median of 1.1 times as long with Metal on an M2 Pro. On the CPU, it took 2.5 times as long with SwiftShader, and 4.2 times with Mesa's llvmpipe. With the default attributes, the drawing buffer takes about 4.5 times the memory. Drawing into framebuffers of your own isn't affected.

In WebGL2, as in browsers, the antialiased default framebuffer is multisampled, so `blitFramebuffer` can't draw into it, and can only copy from it into a framebuffer of the same size and format, which resolves it. So code that antialiases by drawing into a multisampled renderbuffer of its own and blitting it into the drawing buffer gets `INVALID_OPERATION` from the blit, and the canvas stays as it was. It can draw into the drawing buffer instead, or set `antialias: false` to keep its own resolve.

With Mesa's llvmpipe before 25.3, as on Debian 12 and 13 and Ubuntu 24.04, through `'opengl'` or `'opengles'`, the scissor test lets an antialiased draw cover part of the pixels just left of and below the scissor box. That's a bug in Mesa, which 25.3 fixed.

With `'d3d11'`, reading the antialiased drawing buffer while an occlusion query is active makes the query report that samples passed, since the ANGLE that headless-gl uses resolves the drawing buffer with a draw of its own, which the query counts. Reading it after `endQuery()` avoids that.

Set `antialias: false` when you don't need smooth edges, as for computation on the GPU, or when you compare pixels exactly, as in snapshot tests, since antialiased edges can differ slightly from backend to backend:

```javascript
const gl = createGL(width, height, { antialias: false })
```

### Context loss

As in browsers, a context is lost when the GPU is reset, as when its driver stops a draw that takes too long, crashes, or is updated, and when the driver runs out of memory or reports another error. It then behaves as any lost context does: `isContextLost()` returns `true`, `getError()` returns `CONTEXT_LOST_WEBGL` once, the other methods do nothing, and `webglcontextlost` fires at the canvas after the current task. If a listener cancels that event, the context is restored a second later, without `restoreContext()`, and `webglcontextrestored` fires. As in Chrome, an attempt that fails is made again every second, until one works or the context is destroyed, and `restoreContext()` doesn't make it sooner. If nothing cancels the event, the context stays lost.

Browsers find out about a reset by themselves, but headless-gl asks ANGLE at the calls that wait on the GPU or read back from it, which is where a headless app's frames end: `readPixels`, `finish`, `flush`, `clientWaitSync`, `getSyncParameter`, `getQueryParameter`, `getBufferSubData`, `getShaderParameter` and `getProgramParameter` with `COMPLETION_STATUS_KHR`, `EXT_disjoint_timer_query`'s `getQueryObjectEXT`, and uploading a headless-gl canvas as a texture, as well as `isContextLost()`, and `getError()` once a call has failed because of the loss. Between a reset and the next of these calls, the other calls do nothing, but the context isn't lost yet. So to check that a frame was read, call `isContextLost()` after reading it:

```javascript
gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
if (gl.isContextLost()) {
  // pixels weren't read. Draw the frame again once webglcontextrestored fires.
}
```

ANGLE reports resets with `'d3d11'` and `'swiftshader'`, and with `'metal'`, which reports one when the GPU fails to run its commands, as after a timeout. With `'opengles'` and `'opengl'` on Linux, it reports them where the driver gives it reset notification, as Mesa does through `'opengles'`, but not through `'opengl'` under Xvfb, and `'opengl'` on macOS has no reset notification. Any error from the driver, such as running out of memory, loses the context with every backend, and headless-gl finds the loss at the same calls, with or without reset notification.

### Backends

headless-gl renders with [ANGLE](https://chromium.googlesource.com/angle/angle), which runs WebGL on one of several graphics APIs, its backends. The `backend` option chooses one, in `createGL`'s options or `createCanvas`'s:

```javascript
const gl = createGL(width, height, {}, { backend: 'swiftshader' })
const canvas = createCanvas(width, height, { backend: 'swiftshader' })
```

| `backend` | Renders with | Where |
|---|---|---|
| `'metal'` | Metal | macOS |
| `'opengl'` | the system's OpenGL | macOS, and Linux with an X server |
| `'d3d11'` | Direct3D 11 | Windows |
| `'swiftshader'` | [SwiftShader](https://swiftshader.googlesource.com/SwiftShader), on the CPU, with no GPU or X server | Linux |
| `'opengles'` | the system's OpenGL ES, with no X server, in [beta](#the-opengles-backend) | Linux with Mesa |
| `'auto'` | the first of these that works, except `'opengles'` | everywhere |

`'auto'` tries the system's own backends, then SwiftShader where the build includes it:

* macOS: Metal, then OpenGL, for Macs without Metal.
* Linux: OpenGL, when the `DISPLAY` environment variable is set and OpenGL works there, then SwiftShader.
* Windows: Direct3D 11.

When the `backend` option is undefined, the `HEADLESS_GL_BACKEND` environment variable chooses, as it is when the canvas is created, which sets the backend for code that creates contexts itself, such as another library's tests. When the variable is unset or empty, it's `'auto'`. A `backend` option, `'auto'` included, ignores the variable.

A value that isn't one of these, from the option or the variable, throws a `TypeError`. A backend that can't work on this machine makes creating the context fail: `createGL` throws an `Error` with the code `HEADLESS_GL_CONTEXT_CREATION_FAILED`, and `getContext` returns `null`, with a message that lists the backends this build supports.

On Windows, setting the `HEADLESS_GL_FORCE_WARP` environment variable to `1` makes `'d3d11'` render with [WARP](https://learn.microsoft.com/windows/win32/direct3darticles/directx-warp), Windows's renderer on the CPU, even on a machine with a GPU. headless-gl reads it when the process creates its first `'d3d11'` context, so set it before then. On a machine without a GPU, `'d3d11'` renders with WARP anyway.

With `'metal'`, setting the `powerPreference` context attribute to `'high-performance'` asks Metal for a discrete GPU, on a Mac that has one, as Chrome does. It's in beta, since we haven't tested it on a Mac with two GPUs. Other backends and values use the backend's default GPU, as Chrome does on Windows and Linux. A high-performance context is on a display of its own, so uploading a canvas between it and a context with another preference reads the canvas back, rather than copying it on the GPU. The renderer string from `WEBGL_debug_renderer_info` names the GPU a context got.

To see how a context is created, set the `NODE_DEBUG` environment variable to `gl`. headless-gl then prints, on stderr, which backends `'auto'` skips and tries, why each one that didn't work failed, and the backend and renderer the context gets. It also prints ANGLE's errors, warnings, and info messages, as ANGLE logs them. On Linux, headless-gl keeps those from stderr otherwise: ANGLE would print lines such as `ERR: Display.cpp:1119 (initialize): ANGLE Display::initialize error 12289: Could not open the default X display.` when `'auto'` tries OpenGL before SwiftShader, even though the context then works. Only a fatal error, after which ANGLE ends the process, still reaches stderr. On macOS, ANGLE writes them to the system log, and on Windows, its errors still reach stderr.

Backends differ in their limits, their extensions, and the exact pixels of some operations, so choose one explicitly where results have to match from machine to machine, such as on servers, in CI, and for pixel snapshots. In our tests, SwiftShader gave the same pixels on every machine with the same CPU architecture, on glibc and on musl, but slightly different ones on x64 and arm64. Its limits are lower than most GPUs': textures and renderbuffers up to 8192 pixels, 6 draw buffers, and 1-pixel-wide lines. It also has no `WEBGL_provoking_vertex`.

SwiftShader renders on the CPU, so it's slower than a GPU: on an Apple M2 Pro, drawing took a median of 10 times as long as on its GPU. On machines without a GPU, how it compares with Mesa's llvmpipe, which `'opengl'` under Xvfb and `'opengles'` use there, depends on the CPU. In a 4-CPU Linux arm64 container, SwiftShader drew about 2.5 times as fast as llvmpipe, but on GitHub's x64 runners llvmpipe drew heavy shaders about 3.6 times as fast. SwiftShader compiled shaders and read pixels back more slowly on both, and started faster and used less memory.

A context's renderer string tells which backend it got:

```javascript
const info = gl.getExtension('WEBGL_debug_renderer_info')
gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
// 'ANGLE (Apple, ANGLE Metal Renderer: Apple M2 Pro, Unspecified Version)'
// 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)'
// 'ANGLE (Mesa, llvmpipe (LLVM 19.1.7 128 bits), OpenGL ES 3.2)'
```

Contexts on different backends work side by side in one process.

Builds for macOS and Windows don't include SwiftShader, but copying its files next to the addon, in `build/Release` (`node_modules/gl/build/Release` in a project), adds it: `libvk_swiftshader.dylib` and `vk_swiftshader_icd.json` on macOS, and `vk_swiftshader.dll`, `vk_swiftshader_icd.json`, and `vulkan-1.dll` on Windows. Take them from Electron 45.8.2, which ships the version of ANGLE that headless-gl uses: on macOS they're in `Electron.app/Contents/Frameworks/Electron Framework.framework/Versions/A/Libraries`, and on Windows at the root of the zip. On Windows, headless-gl sets `VK_DRIVER_FILES` to the manifest's full path while it creates a SwiftShader context, unless it's set already, since the Vulkan loader can't open the path that ANGLE gives it. Rebuilding or reinstalling headless-gl replaces `build/Release`, so copy them again afterwards.

#### The `'opengles'` backend

`'opengles'` renders with Mesa through EGL, on Linux, with no X server. Mesa renders on a GPU that it drives, such as Intel's or AMD's, when the process can open the GPU's render node, such as `/dev/dri/renderD128`, and otherwise on the CPU with llvmpipe. Mesa falls back to llvmpipe without an error, only printing a warning such as `libEGL warning: failed to open /dev/dri/renderD128: Permission denied`, so check the renderer string: it names the GPU, or `llvmpipe` on the CPU. To make creating the context fail on the CPU instead, set the `failIfMajorPerformanceCaveat` context attribute. It needs Mesa's EGL and drivers:

* Debian and Ubuntu: `apt-get install -y libegl1 libegl-mesa0 libgl1-mesa-dri`
* RHEL, Fedora, and Amazon Linux: `dnf install -y mesa-libEGL mesa-dri-drivers`
* Alpine: `apk add mesa-egl mesa-dri-gallium`

It's in beta, so `'auto'` never chooses it. Our CI runs our tests on it with llvmpipe on Alpine, and both our tests and Khronos's WebGL 2 conformance tests on Ubuntu 26.04, with Ubuntu's own Mesa. On llvmpipe, it passed our tests with Mesa 22.3 to 26.3, on Debian 12 and 13, Ubuntu 22.04 to 26.04, Fedora 41 to 43, AlmaLinux 9 and 10, Amazon Linux 2023, and Alpine 3.22, 3.23, and 3.25, apart from these:

* It has no `WEBGL_provoking_vertex`.
* With Mesa 22.3, as on Debian 12, it has no `EXT_texture_mirror_clamp_to_edge`, in WebGL 1 or 2. Mesa 23.2 and later, as on Ubuntu 22.04, have it.
* With Mesa 25.3 to 26.1, as on RHEL 9 and 10 and their rebuilds, such as AlmaLinux, a WebGL 1 texture in `EXT_sRGB`'s `SRGB_ALPHA_EXT` format can't be rendered to, since Mesa reports its framebuffer as incomplete. sRGB renderbuffers and WebGL 2's `SRGB8_ALPHA8` textures work.
* With Mesa 25.2, as on Ubuntu 24.04, `blitFramebuffer` with `LINEAR` filtering writes to pixels it should leave alone when the source rectangle reaches past the read framebuffer, and on arm64, it also blends neighboring pixels' colors into the edges of an sRGB blit. Neither happens with Mesa 26.2, as on Ubuntu 26.04, or on arm64 with Mesa 26.3, as on Alpine 3.25.
* With Mesa 25.2 and 26.2, as on Ubuntu 24.04 and 26.04, on x64, an `ANY_SAMPLES_PASSED` query that draws to more than one framebuffer reports that no samples passed when its last draw is scissored to an empty rectangle, though an earlier draw passed some. On arm64, it gives the right result.
* `readPixels` from an `R16UI`, `RG16UI`, or `RGBA16UI` texture or renderbuffer loses the context with the format and type that `IMPLEMENTATION_COLOR_READ_FORMAT` and `IMPLEMENTATION_COLOR_READ_TYPE` give for it, such as `RED_INTEGER` and `UNSIGNED_SHORT`. `RGBA_INTEGER` and `UNSIGNED_INT`, which WebGL 2 always allows, work.
* `readPixels` from `RG16_EXT` and `RG16_SNORM_EXT` loses the context with some formats and types, as footnote ⁸ under [What extensions are supported?](#what-extensions-are-supported) says.
* With a GPU, setting `LIBGL_ALWAYS_SOFTWARE=1` to force llvmpipe crashes the process inside Mesa.

It hasn't been tested with NVIDIA's driver.

## Limitations

* **Some GPU resets go unnoticed.** With `'metal'`, and with `'opengl'` on macOS, ANGLE doesn't report a GPU reset, so the context isn't lost after one, and headless-gl finds the others only at the calls that [Context loss](#context-loss) lists.
* **No 2D context.** `getContext('2d')` returns `null`. For 2D drawing, use a library such as [node-canvas](https://github.com/Automattic/node-canvas), whose canvases headless-gl can upload as textures.
* **No image export.** Canvases have no `toDataURL` or `toBlob`. Read the pixels and encode them, as [Canvases](#canvases) shows.
* **No `<img>` or `<video>` elements.** Texture uploads take pixel data, as the [FAQ](#how-are-img-and-video-elements-implemented) describes.
* **One thread per process.** `gl` works only in the first thread that loads it, the main thread or a worker. Another thread that loads it gets the error `Module did not self-register`, even after the first one has ended. To render in parallel, use child processes.
* **WebGL2 conformance.** Some of Khronos's [WebGL 2 conformance tests](https://registry.khronos.org/webgl/sdk/tests/webgl-conformance-tests.html) don't pass yet. The files in [`test/webgl2-conformance/expectations`](test/webgl2-conformance/expectations) list them, for each backend that CI runs them on.

## System dependencies

In most cases installing `headless-gl` from npm should just work. However, if you run into problems you might need to adjust your system configuration and make sure all your dependencies are up to date. For general information on building native modules, see the [`node-gyp`](https://github.com/nodejs/node-gyp) documentation.

#### macOS

Prebuilt binaries (arm64 and x64) need macOS 13 or later, and nothing else. To build from source, install [Python 3](https://www.python.org/) and the [Xcode](https://developer.apple.com/xcode/) Command Line Tools, with `xcode-select --install`.

#### Linux (glibc)

Prebuilt binaries for glibc 2.34 and later (x64 and arm64), such as Debian 12, Ubuntu 22.04, RHEL 9, and Amazon Linux 2023, need these libraries at runtime:

```
$ sudo apt-get install -y libx11-6 libxext6 libxcb1
```

On RHEL, Fedora, and Amazon Linux, install `libX11 libXext libxcb` with `dnf`. If one is missing, `createGL` throws an error naming the library it couldn't load.

To build from source, also install `build-essential` and `python3`. For headless use, see [below](#how-can-headless-gl-be-used-on-a-headless-linux-machine).

#### Alpine Linux

Prebuilt binaries for Alpine 3.22 and later (x64 and arm64) need libX11 at runtime:

```
$ apk add libx11
```

To build from source, also install `build-base` and `python3`. SwiftShader renders without an X server, so headless use needs nothing else. The `'opengl'` backend needs an X server and an OpenGL driver (see [below](#how-can-headless-gl-be-used-on-a-headless-linux-machine)), such as Xvfb and Mesa, with `apk add xvfb-run mesa-gl mesa-dri-gallium`.

#### Windows

Prebuilt binaries (x64 and arm64) need nothing else. ANGLE's Direct3D 11 backend compiles shaders with `d3dcompiler_47.dll`, which Windows 10 and later include.

To build from source, install [Python 3](https://www.python.org/) and [Visual Studio](https://visualstudio.microsoft.com/downloads/) with the "Desktop development with C++" workload, and on arm64 its ARM64 build tools.

## FAQ

### How can I use headless-gl with a continuous integration service?

`headless-gl` should work out of the box, as it does on GitHub Actions' Linux, macOS, and Windows runners. On Linux without an X server, it renders with SwiftShader. To test on Linux's OpenGL backend instead, run under Xvfb with Mesa, as described [below](#how-can-headless-gl-be-used-on-a-headless-linux-machine). For an example, see the [`ci` workflow](https://github.com/stackgl/headless-gl/blob/master/.github/workflows/ci.yml), which runs this repository's tests on GitHub Actions: with OpenGL under Xvfb, OpenGL ES, and SwiftShader on Linux, with Metal and OpenGL on macOS, and with Direct3D 11 on Windows.

### How can `headless-gl` be used on a headless Linux machine?

On a Linux machine without an X server, such as a cloud instance or a container, `headless-gl` renders with SwiftShader, on the CPU, which the Linux builds include. It needs only the runtime libraries listed under [System dependencies](#system-dependencies). To render on a GPU without an X server, try [the `'opengles'` backend](#the-opengles-backend), which is in beta.

The `'opengl'` backend, which renders with the system's OpenGL, as `headless-gl` 8 and the 9.0 release candidates did, needs an X server and an OpenGL driver, which such a machine usually doesn't have. Two packages provide them:

1. [Xvfb](https://en.wikipedia.org/wiki/Xvfb) is a lightweight X11 server which provides a back buffer for displaying X11 applications offscreen and reading back the pixels which were drawn offscreen. It is typically used in continuous integration systems.
2. [Mesa](https://docs.mesa3d.org) is the reference open source implementation of OpenGL. Its llvmpipe driver renders in software, which a machine without a GPU needs.

Installing Xvfb installs Mesa too:

* Debian and Ubuntu: `apt-get install -y xvfb xauth`
* RHEL, Fedora, and Amazon Linux: `dnf install -y xorg-x11-server-Xvfb`
* Alpine: `apk add xvfb-run mesa-gl mesa-dri-gallium`

Interacting with `Xvfb` requires you to start it in the background and to execute your `node` program with the DISPLAY environment variable set to whatever was configured when running Xvfb (the default being :99). If you want to do that reliably you'll have to start Xvfb as a service at boot time, which is extra configuration burden. Fortunately there is a wrapper script shipped with Xvfb known as `xvfb-run` which can start Xvfb on the fly, execute your Node.js program, and finally shut Xvfb down. Here's how to run it:

    xvfb-run -s "-ac -screen 0 1280x1024x24" <node program>

In a Docker container, start the container with `docker run --init`, or `init: true` in Docker Compose, since `xvfb-run` waits forever when it's the container's first process.

### Does headless-gl work in a browser?

Yes, with a bundler that follows the `browser` field of `package.json`, such as webpack, esbuild, Vite, or browserify. The `STACKGL_destroy_context` and `STACKGL_resize_drawingbuffer` extensions are emulated as well. There, `destroy()` loses the context with `WEBGL_lose_context`'s `loseContext()`, but as in Node, the context can't be restored after that, even if it was lost already.

In a browser, `createGL` creates a canvas, or an `OffscreenCanvas` in a worker, and calls its `getContext`, and throws the same errors as in Node. The reason in the error message comes from the browser, which often gives little or no detail.

`createCanvas` returns the same kind of canvas without a context, and `WebGLContextEvent` is the browser's. These are the browser's own canvases, not `HeadlessCanvas`es, which the browser build doesn't have. So they have the browser's image exports, such as `toDataURL`, and no `[Symbol.dispose]`. Their sizes follow the browser's rules, so an invalid size becomes 0 on a `<canvas>`.

### Does headless-gl work in Electron?

Yes, in Electron's main process, a [utility process](https://www.electronjs.org/docs/latest/api/utility-process), or a process that `child_process.fork` starts. Renderer processes have Chromium's own WebGL, so they don't need it.

headless-gl's calls are synchronous, so heavy rendering in the main process blocks its event loop, and with it the app's windows and IPC. A utility process, which `utilityProcess.fork` starts, keeps that work out of the main process. As in Node, headless-gl works in only one thread of each process, as [Limitations](#limitations) says.

The prebuilt binaries are built for Node.js, so in Electron, build headless-gl against Electron's headers after installing it:

```
npx @electron/rebuild -f -w gl
```

That needs the tools for building from source that [System dependencies](#system-dependencies) lists. On Linux, building against Electron 45's headers needs GCC 13 or later: GCC 12, which Debian 12 has, fails to compile V8's headers, as it would for any add-on.

On macOS, Electron prints a warning that the class `ANGLESwapCGLLayer` is implemented in both Electron and headless-gl's `libGLESv2.dylib`, since each includes ANGLE. ANGLE uses that class to draw to windows, which headless-gl doesn't do, so the warning is harmless.

The [`ci-electron` workflow](https://github.com/stackgl/headless-gl/blob/master/.github/workflows/ci-electron.yml) builds headless-gl against Electron 45 and runs its tests in Electron on Linux, macOS, and Windows.

### How are `<img>` and `<video>` elements implemented?

They aren't. Texture uploads take a typed array, an object with pixel data like `ImageData`, an object with a 2D context like a node-canvas `Canvas`, or a canvas with a headless-gl context. The RGBA pixels of the last three are converted to the upload's [color space](#can-colors-be-in-display-p3), format, and type, as browsers convert images. In WebGL2 contexts, an upload's width and height, with `UNPACK_SKIP_PIXELS` and `UNPACK_SKIP_ROWS`, select a rectangle of the image, and 3D uploads take slices of it, as in browsers. To upload an image file, decode it to RGBA pixels with an image library, such as [sharp](https://sharp.pixelplumbing.com), which can also save what you've drawn, as [Canvases](#canvases) shows:

```javascript
import sharp from 'sharp'

const { data, info } = await sharp('image.png').ensureAlpha().raw().toBuffer({ resolveWithObject: true })
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, info.width, info.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, data)
```

### Can colors be in Display P3?

Yes. As in browsers, a context's `unpackColorSpace` is the color space images are converted to when they're uploaded, and its `drawingBufferColorSpace` is the one its drawing buffer's pixels are taken to be in. Both are `'srgb'` at first, and can be set to `'display-p3'`, the wider color space that Chrome, Firefox, and Safari ship, or to `'srgb-linear'` or `'display-p3-linear'`, which hold the same colors without sRGB's transfer function, as Chrome has them:

```javascript
import createGL from 'gl'

const gl = createGL(256, 256, {}, { contextType: 'webgl2' })
gl.drawingBufferColorSpace = 'display-p3'
gl.unpackColorSpace = 'display-p3'
```

* An image's color space is its `ImageData`'s `colorSpace`, which 2D canvases give, as @napi-rs/canvas does for a Display P3 canvas, and sRGB for pixels without one. Float `ImageData`, whose `pixelFormat` is `'rgba-float16'` or `'rgba-float32'`, is converted too. A canvas with a headless-gl context gives its context's `drawingBufferColorSpace`, so uploading it into another context converts its colors, as in browsers.
* A color profile embedded in an image file is up to the library that decodes it, since headless-gl takes decoded pixels. sharp, and @napi-rs/canvas when it draws an image, apply a PNG's ICC profile, as browsers do, while node-canvas and pngjs ignore it and give the values as they're stored.
* Colors are converted as Chrome converts them, to within one level in 8 bits. Typed arrays are never converted.
* As in Chrome and Firefox, setting `UNPACK_COLORSPACE_CONVERSION_WEBGL` to `NONE` only stops images from being converted from the color profiles they're decoded with, so `ImageData` and canvases are still converted, though the WebGL spec says `NONE` stops every conversion. headless-gl takes pixels without a `colorSpace`, as image libraries decode them, to be a decoded image, so with `NONE` they're uploaded as they are.
* `FLOAT` and `HALF_FLOAT` uploads of `ImageData` keep the colors that the target color space can't show, below 0 or above 1, as Chrome's do. Canvases are converted with 8 bits per channel, as Chrome converts them, and other types clamp those colors.
* Changing `drawingBufferColorSpace` clears the drawing buffer, as browsers reallocate it. headless-gl doesn't change the values that are drawn: the code that renders, such as three.js with its `outputColorSpace`, writes colors in that color space, and code that saves the pixels should tag them with it.
* The color spaces Chrome only has behind a flag, `'rec2020'`, `'rec2100-hlg'`, `'rec2100-pq'`, and `'rec2100-linear'`, throw a `TypeError`, as they do in Chrome.

### Which typed arrays can pixel data be in?

As in browsers, `texImage2D`, `texSubImage2D`, `texImage3D`, `texSubImage3D`, and `readPixels` take pixel data in the kind of typed array that their `type` needs, and set `INVALID_OPERATION` for any other kind, or for a `DataView`:

| `type` | Typed array |
| --- | --- |
| `UNSIGNED_BYTE` | `Uint8Array`, such as a Node `Buffer`, or `Uint8ClampedArray` |
| `FLOAT` | `Float32Array` |
| `HALF_FLOAT` and `HALF_FLOAT_OES` | `Uint16Array`, with each half float's 16 bits |
| `UNSIGNED_SHORT` and `UNSIGNED_SHORT_*` | `Uint16Array` |
| `UNSIGNED_INT` and `UNSIGNED_INT_*` | `Uint32Array` |
| `BYTE`, `SHORT`, and `INT` (WebGL2) | `Int8Array`, `Int16Array`, and `Int32Array` |

Anything else, such as an `ArrayBuffer` or a plain array, throws a `TypeError`. The exception is WebGL2's forms without a `srcOffset` or `dstOffset` argument, which convert it to a byte offset into the bound pixel buffer.

### What extensions are supported?

Supported extensions by WebGL version. "Built in" means WebGL2 has the feature itself, so `getExtension` returns `null` for that extension on a WebGL2 context. A few depend on the [backend](#backends), as the notes below the table say.

| Extension | WebGL1 | WebGL2 |
| --- | --- | --- |
| [`STACKGL_destroy_context`](https://github.com/stackgl/headless-gl#stackgl_destroy_context) | Yes | Yes |
| [`STACKGL_resize_drawingbuffer`](https://github.com/stackgl/headless-gl#stackgl_resize_drawingbuffer) | Yes | Yes |
| [`EXT_clip_control`](https://www.khronos.org/registry/webgl/extensions/EXT_clip_control/) | Yes¹ | Yes¹ |
| [`EXT_color_buffer_half_float`](https://www.khronos.org/registry/webgl/extensions/EXT_color_buffer_half_float/) | Yes | Yes |
| [`EXT_depth_clamp`](https://www.khronos.org/registry/webgl/extensions/EXT_depth_clamp/) | Yes | Yes |
| [`EXT_float_blend`](https://www.khronos.org/registry/webgl/extensions/EXT_float_blend/) | Yes | Yes |
| [`EXT_polygon_offset_clamp`](https://www.khronos.org/registry/webgl/extensions/EXT_polygon_offset_clamp/) | Yes¹ | Yes¹ |
| [`EXT_texture_compression_bptc`](https://www.khronos.org/registry/webgl/extensions/EXT_texture_compression_bptc/) | Yes¹ | Yes¹ |
| [`EXT_texture_compression_rgtc`](https://www.khronos.org/registry/webgl/extensions/EXT_texture_compression_rgtc/) | Yes | Yes |
| [`EXT_texture_filter_anisotropic`](https://www.khronos.org/registry/webgl/extensions/EXT_texture_filter_anisotropic/) | Yes | Yes |
| [`EXT_texture_mirror_clamp_to_edge`](https://www.khronos.org/registry/webgl/extensions/EXT_texture_mirror_clamp_to_edge/) | Yes² | Yes² |
| [`KHR_parallel_shader_compile`](https://www.khronos.org/registry/webgl/extensions/KHR_parallel_shader_compile/) | Yes⁹ | Yes⁹ |
| [`OES_texture_float_linear`](https://www.khronos.org/registry/webgl/extensions/OES_texture_float_linear/) | Yes | Yes |
| [`WEBGL_blend_func_extended`](https://www.khronos.org/registry/webgl/extensions/WEBGL_blend_func_extended/) | Yes⁷ | Yes⁷ |
| [`WEBGL_compressed_texture_astc`](https://www.khronos.org/registry/webgl/extensions/WEBGL_compressed_texture_astc/) | Yes⁵ | Yes⁵ |
| [`WEBGL_compressed_texture_etc`](https://www.khronos.org/registry/webgl/extensions/WEBGL_compressed_texture_etc/) | Yes⁵ | Yes⁵ |
| [`WEBGL_compressed_texture_etc1`](https://www.khronos.org/registry/webgl/extensions/WEBGL_compressed_texture_etc1/) | Yes⁵ | Yes⁵ |
| [`WEBGL_compressed_texture_pvrtc`](https://www.khronos.org/registry/webgl/extensions/WEBGL_compressed_texture_pvrtc/) | Yes⁶ | Yes⁶ |
| [`WEBGL_compressed_texture_s3tc`](https://www.khronos.org/registry/webgl/extensions/WEBGL_compressed_texture_s3tc/) | Yes | Yes |
| [`WEBGL_compressed_texture_s3tc_srgb`](https://www.khronos.org/registry/webgl/extensions/WEBGL_compressed_texture_s3tc_srgb/) | Yes | Yes |
| [`WEBGL_debug_renderer_info`](https://www.khronos.org/registry/webgl/extensions/WEBGL_debug_renderer_info/) | Yes | Yes |
| [`WEBGL_debug_shaders`](https://www.khronos.org/registry/webgl/extensions/WEBGL_debug_shaders/) | Yes | Yes |
| [`WEBGL_lose_context`](https://www.khronos.org/registry/webgl/extensions/WEBGL_lose_context/) | Yes | Yes |
| [`WEBGL_multi_draw`](https://www.khronos.org/registry/webgl/extensions/WEBGL_multi_draw/) | Yes | Yes |
| [`WEBGL_polygon_mode`](https://www.khronos.org/registry/webgl/extensions/WEBGL_polygon_mode/) | Yes¹⁰ | Yes¹⁰ |
| [`EXT_color_buffer_float`](https://www.khronos.org/registry/webgl/extensions/EXT_color_buffer_float/) | No | Yes |
| [`WEBGL_provoking_vertex`](https://www.khronos.org/registry/webgl/extensions/WEBGL_provoking_vertex/) | No | Yes³ |
| [`OES_draw_buffers_indexed`](https://www.khronos.org/registry/webgl/extensions/OES_draw_buffers_indexed/) | No | Yes |
| [`WEBGL_clip_cull_distance`](https://www.khronos.org/registry/webgl/extensions/WEBGL_clip_cull_distance/) | No | Yes²,⁴ |
| [`EXT_texture_norm16`](https://www.khronos.org/registry/webgl/extensions/EXT_texture_norm16/) | No | Yes⁷,⁸ |
| [`WEBGL_stencil_texturing`](https://www.khronos.org/registry/webgl/extensions/WEBGL_stencil_texturing/) | No | Yes¹ |
| [`WEBGL_render_shared_exponent`](https://www.khronos.org/registry/webgl/extensions/WEBGL_render_shared_exponent/) | No | Yes¹¹ |
| [`EXT_render_snorm`](https://www.khronos.org/registry/webgl/extensions/EXT_render_snorm/) | No | Yes²,⁷,⁸ |
| [`EXT_conservative_depth`](https://www.khronos.org/registry/webgl/extensions/EXT_conservative_depth/) | No | Yes¹,² |
| [`NV_shader_noperspective_interpolation`](https://www.khronos.org/registry/webgl/extensions/NV_shader_noperspective_interpolation/) | No | Yes |
| [`OES_sample_variables`](https://www.khronos.org/registry/webgl/extensions/OES_sample_variables/) | No | Yes¹ |
| [`OES_shader_multisample_interpolation`](https://www.khronos.org/registry/webgl/extensions/OES_shader_multisample_interpolation/) | No | Yes¹ |
| [`EXT_disjoint_timer_query_webgl2`](https://www.khronos.org/registry/webgl/extensions/EXT_disjoint_timer_query_webgl2/) | No | Yes¹² |
| [`WEBGL_color_buffer_float`](https://www.khronos.org/registry/webgl/extensions/WEBGL_color_buffer_float/) | Yes | Use `EXT_color_buffer_float` |
| [`EXT_disjoint_timer_query`](https://www.khronos.org/registry/webgl/extensions/EXT_disjoint_timer_query/) | Yes¹² | Use `EXT_disjoint_timer_query_webgl2` |
| [`ANGLE_instanced_arrays`](https://www.khronos.org/registry/webgl/extensions/ANGLE_instanced_arrays/) | Yes | Built in |
| [`EXT_blend_minmax`](https://www.khronos.org/registry/webgl/extensions/EXT_blend_minmax/) | Yes | Built in |
| [`EXT_frag_depth`](https://www.khronos.org/registry/webgl/extensions/EXT_frag_depth/) | Yes | Built in |
| [`EXT_sRGB`](https://www.khronos.org/registry/webgl/extensions/EXT_sRGB/) | Yes | Built in |
| [`EXT_shader_texture_lod`](https://www.khronos.org/registry/webgl/extensions/EXT_shader_texture_lod/) | Yes | Built in |
| [`OES_element_index_uint`](https://www.khronos.org/registry/webgl/extensions/OES_element_index_uint/) | Yes | Built in |
| [`OES_fbo_render_mipmap`](https://www.khronos.org/registry/webgl/extensions/OES_fbo_render_mipmap/) | Yes | Built in |
| [`OES_standard_derivatives`](https://www.khronos.org/registry/webgl/extensions/OES_standard_derivatives/) | Yes | Built in |
| [`OES_texture_float`](https://www.khronos.org/registry/webgl/extensions/OES_texture_float/) | Yes | Built in |
| [`OES_texture_half_float`](https://www.khronos.org/registry/webgl/extensions/OES_texture_half_float/) | Yes | Built in |
| [`OES_texture_half_float_linear`](https://www.khronos.org/registry/webgl/extensions/OES_texture_half_float_linear/) | Yes | Built in |
| [`OES_vertex_array_object`](https://www.khronos.org/registry/webgl/extensions/OES_vertex_array_object/) | Yes | Built in |
| [`WEBGL_depth_texture`](https://www.khronos.org/registry/webgl/extensions/WEBGL_depth_texture/) | Yes | Built in |
| [`WEBGL_draw_buffers`](https://www.khronos.org/registry/webgl/extensions/WEBGL_draw_buffers/) | Yes | Built in |

¹ Not with the `'opengl'` backend on macOS, since Apple's OpenGL doesn't have it. Metal, the default on macOS, does.

² Not with `'opengles'` on Mesa 22.3, as on Debian 12.

³ Not with SwiftShader or `'opengles'`.

⁴ With Mesa's llvmpipe, through `'opengl'` or `'opengles'`, disabling a clip distance doesn't stop a shader that writes it from clipping. That's a bug in Mesa, which happens without headless-gl too.

⁵ Only where the GPU, or SwiftShader, decodes the format itself, as in browsers: with Metal on Apple silicon, SwiftShader, and `'opengles'` on Mesa's llvmpipe, but not with `'opengl'`. ASTC's `getSupportedProfiles()` includes `'hdr'` only with Metal.

⁶ Only with Metal on Apple silicon, whose GPU decodes PVRTC.

⁷ Not with SwiftShader.

⁸ With `'opengles'` on Mesa, `readPixels` from an `RG16_EXT` texture or renderbuffer loses the context with `UNSIGNED_SHORT`, a bug in ANGLE's OpenGL ES backend, so read it with `RGBA` and `UNSIGNED_BYTE`, at 8 bits a channel, or sample it instead. Reading an `RG16_SNORM_EXT` one with `RG` and `SHORT`, the format and type that `IMPLEMENTATION_COLOR_READ_FORMAT` and `IMPLEMENTATION_COLOR_READ_TYPE` give for it, loses the context too, but `RGBA` and `SHORT` work. Rendering to them, and sampling them, work.

⁹ Only with Metal and Direct3D 11, where ANGLE compiles shaders and links programs on its own threads, so that `compileShader` and `linkProgram` return before they finish. With Mesa, through `'opengl'` or `'opengles'`, ANGLE still compiles before `compileShader` returns.

¹⁰ Not with `'opengles'` on Mesa, which doesn't have the `NV_polygon_mode` extension ANGLE needs for it.

¹¹ Only with Metal. Clearing or drawing to an `RGB9_E5` color buffer sets `INVALID_OPERATION` when its color mask differs between red, green, and blue, but not when only alpha differs, as the extension's latest revision says it should. The ANGLE headless-gl uses predates that revision. Chrome, with a newer ANGLE, checks alpha too.

¹² With Metal and macOS's OpenGL, which have no GPU timestamps, `queryCounterEXT` gives no result, and `getQuery(TIMESTAMP_EXT, QUERY_COUNTER_BITS_EXT)` is 0, as in Chrome. Elapsed-time queries work with every backend.

Float textures are built into WebGL2, but rendering to them still needs `EXT_color_buffer_float`, or `EXT_color_buffer_half_float` for 16-bit float textures.

### How should I set up a development environment for headless-gl?

After you have your [system dependencies installed](#system-dependencies), do the following:

1. Clone this repo: `git clone https://github.com/stackgl/headless-gl.git`
1. Switch to its directory: `cd headless-gl`
1. Give npm a token for GitHub Packages, where the `@stackgl/gl-conformance` dev dependency is hosted. GitHub Packages needs one to install any package, even a public one. Create a personal access token (classic) with the `read:packages` scope, and add it to the `.npmrc` file in your home directory:

   ```
   //npm.pkg.github.com/:_authToken=<your token>
   ```
1. Install the npm dependencies without running headless-gl's own install script, which would download a released prebuilt binary instead of building yours: `npm ci --ignore-scripts`
1. Build the addon from your checkout: `npm run rebuild`

Once this is done, you should be good to go! A few more things:

* To run the test cases, use the command `npm test`, or execute specific tests by just running them using `node`.
* To run Khronos's WebGL 2 conformance tests, use `npm run test:webgl2`. To run only some, add the starts of their names, as in `npm run test:webgl2 -- conformance2_attribs`. They aren't part of `npm test`, since gl doesn't pass them all yet. Instead, a run fails only when a test stops passing that `test/webgl2-conformance/expectations/<platform>-<backend>.json` doesn't list for the backend it uses, which is the one `HEADLESS_GL_BACKEND` names, or the first that `'auto'` tries. After fixing a test, run `npm run test:webgl2 -- --update` to take it off the list. The list also gives the reason for each test that fails because headless-gl differs from browsers on purpose, as with query results, which it makes available sooner than browsers do, and a run counts those apart from the failures. Tests that need a browser feature Node doesn't have, such as image elements or video, only run with `--browser`. `test/webgl2-conformance/run.js` describes the other options.
* CI runs the tests on Linux, macOS, and Windows for every push. To leave out a push's jobs for an OS, put `[skip-ci-linux]`, `[skip-ci-macos]`, or `[skip-ci-windows]` in the message of its last commit, as GitHub's own `[skip ci]` leaves out every workflow. That helps when GitHub's macOS runners are hard to get, or when a change only needs checking on one OS, since the jobs that are left wait less for a runner. `[skip-ci-linux]` leaves out the Alpine jobs too. Unlike `[skip ci]`, these only apply to pushes, not to pull requests.
* On a Unix-like platform, you can do incremental rebuilds by going into the `build/` directory and running `make`. This is **way faster** than running `npm run rebuild` each time you make a change.
* `webgl.d.ts` holds WebGL declarations copied from TypeScript's DOM types. After updating the `typescript` dev dependency, run `node scripts/webgl-types.js` to copy them again.
* `deps/` holds the ANGLE libraries built from the ANGLE and Electron revisions that `scripts/angle-build/build.py` and `scripts/angle-musl/container.sh` pin. For Windows and macOS, it also has Electron's SwiftShader files, in `deps/<platform>/swiftshader`, which builds and releases leave out: CI copies them into `build/Release` to test SwiftShader there, as you can too. To update ANGLE, change the pins in both, and push: the ANGLE build workflow builds every target but macOS, whose libraries you build on a Mac with `scripts/angle-build/build.py`. Put them all in `deps/`, run `node scripts/angle-assets.js <release tag> <folder>` with a new release tag, and commit the updated `src/angle.json` with the libraries. Until then, the tests and the release workflow stop at their first job, since `deps/` doesn't have the pinned ANGLE. When the change reaches master, the ANGLE release workflow creates that release for source builds to download from.

### Debugging with RenderDoc

On Windows, you can debug with RenderDoc by setting the `RENDERDOC_ENABLED` define in the `src/native/webgl.cc` file. The code that uses it looks for RenderDoc's DLL, so it only works on Windows.

You'll need to also install RenderDoc and attach it to the gl process when you launch your program. The easiest way to attach to the running process is to uncomment the MessageBoxA call in the `src/native/webgl.cc` file.

## License

See LICENSES
