'use strict'

// Checks done() in a later task, every 10 ms, as code that waits for a query or a fence the way browsers require does, and resolves with the number of checks it took once it gives true, or 0 if it hasn't after a second.
module.exports = async function poll (done) {
  for (let checks = 1; checks <= 100; checks++) {
    await new Promise(resolve => setTimeout(resolve, 10))
    if (done()) {
      return checks
    }
  }
  return 0
}
