'use strict'

const tape = require('tape')
const createContext = require('../index')

tape('create context', function (t) {
  const width = 10
  const height = 10
  createContext(width, height)
  t.end()
})

tape('create context with an invalid size', function (t) {
  t.throws(() => createContext(0, 10), RangeError)
  t.throws(() => createContext(10, -1), RangeError)
  t.throws(() => createContext(NaN, 10), RangeError)
  t.throws(() => createContext(0.5, 10), RangeError, 'a size that truncates to 0')
  t.end()
})

tape('create context with sizes that need converting', function (t) {
  const fractional = createContext(1.9, 2.9)
  t.deepEqual([fractional.canvas.width, fractional.canvas.height], [1, 2], 'fractions are truncated')
  fractional.getExtension('STACKGL_destroy_context').destroy()

  // A 32-bit conversion would make 2 ** 31 negative, and 2 ** 32 + 5 into 5.
  for (const width of [2 ** 31, 2 ** 32 + 5, Infinity]) {
    const gl = createContext(width, 2)
    t.equal(gl.canvas.width, Math.min(width, Number.MAX_SAFE_INTEGER), `a width of ${width} is kept on the canvas`)
    t.ok(gl.drawingBufferWidth > 5 && gl.drawingBufferWidth <= gl.getParameter(gl.MAX_TEXTURE_SIZE), `and the drawing buffer is as wide as the GPU allows: ${gl.drawingBufferWidth}`)
    gl.getExtension('STACKGL_destroy_context').destroy()
  }
  t.end()
})

tape('create context with only the methods of its WebGL version', function (t) {
  const gl = createContext(1, 1)
  t.ok(gl instanceof createContext.WebGLRenderingContext, 'is a WebGLRenderingContext')
  t.notOk(gl instanceof createContext.WebGL2RenderingContext, 'is not a WebGL2RenderingContext')
  t.equal(Object.prototype.toString.call(gl), '[object WebGLRenderingContext]', 'has the WebGLRenderingContext string tag')
  t.equal(typeof gl.drawArrays, 'function', 'has WebGL1 methods')
  t.equal(gl.createVertexArray, undefined, 'has no WebGL2 methods')
  t.equal(gl.TEXTURE_3D, undefined, 'has no WebGL2 constants')
  t.equal(gl.destroy, undefined, 'has no destroy method')
  t.deepEqual(Object.getOwnPropertyNames(gl).filter(name => name.startsWith('_')), [], 'has no internals')
  gl.getExtension('STACKGL_destroy_context').destroy()

  const gl2 = createContext(1, 1, {}, { contextType: 'webgl2' })
  t.ok(gl2 instanceof createContext.WebGL2RenderingContext, 'is a WebGL2RenderingContext')
  t.equal(Object.prototype.toString.call(gl2), '[object WebGL2RenderingContext]', 'has the WebGL2RenderingContext string tag')
  t.equal(typeof gl2.drawArrays, 'function', 'WebGL2 has WebGL1 methods')
  t.equal(typeof gl2.createVertexArray, 'function', 'WebGL2 has WebGL2 methods')
  t.equal(typeof gl2.TEXTURE_3D, 'number', 'WebGL2 has WebGL2 constants')
  const constants = Object.getOwnPropertyNames(gl2).filter(name => /^[A-Z]/.test(name))
  t.deepEqual(constants.filter(name => createContext.WebGL2RenderingContext[name] !== gl2[name]), [], 'WebGL2RenderingContext has every constant as a static property')
  t.equal(createContext.WebGLRenderingContext.TEXTURE_3D, undefined, 'WebGLRenderingContext has no WebGL2 constants as static properties')
  gl2.getExtension('STACKGL_destroy_context').destroy()
  t.end()
})

tape('create context: contextType is an option, not a context attribute', function (t) {
  const gl = createContext(1, 1, {}, { contextType: 'webgl' })
  t.ok(gl instanceof createContext.WebGLRenderingContext, '\'webgl\' creates a WebGL1 context')
  t.notOk(gl instanceof createContext.WebGL2RenderingContext, 'not a WebGL2 one')
  gl.getExtension('STACKGL_destroy_context').destroy()

  const gl2 = createContext(1, 1, {}, { contextType: 'webgl2' })
  t.ok(gl2 instanceof createContext.WebGL2RenderingContext, '\'webgl2\' creates a WebGL2 context')
  t.notOk('contextType' in gl2.getContextAttributes(), 'which getContextAttributes doesn\'t report')
  gl2.getExtension('STACKGL_destroy_context').destroy()

  const inAttributes = createContext(1, 1, { contextType: 'webgl2' })
  t.notOk(inAttributes instanceof createContext.WebGL2RenderingContext, 'the context attributes don\'t')
  inAttributes.getExtension('STACKGL_destroy_context').destroy()

  const previousOption = createContext(1, 1, { createWebGL2Context: true }, { createWebGL2Context: true })
  t.notOk(previousOption instanceof createContext.WebGL2RenderingContext, 'and createWebGL2Context, in either argument, is ignored')
  previousOption.getExtension('STACKGL_destroy_context').destroy()
  t.end()
})

