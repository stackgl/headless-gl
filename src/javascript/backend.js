const fs = require('fs')
const path = require('path')
const { NativeWebGL, debug } = require('./native-gl')

// The values of the backend option and of HEADLESS_GL_BACKEND. 'auto' tries the OS's own backends, then SwiftShader where this build includes it.
// browser-index.js has a copy of this list, since this file uses Node's modules.
const BACKENDS = ['auto', 'opengl', 'metal', 'd3d11', 'swiftshader', 'opengles']

// The backends each OS has without SwiftShader, in the order 'auto' tries them.
const SYSTEM_BACKENDS = {
  darwin: ['metal', 'opengl'],
  linux: ['opengl'],
  win32: ['d3d11']
}

// The backends each OS has that are in beta, which 'auto' never tries, so they only work when they're asked for.
const BETA_BACKENDS = {
  linux: ['opengles']
}

// The files ANGLE's swiftshader backend loads from its own folder, which is the addon's: the SwiftShader driver, the json that names it, and on Linux and Windows the Vulkan loader. Linux builds include them, and copying them next to the addon adds SwiftShader to a build for macOS or Windows.
const SWIFTSHADER_FILES = {
  darwin: ['libvk_swiftshader.dylib', 'vk_swiftshader_icd.json'],
  linux: ['libvk_swiftshader.so', 'vk_swiftshader_icd.json', 'libvulkan.so.1'],
  win32: ['vk_swiftshader.dll', 'vk_swiftshader_icd.json', 'vulkan-1.dll']
}

function checkBackend (value, source) {
  if (!BACKENDS.includes(value)) {
    throw new TypeError(`${source} must be one of ${BACKENDS.join(', ')}, got ${value}.`)
  }
  return value
}

// The backend a canvas asks for, which it keeps: the backend option when it's given, 'auto' included, and otherwise HEADLESS_GL_BACKEND, read now, or 'auto' when that's unset or empty.
// Throws a TypeError for a value that isn't a backend, whichever of the two it came from.
function requestedBackend (options) {
  const backend = options && typeof options === 'object' ? options.backend : undefined
  if (backend !== undefined) {
    return checkBackend(String(backend), 'The backend option')
  }
  const fromEnvironment = process.env.HEADLESS_GL_BACKEND
  return fromEnvironment ? checkBackend(fromEnvironment, 'HEADLESS_GL_BACKEND') : 'auto'
}

// The folder of the addon that's loaded, which ANGLE's libraries sit next to, from the path bindings loaded it from. It's null when that's unknown, as when a bundler loads the addon itself, and SwiftShader then counts as missing.
function getAddonFolder () {
  return typeof NativeWebGL.path === 'string' ? path.dirname(NativeWebGL.path) : null
}

// The SwiftShader files missing from the addon's folder, all of them on an OS without SwiftShader or when the folder is unknown.
function missingSwiftShaderFiles () {
  const files = SWIFTSHADER_FILES[process.platform] || []
  const folder = getAddonFolder()
  return folder ? files.filter(file => !fs.existsSync(path.join(folder, file))) : files
}

// Lists the backends that can work in this build on this OS, 'auto' first, for error messages.
function supportedBackendsMessage () {
  const backends = ['auto', ...(SYSTEM_BACKENDS[process.platform] || [])]
  if (SWIFTSHADER_FILES[process.platform] && missingSwiftShaderFiles().length === 0) {
    backends.push('swiftshader')
  }
  backends.push(...(BETA_BACKENDS[process.platform] || []))
  return `This build supports ${backends.join(', ')}.`
}

function hasXDisplay () {
  return !!process.env.DISPLAY
}

// The backends to try, in order, for a canvas's backend, which is one of BACKENDS.
// Throws an Error saying why when none of them can work here, which the caller reports as a creation failure.
function backendsToTry (backend) {
  const system = SYSTEM_BACKENDS[process.platform] || []
  const swiftShaderMissing = SWIFTSHADER_FILES[process.platform] ? missingSwiftShaderFiles() : null

  if (backend === 'auto') {
    // On Linux, ANGLE's OpenGL backend needs an X server. Without one it only logs errors, so it's left out.
    const backends = system.filter(name => !(name === 'opengl' && process.platform === 'linux' && !hasXDisplay()))
    if (backends.length < system.length) {
      debug('auto skips opengl, since DISPLAY isn\'t set')
    }
    if (swiftShaderMissing && swiftShaderMissing.length === 0) {
      backends.push('swiftshader')
    } else if (swiftShaderMissing) {
      debug('auto skips swiftshader, since %s has no %s', getAddonFolder() || 'the addon\'s folder', swiftShaderMissing.join(', '))
    }
    if (backends.length === 0) {
      const reasons = []
      if (system.includes('opengl') && process.platform === 'linux') {
        reasons.push('the opengl backend needs an X server, and DISPLAY isn\'t set')
      }
      if (swiftShaderMissing && swiftShaderMissing.length > 0) {
        reasons.push(`the swiftshader backend needs ${swiftShaderMissing.join(', ')} in ${getAddonFolder() || 'the addon\'s folder'}`)
      }
      throw new Error(`No backend can work here: ${reasons.join(', and ') || `there are none on ${process.platform}`}.`)
    }
    debug('auto tries %s', backends.join(', then '))
    return backends
  }

  if (backend === 'swiftshader') {
    if (!swiftShaderMissing) {
      throw new Error(`The swiftshader backend isn't available on ${process.platform}. ${supportedBackendsMessage()}`)
    }
    if (swiftShaderMissing.length > 0) {
      throw new Error(`The swiftshader backend isn't included in this build: ${getAddonFolder() || 'the addon\'s folder'} has no ${swiftShaderMissing.join(', ')}. ${supportedBackendsMessage()}`)
    }
    return [backend]
  }

  if ((BETA_BACKENDS[process.platform] || []).includes(backend)) {
    return [backend]
  }

  if (!system.includes(backend)) {
    throw new Error(`The ${backend} backend isn't available on ${process.platform}. ${supportedBackendsMessage()}`)
  }
  if (backend === 'opengl' && process.platform === 'linux' && !hasXDisplay()) {
    throw new Error('The opengl backend needs an X server, and DISPLAY isn\'t set.')
  }
  return [backend]
}

// Calls create, which creates a context on backend, with what the Vulkan loader needs to find SwiftShader on Windows.
// There, ANGLE sets VK_ICD_FILENAMES to the folder and the relative path .\vk_swiftshader_icd.json. The loader opens that as an extended-length path, in which Windows doesn't resolve '.', so it can't open the manifest. VK_DRIVER_FILES takes precedence over VK_ICD_FILENAMES, so it's set to the manifest's full path while the context is created, unless it's set already, and then removed. The loader only reads it when ANGLE first sets up the backend's display.
function withSwiftShaderDriverFiles (backend, create) {
  const folder = getAddonFolder()
  if (backend !== 'swiftshader' || process.platform !== 'win32' || !folder || process.env.VK_DRIVER_FILES !== undefined) {
    return create()
  }
  process.env.VK_DRIVER_FILES = path.join(folder, 'vk_swiftshader_icd.json')
  try {
    return create()
  } finally {
    delete process.env.VK_DRIVER_FILES
  }
}

module.exports = { BACKENDS, requestedBackend, backendsToTry, withSwiftShaderDriverFiles }
