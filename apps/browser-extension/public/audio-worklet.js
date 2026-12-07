// Keep both inputs on the same clock. The node's output is silent.
class RecallCapture extends AudioWorkletProcessor {
  constructor() {
    super()
    this.tab = new Float32Array(2048)
    this.mic = new Float32Array(2048)
    this.used = 0
    this.stopped = false
    this.port.onmessage = ({ data }) => {
      if (this.stopped) return
      if (data === 'mark') {
        if (this.used) this.send()
        this.port.postMessage('marked')
      } else if (data === 'stop') {
        this.stopped = true
        if (this.used) this.send()
        this.port.postMessage('stopped')
      }
    }
  }

  send() {
    this.port.postMessage([this.tab.subarray(0, this.used), this.mic.subarray(0, this.used)],
      [this.tab.buffer, this.mic.buffer])
    this.tab = new Float32Array(2048)
    this.mic = new Float32Array(2048)
    this.used = 0
  }

  process(inputs, outputs) {
    if (this.stopped) return false
    const tab = inputs[0]?.[0]
    const mic = inputs[1]?.[0]
    for (let i = 0; i < outputs[0][0].length; i++) {
      this.tab[this.used] = tab?.[i] ?? 0
      this.mic[this.used++] = mic?.[i] ?? 0
      if (this.used === this.tab.length) this.send()
    }
    return true
  }
}
registerProcessor('recall-capture', RecallCapture)
