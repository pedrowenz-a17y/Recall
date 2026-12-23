// Silero returns hundredths of a second. Whisper timestamps use milliseconds.
// Keep context across brief pauses and retain absolute offsets across long gaps.
export function speechWindows(intervals, length) {
  const windows = []
  for (const {t0,t1} of intervals) {
    if (!Number.isFinite(t0) || !Number.isFinite(t1) || t1 <= t0) continue
    const from = Math.max(0, Math.round(t0 * 160) - 3200)
    const to = Math.min(length, Math.round(t1 * 160) + 4000)
    if (from >= to) continue
    const last = windows.at(-1)
    if (last && from - last.to < 16000) last.to = Math.max(last.to, to)
    else windows.push({from, to})
  }
  return windows
}

export function needsReview(text, seconds, score) {
  // Don't replace a word because of vocabulary, spelling or a short repetition.
  if (score?.avgLogprob < -0.85 || (score?.avgLogprob < -0.55 && score?.noSpeechProb > 0.65)) return true
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
  if (words.length > 7 * seconds + 6) return true
  for (let size = 1; size <= Math.min(10, words.length / 4); size++) {
    const pattern = words.slice(-size).join(' ')
    let count = 1
    for (let i = words.length-size; i >= size && words.slice(i-size,i).join(' ') === pattern; i-=size) count++
    if (count >= 4 && count*size >= 8 && count*size >= words.length*.7) return true
  }
  return false
}

export async function transcribeSpeech(samples, detector, recognize) {
  if (samples.length < 1600 || !samples.some(s => s !== 0)) return {text:''}
  const intervals = await detector.detectSpeechData(samples, {
    threshold:0.4, minSpeechDurationMs:110, minSilenceDurationMs:500, speechPadMs:30,
  })
  const parts = []
  for (const {from,to} of speechWindows(intervals,samples.length)) {
    const start = Math.round(from/16), end = Math.round(to/16)
    const result = await recognize(samples.subarray(from,to))
    const text = result.text?.trim()
    if (!text) continue
    // Whisper may extend the last timestamp into its zero padding. Clamp it
    // without throwing away confidence and timing for the entire utterance.
    const duration = end-start
    const timed = result.parts?.length && result.parts.every(p=>Number.isFinite(p.start)&&p.start>=0&&
      p.start<duration&&Number.isFinite(p.end)&&p.end>p.start&&p.text)
    const rows = timed ? result.parts : [{start:0,end:duration,text}]
    for (const row of rows) {
      const limit = Math.min(end,start+row.end)
      const uncertain = needsReview(row.text,(limit-start-row.start)/1000,row) ||
        (!timed && result.parts?.some(p=>needsReview(p.text || '',duration/1000,p)))
      parts.push({start:start+row.start,end:limit,text:uncertain?'[Revisar áudio] '+row.text:row.text})
    }
  }
  return {text:parts.map(p=>p.text).join(' '),parts}
}
