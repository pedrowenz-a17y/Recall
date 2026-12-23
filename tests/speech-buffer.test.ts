import test from 'node:test'
import assert from 'node:assert/strict'
import { SpeechBuffer, type SpeechBlock } from '../apps/browser-extension/src/speech-buffer.ts'

test('não envia silêncio e preserva uma resposta baixa e curta depois da pausa', () => {
  const blocks: SpeechBlock[] = []
  const b = new SpeechBuffer(16000, block => blocks.push(block))
  b.push(new Float32Array(16000 * 9))
  b.push(new Float32Array(2700).fill(0.002))
  b.flush()
  b.flush()
  assert.equal(blocks.length, 1)
  assert.equal(blocks[0].start_ms, 9760)
  assert.equal(blocks[0].end_ms, 10169)
  assert.equal(blocks[0].pcm.at(-1), Math.round(0.002 * 6 * 32767))
})

test('usa uma pausa curta antes do limite e reaproveita todas as amostras de fala', () => {
  const blocks: SpeechBlock[] = []
  const b = new SpeechBuffer(0, block => blocks.push(block))
  const signal = new Float32Array(13 * 16000).fill(0.3)
  signal.fill(0.02, 11 * 16000, 11 * 16000 + 320)
  b.push(signal)
  b.flush()
  assert.equal(blocks.length, 2)
  assert.equal(blocks[0].end_ms, 11020)
  assert.equal(blocks[0].end_ms, blocks[1].start_ms)
  assert.equal(blocks[1].end_ms, 13000)
  assert.equal(blocks[0].pcm.length + blocks[1].pcm.length, signal.length)
})

test('prefere o centro de uma pausa entre palavras a um corte curto mais silencioso',()=>{
  const blocks:SpeechBlock[]=[]
  const b=new SpeechBuffer(0,block=>blocks.push(block))
  const signal=new Float32Array(13*16000).fill(.2)
  signal.fill(.004,9*16000,9*16000+3200)
  signal.fill(0,11*16000,11*16000+320)
  b.push(signal)
  b.flush()
  assert.equal(blocks.length,2)
  assert.equal(blocks[0].end_ms,9100)
  assert.equal(blocks[1].start_ms,9100)
  assert.equal(blocks[0].pcm.length+blocks[1].pcm.length,signal.length)
})
