/* globals  __stack */

// Logs a line with its level, file, and line number to the console, when its level is at least the Log's.
const LEVELS = ['DEBUG', 'INFO', 'WARN', 'ERROR']

function Log (filename, level) {
  this.filename = filename
  this.level = LEVELS.indexOf(String(level || 'INFO').toUpperCase())
}

function write (log, level, line, text) {
  if (LEVELS.indexOf(level) >= log.level) {
    console.log(`[${level}] (${log.filename}:${line}) ${text}`)
  }
}

Log.prototype = {
  error: function (line, text) {
    write(this, 'ERROR', line, text)
  },
  info: function (line, text) {
    write(this, 'INFO', line, text)
  },
  warn: function (line, text) {
    write(this, 'WARN', line, text)
  },
  debug: function (line, text) {
    write(this, 'DEBUG', line, text)
  }
}

Object.defineProperty(global, '__stack', {
  get: function () {
    const orig = Error.prepareStackTrace
    Error.prepareStackTrace = function (_, stack) {
      return stack
    }
    const err = new Error()
    Error.captureStackTrace(err, arguments.callee) // eslint-disable-line 
    const stack = err.stack
    Error.prepareStackTrace = orig
    return stack
  }
})

Object.defineProperty(global, '__line', {
  get: function () {
    return __stack[1].getLineNumber()
  }
})

module.exports.Log = Log
