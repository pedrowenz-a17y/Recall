import test from 'node:test'
import assert from 'node:assert/strict'
import { audioLimit, TranscriptionQueue } from '../apps/browser-extension/src/transcription-queue.ts'

function block(i: number) {
  return { pcm: new Int16Array(16000).fill(i + 1), speaker: 'Microfone', start_ms: i * 1000, end_ms: i * 1000 + 1000 }
}

test('uma falha transitória repete somente o trecho pendente e limpa as amostras após a resposta', async () => {
  const seen: number[] = []
  let finish!: () => void
  const completed = new Promise<void>(resolve => { finish = resolve })
  const items = Array.from({ length: 16 }, (_, i) => block(i))
  const queue = new TranscriptionQueue(async entry => {
    seen.push(entry.pcm[0])
    if (seen.length === 4) throw new Error('temporário')
  }, () => { if (!queue.pending) finish() }, 0)
  for (const entry of items) assert.ok(queue.enqueue(entry))
  assert.equal(queue.pending, 16)
  assert.equal(queue.milliseconds, 16000)
  await completed
  assert.equal(queue.milliseconds, 0)
  assert.deepEqual(seen, [1, 2, 3, 4, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16])
  assert.equal(items.every(entry => entry.pcm.every(x => !x)), true)
})

test('a fila mantém o limite em bytes e libera os blocos ao sair, inclusive o trecho em processamento', async () => {
  // Reuse a sample only in this stress test to simulate the queue without allocating 448 MiB.
  const head = { ...block(0), pcm: new Int16Array(16000 * 12).fill(1) }
  let release!: () => void
  const wait = new Promise<void>(resolve => { release = resolve })
  const queue = new TranscriptionQueue(() => wait, () => {})
  const count = Math.floor(audioLimit / head.pcm.byteLength)
  for (let i = 0; i < count; i++) assert.ok(queue.enqueue(head))
  assert.ok(queue.nearLimit)
  assert.equal(queue.enqueue(head), false)
  assert.equal(queue.pending, count)
  assert.ok(queue.milliseconds >= 2 * 120 * 60 * 1000)
  queue.close()
  release()
  await wait
  assert.equal(head.pcm[0], 0)
  assert.equal(queue.pending, 0)
  assert.equal(queue.milliseconds, 0)
  assert.equal(queue.enqueue(block(1)), false)
})