tape('create context with an invalid contextType', function (t) {
  t.throws(() => createContext(1, 1, {}, { contextType: 'experimental-webgl' }), TypeError, 'the legacy \'experimental-webgl\' throws a TypeError')
  t.throws(() => createContext(1, 1, {}, { contextType: 'WebGL2' }), TypeError, 'as does another capitalization')
  t.throws(() => createContext(1, 1, {}, { contextType: '2d' }), TypeError, 'or another context id')
  t.throws(() => createContext(1, 1, {}, { contextType: null }), TypeError, 'or null')
  t.end()
})

tape('context classes can\'t be constructed directly', function (t) {
  t.throws(() => new createContext.WebGLRenderingContext(), TypeError)
  t.throws(() => new createContext.WebGL2RenderingContext(), TypeError)
  t.end()
})

tape('create context: changing what getContextAttributes returns changes nothing', function (t) {
  const gl = createContext(1, 1)
  gl.getContextAttributes().depth = false
  t.equal(gl.getContextAttributes().depth, true, 'getContextAttributes returns a new object each time')
  gl.getExtension('STACKGL_resize_drawingbuffer').resize(2, 2)
  t.equal(gl.getParameter(gl.DEPTH_BITS), 24, 'and a resized drawing buffer keeps its depth')
  gl.getExtension('STACKGL_destroy_context').destroy()
  t.end()
})

tape('create context: getContextAttributes reports the standard attributes', function (t) {
  const gl = createContext(1, 1)
  // antialias is true, as in browsers, where the context can multisample, as every backend tested can.
  const defaults = {
    alpha: true,
    depth: true,
    stencil: false,
    antialias: gl.getParameter(gl.SAMPLES) > 0,
    premultipliedAlpha: true,
    preserveDrawingBuffer: false,
    powerPreference: 'default',
    failIfMajorPerformanceCaveat: false,
    desynchronized: false,
    xrCompatible: false
  }
  t.deepEqual(gl.getContextAttributes(), defaults, 'with their defaults')
  gl.getExtension('STACKGL_destroy_context').destroy()

  const allUndefined = createContext(1, 1, Object.fromEntries(Object.keys(defaults).map(name => [name, undefined])))
  t.deepEqual(allUndefined.getContextAttributes(), defaults, 'and gives an attribute that\'s undefined its default, as browsers do')
  t.equal(allUndefined.getParameter(allUndefined.DEPTH_BITS), 24, 'so that depth: undefined gives a depth buffer')
  allUndefined.getExtension('STACKGL_destroy_context').destroy()

  for (const value of ['low-power', 'high-performance']) {
    const other = createContext(1, 1, { powerPreference: value, desynchronized: true, xrCompatible: true })
    const attributes = other.getContextAttributes()
    t.deepEqual([attributes.powerPreference, attributes.desynchronized, attributes.xrCompatible], [value, true, true], `as they were asked for, such as powerPreference ${value}`)
    other.getExtension('STACKGL_destroy_context').destroy()
  }
  t.throws(() => createContext(1, 1, { powerPreference: 'fast' }), TypeError, 'createContext throws a TypeError for a powerPreference that isn\'t one of its values')

  const aliased = createContext(1, 1, { antialias: false })
  t.equal(aliased.getContextAttributes().antialias, false, 'antialias is false as asked for')
  aliased.getExtension('STACKGL_destroy_context').destroy()

  for (const premultipliedAlpha of [true, false]) {
    const opaque = createContext(1, 1, { alpha: false, premultipliedAlpha })
    t.equal(opaque.getContextAttributes().premultipliedAlpha, premultipliedAlpha, `premultipliedAlpha is ${premultipliedAlpha} as asked for, even without alpha, as Chrome reports it`)
    opaque.getExtension('STACKGL_destroy_context').destroy()
  }
  t.end()
})
