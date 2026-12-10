const BLOCKLIST = [
  // These expect the canvas to be cleared after compositing, which only a browser does.
  'canvas_buffer-offscreen-test',
  'canvas_buffer-preserve-test'
]

require('./util/conformance')(function (str) {
  return str.indexOf('canvas') === 0 && BLOCKLIST.indexOf(str) < 0
})
