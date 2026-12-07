// The node receives the mono mix. Its output remains silent to prevent feedback.
class RecallCapture extends AudioWorkletProcessor {
  constructor() {
    super()
    this.buffer = new Float32Array(2048)
    this.used = 0
    this.stopped = false
    this.port.onmessage = ({ data }) => {
      if (data === 'mark' && !this.stopped) {
        if (this.used) this.send()
        this.port.postMessage('marked')
        return
      }
      if (data !== 'stop') return
      this.stopped = true
      if (this.used) this.send()
      this.port.postMessage('stopped')
    }
  }

  send() {
    const frame = this.buffer.subarray(0, this.used)
    this.port.postMessage(frame, [frame.buffer])
    this.buffer = new Float32Array(2048)
    this.used = 0
  }

  process(inputs) {
    if (this.stopped) return false
    const channel = inputs[0][0]
    if (channel) {
      for (const sample of channel) {
        this.buffer[this.used++] = sample
        if (this.used === this.buffer.length) this.send()
      }
    }
    return true
  }
}
registerProcessor('recall-capture', RecallCapture)
