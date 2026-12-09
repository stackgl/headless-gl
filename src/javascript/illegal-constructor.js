// WebGL's objects come only from their context's methods, such as createBuffer, and browsers throw a TypeError when a script constructs one itself.
// headless-gl's own context, which scripts only see wrapped, is the one argument that passes this check.
function checkConstructedByContext (ctx) {
  if (!ctx || typeof ctx._isWebGL2 !== 'function') {
    throw new TypeError('Illegal constructor')
  }
}

module.exports = { checkConstructedByContext }
