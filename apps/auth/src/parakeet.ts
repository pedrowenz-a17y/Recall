import type { ParakeetModel, TranscribeResult } from 'parakeet.js'

export const parakeetModel = 'parakeet-tdt-0.6b-v3'
const rate = 16000

// The default decoder uses ASCII \w and drops spaces before accented words.
// Respect the model's word boundaries instead, including “é”, “à” and “ótimo”.
function transcript(result: TranscribeResult) {
  if (!Array.isArray(result.words) || result.words.length > 10000 ||
      result.words.some(word => typeof word?.text !== 'string')) throw Error('Invalid words')
  const text = result.words.length
    ? result.words.map(word => word.text).join(' ').replace(/\s+([.,;:!?%])/gu, '$1')
    : result.utterance_text
  if (typeof text !== 'string' || text.length > 10000) throw Error('Invalid transcript')
  return text.trim()
}

export async function recognizeParakeet(model: Pick<ParakeetModel, 'transcribe'>, samples: Float32Array) {
  if (!(samples instanceof Float32Array) || samples.length > 24 * rate || !samples.every(Number.isFinite)) {
    throw Error('Invalid PCM')
  }
  if (!samples.some(value => value !== 0)) return ''
  // Never carry decoder state between microphones, files, or conversations.
  return transcript(await model.transcribe(samples, rate, { returnTimestamps: true, returnConfidences: false }))
}
