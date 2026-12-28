import type { SpeechBlock } from './speech-buffer'

export type QueuedBlock = SpeechBlock & { speaker: string }

// 16 kHz, signed 16-bit PCM. Two continuous inputs fit for just over two hours
// even if the local engine makes no progress. Leave room for both final blocks
// and worklet frames already in transit when asking the capture to stop.
export const audioLimit = 448 * 1024 * 1024
const flushReserve = 2 * 1024 * 1024

export class TranscriptionQueue {
  private items: QueuedBlock[] = []
  private processing = false
  private closed = false
  private bytes = 0
  private process: (block: QueuedBlock) => Promise<void>
  private changed: () => void
  private retryDelay: number
  private error?: Error

  get failure() { return this.error }

  constructor(process: (block: QueuedBlock) => Promise<void>, changed: () => void, retryDelay = 1500) {
    this.process = process
    this.changed = changed
    this.retryDelay = retryDelay
  }

  get pending() { return this.items.length }
  get milliseconds() { return this.bytes / 32 }
  get nearLimit() { return this.bytes >= audioLimit - flushReserve }

  enqueue(block: QueuedBlock) {
    if (this.closed || block.pcm.byteLength + this.bytes > audioLimit) return false
    this.items.push(block)
    this.bytes += block.pcm.byteLength
    this.changed()
    void this.drain()
    return true
  }

  retry() {
    if (!this.failure || this.closed) return
    this.error = undefined
    this.changed()
    void this.drain()
  }

  close() {
    this.closed = true
    this.error = undefined
    for (const block of this.items) block.pcm.fill(0)
    this.items.length = this.bytes = 0
  }

  private async drain() {
    if (this.processing || this.failure || this.closed) return
    this.processing = true
    try {
      let retried = false
      while (this.items.length) {
        // Keep the head, including its original timestamps, until acknowledged.
        // Only recognition can retry here. Saving a review is a separate action.
        const block = this.items[0]
        try {
          await this.process(block)
        } catch (reason) {
          if (this.closed) return
          if (!retried) {
            retried = true
            await new Promise(resolve => setTimeout(resolve, this.retryDelay))
            continue
          }
          this.error = reason instanceof Error ? reason : new Error('Falha ao transcrever.')
          this.changed()
          return
        }
        if (this.closed) return
        retried = false
        this.items.shift()
        this.bytes -= block.pcm.byteLength
        block.pcm.fill(0)
        this.changed()
      }
    } finally {
      this.processing = false
    }
  }
}
