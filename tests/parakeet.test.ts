import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { getModelConfig, supportsLanguage, JsPreprocessor } from 'parakeet.js'
import { parakeetModel, recognizeParakeet } from '../apps/auth/src/parakeet.ts'

const tone = Float32Array.from({ length: 16000 }, (_, i) => Math.sin(i * 2 * Math.PI * 220 / 16000) / 4)

test('Parakeet uses multilingual v3 with local preprocessing of synthetic PCM', async () => {
  assert.equal(getModelConfig(parakeetModel)?.repoId, 'ysdede/parakeet-tdt-0.6b-v3-onnx')
  assert.ok(supportsLanguage(parakeetModel, 'pt'))
  const preprocessor = new JsPreprocessor({ nMels: 128 })
  const { features } = await preprocessor.process(tone)
  assert.ok(features.length > 128 && features.every(Number.isFinite) && features.some(value => value !== 0))
})

test('Parakeet rejects invalid audio and skips silence before inference', async () => {
  const model = { transcribe: async () => assert.fail('Unexpected inference') }
  assert.equal(await recognizeParakeet(model, new Float32Array(16000)), '')
  await assert.rejects(recognizeParakeet(model, new Float32Array([0, NaN])), /Invalid PCM/)
  await assert.rejects(recognizeParakeet(model, new Float32Array(24 * 16000 + 1)), /Invalid PCM/)
})

test('Parakeet preserves spaces before accented Portuguese words and rejects oversized results', async () => {
  const words = ['Isso', 'é', 'ótimo', '!'].map(text => ({ text, start_time: 0, end_time: 1 }))
  const model = { async transcribe(samples: Float32Array, rate: number) {
    assert.equal(rate, 16000)
    assert.equal(samples, tone)
    return { utterance_text: 'Issoéótimo!', words, is_final: true }
  }}
  assert.equal(await recognizeParakeet(model, tone), 'Isso é ótimo!')
  words[0].text = 'x'.repeat(10001)
  await assert.rejects(recognizeParakeet(model, tone), /Invalid transcript/)
})

test('digital silence is trimmed at the edges and uncertain speech is marked for review',async()=>{
  const audio=new Float32Array(9600)
  audio[2000]=0.00002
  audio[6799]=0.003
  const model={async transcribe(pcm:Float32Array){
    assert.deepEqual(pcm,audio.subarray(2000,6800))
    return {words:[{text:'Olá',start_time:0,end_time:0.3,confidence:0.23}],utterance_text:'Olá',is_final:true}
  }}
  assert.equal(await recognizeParakeet(model,audio),'[Revisar áudio] Olá')
})
