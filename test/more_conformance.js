const BLOCKLIST = []

// The quickCheckAPI tests call functions with random arguments and skip repeats, so their assertion count changes from run to run
require('./util/conformance')(function (str) {
  return str.indexOf('more_conformance') === 0 && BLOCKLIST.indexOf(str) < 0
})
