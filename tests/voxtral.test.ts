import test from 'node:test'
import assert from 'node:assert/strict'
import { VoxtralRealtimeProcessor, VoxtralRealtimeFeatureExtractor } from '@huggingface/transformers'
import { voxtralInputs } from '../apps/auth/src/voxtral.ts'

const processor = new VoxtralRealtimeProcessor({}, {
  feature_extractor: new VoxtralRealtimeFeatureExtractor({
    feature_size:128, sampling_rate:16000, n_fft:400, hop_length:160, global_log_mel_max:1.5,
  }),
}, null)

test('Voxtral preserva todas as janelas de áudio e deixa tempo para a última sílaba', async () => {
  const step = processor.raw_audio_length_per_tok
  const samples = Float32Array.from({length: 16001}, (_, i) => Math.sin(i / 5))
  const input = await voxtralInputs(processor, samples)
  const chunks = [...input.input_features]
  assert.equal(chunks[0].dims[2], input.input_ids.dims[1] * 8)
  assert.ok(chunks.every(t => t.dims[2] % 8 === 0))
  const padded = new Float32Array((Math.ceil(samples.length / step) + processor.num_right_pad_tokens) * step)
  padded.set(samples)
  const {input_features} = await processor(padded, {is_streaming:true})
  let offset = 0
  for (const chunk of chunks) {
    const end = offset + chunk.dims[2]
    assert.deepEqual(chunk.data, input_features.slice(null, null, [offset, end]).data)
    offset = end
  }
  assert.equal(offset, input_features.dims[2])
  assert.ok(input.max_new_tokens >= samples.length / step + 6)
})

test('Voxtral rejeita janelas vazias ou acima do limite local', async () => {
  await assert.rejects(voxtralInputs(processor, new Float32Array(0)))
  await assert.rejects(voxtralInputs(processor, new Float32Array(24*16000+1)))
})
