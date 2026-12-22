/// <reference types="@webgpu/types" />
import type { Tensor, VoxtralRealtimeProcessor } from '@huggingface/transformers'

// Each Recall block is a complete, independent utterance. Compute its spectrogram
// once so overlapping FFT windows never skip samples at chunk boundaries.
export async function voxtralInputs(processor: VoxtralRealtimeProcessor, pcm: Float32Array) {
  const step = processor.raw_audio_length_per_tok
  if (step !== 1280 || !pcm.length || pcm.length > 24 * 16000) throw Error('Invalid Voxtral input')
  const steps = Math.ceil(pcm.length / step) + processor.num_right_pad_tokens
  // Let the decoder flush the last syllables, including a partial 80 ms step.
  const padded = new Float32Array(steps * step)
  padded.set(pcm)
  const { input_ids, input_features }: { input_ids: Tensor; input_features: Tensor } =
    await processor(padded, { is_streaming: true, is_first_audio_chunk: true })
  const frames = input_features.dims[2]
  const perToken = processor.audio_length_per_tok
  const prompt = input_ids.dims[1]
  if (frames % perToken || frames < prompt * perToken) throw Error('Invalid Voxtral features')
  function* chunks() {
    // First send the full prompt. Subsequent chunks contain whole audio tokens.
    for (let from = 0; from < frames;) {
      const to = Math.min(frames, from + (from ? 16 : prompt) * perToken)
      yield input_features.slice(null, null, [from, to])
      from = to
    }
  }
  return { input_ids, input_features: chunks(), max_new_tokens: frames / perToken - prompt + 1 }
}

export async function supportsVoxtral() {
  try {
    const adapter = await navigator.gpu?.requestAdapter()
    return !!adapter && !adapter.info?.isFallbackAdapter
  } catch { return false }
}
