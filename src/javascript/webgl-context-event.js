// The event a canvas fires when getContext can't create a context, and when its context is lost or restored, as browsers' WebGLContextEvent.
class WebGLContextEvent extends Event {
  constructor (type, eventInit) {
    super(type, eventInit)
    this._statusMessage = eventInit && eventInit.statusMessage !== undefined ? `${eventInit.statusMessage}` : ''
  }

  get statusMessage () {
    return this._statusMessage
  }
}

// As in browsers, so Object.prototype.toString reports [object WebGLContextEvent] rather than Event's tag.
Object.defineProperty(WebGLContextEvent.prototype, Symbol.toStringTag, { value: 'WebGLContextEvent', configurable: true })

module.exports = { WebGLContextEvent }
