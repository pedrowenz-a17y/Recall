// The AudioContext supplies one 16 kHz mono stream per input.
const rate = 16000
const windowSize = 320 // 20 ms
const minLevel = 0.0008
const maxFrames = 12 * rate
export type SpeechBlock = { pcm: Int16Array<ArrayBuffer>; start_ms: number; end_ms: number }

export class SpeechBuffer {
  private samples = new Float32Array(maxFrames)
  private levels: number[] = []
  private used = 0
  private energy = 0
  private quietWindows = 0

  private offset: number
  private emit: (block: SpeechBlock) => void
  private recentLevel = 0

  constructor(offset: number, emit: (block: SpeechBlock) => void) {
    this.offset = offset
    this.emit = emit
  }

  private pauseLevel() {
    return Math.max(0.0004, Math.min(0.012, this.recentLevel * 0.12))
  }

  push(frame: Float32Array) {
    for (const sample of frame) {
      this.samples[this.used++] = sample
      this.energy += sample * sample
      if (this.used % windowSize !== 0) continue
      const rms = Math.sqrt(this.energy / windowSize)
      this.energy = 0
      this.levels.push(rms)
      this.recentLevel = Math.max(rms, this.recentLevel * 0.99)
      this.quietWindows = rms < this.pauseLevel() ? this.quietWindows + 1 : 0
      if (this.used >= 8 * rate && this.quietWindows >= 16) this.flush()
      else if (this.used === maxFrames) this.take(this.cutNearPause())
    }
  }

  private cutNearPause() {
    // Prefer a dip between syllables to chopping a loud vowel at 12 seconds.
    const recent = this.levels.slice(-100)
    const mean = recent.reduce((sum, level) => sum + level, 0) / recent.length
    const lowest = Math.min(...recent)
    if (lowest >= mean * 0.35) return this.used
    return this.used - (recent.length - 1 - recent.lastIndexOf(lowest)) * windowSize
  }

  flush() {
    if (!this.used) return
    const remainder = this.used % windowSize
    if (remainder) this.levels.push(Math.sqrt(this.energy / remainder))
    this.take(this.used)
  }

  private take(count: number) {
    const windows = Math.ceil(count / windowSize)
    const levels = this.levels.splice(0, windows)
    const first = levels.findIndex(level => level >= minLevel)
    if (first >= 0) {
      let last = levels.length - 1
      while (last > first && levels[last] < minLevel) last--
      // Keep soft consonants on both sides of the active interval.
      const start = Math.max(0, (first - 12) * windowSize)
      const end = Math.min(count, (last + 16) * windowSize)
      const signal = this.samples.subarray(start, end)
      let peak = 0
      for (const sample of signal) peak = Math.max(peak, Math.abs(sample))
      const gain = Math.min(6, 0.9 / peak)
      const pcm = Int16Array.from(signal, x => Math.round(x * gain * 32767))
      this.emit({ pcm, start_ms: Math.floor((this.offset + start) / 16), end_ms: Math.ceil((this.offset + end) / 16) })
    }
    this.offset += count
    this.samples.copyWithin(0, count, this.used)
    this.used -= count
    this.energy = 0
    this.quietWindows = 0
    for (let i = this.levels.length - 1; i >= 0 && this.levels[i] < this.pauseLevel(); i--) this.quietWindows++
  }
}
