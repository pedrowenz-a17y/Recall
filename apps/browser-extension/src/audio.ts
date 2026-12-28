import { SpeechBuffer } from './speech-buffer'
import { TranscriptionQueue } from './transcription-queue'
// This page runs in its own tab so closing the extension popup does not stop capture.
const element = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const consent = element<HTMLInputElement>('consent')
const title = element<HTMLInputElement>('title')
const draft = element('draft')
const patient = element<HTMLInputElement>('patient')
const mark = element<HTMLButtonElement>('mark')
const markers = element('markers')
const empty = element('empty')
const moments: number[] = []
const chunks: { start_ms: number; end_ms: number; speaker: string; field: HTMLTextAreaElement }[] = []
let frames = 0
const start = element<HTMLButtonElement>('start')
const stop = element<HTMLButtonElement>('stop')
const save = element<HTMLButtonElement>('save')
const state = element('state')
const error = element('error')
const endpoint = 'http://127.0.0.1:47642/v1/audio'
const progress = element('progress')
const waiting = element('waiting')
const retry = element<HTMLButtonElement>('retry')
const autosave = element('autosave')
const retryDraft = element<HTMLButtonElement>('retry-draft')
const session = new AbortController()
let { token } = await chrome.storage.session.get('token')
let context: AudioContext | undefined
let streams: MediaStream[] = []
let processor: AudioWorkletNode | undefined
let stopping = false
const microphone = element<HTMLSelectElement>('microphone')
const micLevel = element<HTMLMeterElement>('mic-level')
const tabLevel = element<HTMLMeterElement>('tab-level')
let buffers: SpeechBuffer[] = []
async function listMicrophones() {
  const selected = microphone.value
  try {
    const devices = await navigator.mediaDevices.enumerateDevices()
    microphone.replaceChildren(new Option('Padrão do Chrome', ''))
    for (const device of devices.filter(d => d.kind === 'audioinput' && d.deviceId && d.deviceId !== 'default')) {
      microphone.add(new Option(device.label || 'Microfone ' + microphone.options.length, device.deviceId))
    }
    if (Array.from(microphone.options).some(o => o.value === selected)) microphone.value = selected
  } catch { /* The default device is still available through the permission prompt. */ }
}
const queue = new TranscriptionQueue(async ({ pcm, start_ms, end_ms, speaker }) => {
  const result = await request('', pcm.buffer, 'application/octet-stream')
  if (typeof result?.text !== 'string') throw new Error('Resposta inválida do transcritor.')
  if (result.text.trim()) appendChunk(result.text.trim(), start_ms, end_ms, speaker)
}, () => {
  if (!queue.pending && !recording && !busy) showPaused()
  render()
  showMarkers()
})
let draftId = crypto.randomUUID()
let ready = false
let busy = false
let recording = false

function updateProgress() {
  const count = queue.pending
  const elapsed = clock(frames / 16)
  progress.hidden = !recording && !count
  progress.textContent = count
    ? elapsed + ' de captura · ' + count + (count === 1 ? ' trecho pendente' : ' trechos pendentes') + ' · ' + clock(queue.milliseconds) + ' de áudio na fila'
    : elapsed + ' de captura'
}

function render() {
  const pending = queue.pending
  updateProgress()
  retry.hidden = !queue.failure
  retryDraft.disabled = busy || writing
  waiting.textContent = queue.failure
    ? message(queue.failure) + (recording ? ' A captura continua.' : '') + ' Os trechos aguardam nesta aba. Mantenha-a aberta e tente novamente.'
    : ''
  start.hidden = recording
  start.disabled = !ready || busy || queue.nearLimit || !consent.checked
  microphone.disabled = recording || busy
  stop.disabled = stopping
  stop.hidden = !recording
  consent.disabled = busy || recording || pending > 0
  mark.hidden = !recording
  mark.disabled = stopping || moments.length >= 1000
  const locked = recording || busy || pending > 0
  for (const chunk of chunks) chunk.field.readOnly = locked
  patient.disabled = title.disabled = busy
  save.disabled = locked || !title.value.trim() || !chunks.some(c => c.field.value.trim()) || !ready
}

async function request(path: string, body: BodyInit, contentType: string, bearer = token) {
  if (!bearer) throw new Error('Pareie a extensão em Configurações → Chamadas no Recall.')
  // Small checkpoints can finish on tab close. Chrome limits keepalive bodies to
  // 64 KiB. Larger drafts rely on the regular writes during the consultation.
  const keepalive = path === '/draft' && typeof body === 'string' && new Blob([body]).size <= 60 * 1024
  const timeout = AbortSignal.timeout(path === '/draft' ? 10000 : 130000)
  const response = await fetch(endpoint + path, { method: 'POST', headers: {
    Authorization: 'Bearer ' + bearer, 'Content-Type': contentType,
  }, body, cache: 'no-store', redirect: 'error', keepalive,
    signal: keepalive ? timeout : AbortSignal.any([session.signal, timeout]) })
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || 'O Recall recusou a operação.')
  return result
}
function message(reason: unknown) {
  if (reason instanceof DOMException && reason.name === 'TimeoutError') return 'O Whisper demorou demais para responder.'
  return reason instanceof Error && !(reason instanceof TypeError) ? reason.message : 'Abra o Recall, desbloqueie o cofre e confira o pareamento.'
}
function explain(reason: unknown) {
  error.textContent = message(reason)
}
let draftScope: string | null | undefined
async function checkPairing() {
  const current = await chrome.storage.session.get('token')
  if (!current.token || current.token === token) return true
  if (!confirm('O pareamento mudou. Confirme que a mesma conta está aberta no Recall. Continuar com esta conexão?')) return false
  const info = await request('', new Uint8Array(), 'application/octet-stream', current.token)
  if (info.draft_scope !== draftScope) throw new Error('Abra a conta original no Recall e refaça o pareamento.')
  token = current.token
  return true
}
retry.onclick = async () => {
  if (retry.disabled || !queue.failure) return
  retry.disabled = true
  try {
    if (await checkPairing()) queue.retry()
  } catch (reason) { explain(reason) }
  finally { retry.disabled = false }
}

function snapshot() {
  const segments = chunks.filter(c => c.field.value.trim()).map(c => ({
    text: c.field.value.trim(), speaker: c.speaker, start_ms: c.start_ms, end_ms: c.end_ms,
  }))
  return {
    version: 1, draft_id: draftId, scope: draftScope || undefined,
    title: title.value.trim() || 'Conversa transcrita', patient: patient.value.trim(), moments, segments,
  }
}

// Coalesce edits behind a single in-flight write. A failure here must never
// make the recognition queue replay an already transcribed block.
let revision = 0
let savedRevision = 0
let writing = false
let finalizing = false
let timer: number | undefined
function changed(delay = 0) {
  if (!draftScope || !chunks.length) return
  revision++
  clearTimeout(timer)
  if (retryDraft.hidden) autosave.textContent = 'Salvando rascunho…'
  if (delay) timer = window.setTimeout(writeDraft, delay)
  else void writeDraft()
}
async function writeDraft() {
  if (!draftScope || savedRevision === revision || writing || finalizing || session.signal.aborted) return
  clearTimeout(timer)
  const data = snapshot()
  if (!data.segments.length) {
    autosave.textContent = 'Texto vazio. Para descartar o rascunho anterior, use o Início do Recall.'
    retryDraft.hidden = true
    return
  }
  const sending = revision
  writing = true
  retryDraft.disabled = true
  try {
    const ack = await request('/draft', JSON.stringify({ ...data, kind: 'audio_draft', revision: sending }), 'application/json')
    if (ack?.committed !== true || ack.revision !== sending) throw new Error('O Recall não confirmou a gravação.')
    if (data.draft_id !== draftId) return
    savedRevision = sending
    retryDraft.hidden = true
    autosave.classList.remove('warning')
    autosave.textContent = sending === revision
      ? 'Rascunho salvo no Recall às ' + new Date().toLocaleTimeString('pt-BR') + ' · Recupere em Início.'
      : 'Salvando rascunho…'
  } catch (reason) {
    if (data.draft_id !== draftId || session.signal.aborted) return
    retryDraft.hidden = false
    autosave.classList.add('warning')
    autosave.textContent = 'Texto recente sem confirmação. Mantenha a aba aberta. ' +
      (reason instanceof DOMException ? 'O Recall demorou para responder.' : message(reason))
    timer = window.setTimeout(writeDraft, 10000)
  } finally {
    writing = false
    retryDraft.disabled = busy
    if (sending !== revision) void writeDraft()
  }
}
retryDraft.onclick = async () => {
  if (retryDraft.disabled) return
  retryDraft.disabled = true
  try {
    if (await checkPairing()) await writeDraft()
  } catch (reason) { autosave.textContent = 'Texto recente sem confirmação. ' + message(reason) }
  finally { retryDraft.disabled = busy || writing }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) void writeDraft() })

function release() {
  recording = false
  micLevel.value = tabLevel.value = -60
  stopping = false
  if (processor) {
    processor.port.onmessage = null
    processor.port.close()
    processor.disconnect()
    processor = undefined
  }
  streams.forEach(stream => stream.getTracks().forEach(track => track.stop()))
  streams = []
  if (context) { void context.close(); context = undefined }
}
function clock(ms: number) {
  const sec = Math.floor(ms / 1000)
  return Math.floor(sec / 60).toString().padStart(2, '0') + ':' + (sec % 60).toString().padStart(2, '0')
}
function showMarkers() {
  markers.replaceChildren()
  for (const ms of moments) {
    const hits = chunks.filter(c => c.start_ms <= ms && ms < c.end_ms && c.field.value.trim())
    const entry = document.createElement('li')
    if (hits.length) {
      for (const chunk of hits) {
        const link = document.createElement('button')
        link.type = 'button'
        link.textContent = clock(ms) + ' · ' + chunk.speaker
        link.onclick = () => chunk.field.focus()
        entry.append(link)
      }
    } else {
      entry.textContent = clock(ms) + (recording || queue.pending ? ' · Aguardando trecho' : ' · Sem fala transcrita')
    }
    markers.append(entry)
  }
}
function appendChunk(text: string, start_ms: number, end_ms: number, speaker: string) {
  const label = document.createElement('label')
  label.textContent = speaker + ' · ' + clock(start_ms) + ' – ' + clock(end_ms)
  const field = document.createElement('textarea')
  field.rows = 2
  field.setAttribute('aria-label', 'Revisar ' + speaker + ' em ' + clock(start_ms))
  field.value = text
  field.oninput = () => { render(); showMarkers(); changed(300) }
  let index = chunks.findIndex(c => c.start_ms > start_ms)
  if (index < 0) index = chunks.length
  draft.insertBefore(label, draft.children[index] ?? null)
  label.append(field)
  chunks.splice(index, 0, { start_ms, end_ms, field, speaker })
  empty.hidden = true
  changed()
}
function pause() {
  if (!recording || stopping || !processor) return
  stopping = true
  stop.disabled = true
  streams.forEach(stream => stream.getTracks().forEach(track => track.stop()))
  processor.port.postMessage('stop')
}
function showPaused() {
  state.textContent = queue.pending ? 'Captura pausada. Aguarde a transcrição dos últimos trechos.'
    : chunks.length ? 'Captura pausada. Revise o texto antes de salvar.' : 'Captura pausada. Nenhuma fala reconhecida.'
}
function finishPause() {
  release()
  for (const buffer of buffers) buffer.flush()
  buffers = []
  showPaused()
  showMarkers()
  start.textContent = 'Retomar captura'
  render()
}
start.onclick = async () => {
  if (start.disabled) return
  busy = true
  error.textContent = ''
  render()
  try {
    const shared = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true })
    streams.push(shared)
    const video = shared.getVideoTracks()[0]
    if (video?.getSettings().displaySurface !== 'browser' || !shared.getAudioTracks().length) {
      throw new Error('Escolha uma aba do Chrome e marque Compartilhar áudio da aba.')
    }
    video.stop()
    const mic = await navigator.mediaDevices.getUserMedia({ audio: {
      echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: { ideal: 1 },
      ...(microphone.value ? { deviceId: { exact: microphone.value } } : {}),
    }, video: false })
    streams.push(mic)
    void listMicrophones()
    if (shared.getAudioTracks()[0].readyState !== 'live') throw new Error('A aba encerrou o compartilhamento de áudio.')
    // A silent sink keeps the capture clock independent of a playback device.
    const contextOptions = { sampleRate: 16000, sinkId: { type: 'none' } }
    context = new AudioContext(contextOptions)
    await context.resume()
    await context.audioWorklet.addModule('./audio-worklet.js')
    processor = new AudioWorkletNode(context, 'recall-capture', {
      numberOfInputs: 2, channelCount: 1, channelCountMode: 'explicit', outputChannelCount: [1],
    })
    processor.onprocessorerror = () => {
      finishPause()
      error.textContent = 'O Chrome interrompeu o processamento do áudio. Retome a captura para continuar.'
    }
    for (const [index, stream] of streams.entries()) {
      context.createMediaStreamSource(new MediaStream(stream.getAudioTracks())).connect(processor, 0, index)
      stream.getAudioTracks()[0].onended = () => { if (recording) pause() }
    }
    processor.connect(context.destination)
    buffers = ['Áudio da aba', 'Microfone'].map(speaker => new SpeechBuffer(frames, block => {
      if (!queue.enqueue({ ...block, speaker })) {
        error.textContent = 'Memória esgotada. Um trecho não entrou na fila. Confira os horários antes de salvar.'
      }
    }))
    recording = true
    processor.port.onmessage = ({ data: frame }: MessageEvent<[Float32Array, Float32Array] | 'stopped' | 'marked'>) => {
      if (frame === 'stopped') { finishPause(); return }
      if (frame === 'marked') {
        const ms = Math.floor(frames / 16)
        if (moments.length < 1000 && moments.at(-1) !== ms) { moments.push(ms); changed() }
        showMarkers()
        render()
        return
      }
      const second = Math.floor(frames / 16000)
      frames += frame[0].length
      if (Math.floor(frames / 16000) !== second) updateProgress()
      for (const [index, samples] of frame.entries()) {
        buffers[index].push(samples)
        let sum = 0
        for (const sample of samples) sum += sample * sample
        const db = 10 * Math.log10(sum / samples.length || 1e-10)
        const meter = index === 0 ? tabLevel : micLevel
        meter.value = Math.max(-60, Math.min(0, db))
      }
      if (!stopping && queue.nearLimit) {
        pause()
        error.textContent = 'A fila atingiu o limite de memória. Aguarde o processamento e retome a captura.'
      }
    }
    state.textContent = 'Captando microfone e áudio da aba. O áudio aguarda na memória desta aba até ser transcrito.'
  } catch (reason) {
    release()
    explain(reason)
  } finally { busy = false; render() }
}
stop.onclick = pause
mark.onclick = () => { if (recording && !mark.disabled) processor?.port.postMessage('mark') }
consent.onchange = render
title.oninput = patient.oninput = () => { render(); changed(300) }
save.onclick = async () => {
  if (save.disabled) return
  busy = true
  void writeDraft()
  finalizing = true
  clearTimeout(timer)
  render()
  try {
    if (!await checkPairing()) return
    await request('/review', JSON.stringify({ ...snapshot(), kind: 'audio_review' }), 'application/json')
    revision = savedRevision = 0
    autosave.textContent = ''
    autosave.classList.remove('warning')
    retryDraft.hidden = true
    draft.replaceChildren()
    chunks.length = moments.length = 0
    frames = 0
    patient.value = ''
    title.value = 'Conversa transcrita'
    empty.hidden = false
    showMarkers()
    draftId = crypto.randomUUID()
    error.textContent = ''
    state.textContent = 'Conversa salva. Para conferir a grafia, abra a transcrição no Recall e edite o trecho.'
    consent.checked = false
    start.textContent = 'Iniciar transcrição'
  } catch (reason) { explain(reason) }
  finally { busy = finalizing = false; render(); void writeDraft() }
}
window.addEventListener('beforeunload', event => {
  void writeDraft()
  if (!recording && !queue.pending && !chunks.length && !moments.length) return
  event.preventDefault()
  event.returnValue = true
})
window.addEventListener('pagehide', () => {
  clearTimeout(timer)
  session.abort()
  release()
  queue.close()
  buffers = []
})
window.addEventListener('pageshow', event => {
  if (event.persisted) location.reload()
})
try {
  const info = await request('', new Uint8Array(), 'application/octet-stream')
  void listMicrophones()
  draftScope = info.draft_scope
  element('storage').textContent = draftScope
    ? 'O texto será salvo automaticamente no cofre deste computador. O áudio pendente fica só na memória da aba.'
    : draftScope === null ? 'Modo temporário. Ao fechar a aba, você perde o texto e o áudio pendente.'
      : 'Atualize o Recall para salvar rascunhos. Até lá, salve a conversa antes de fechar a aba.'
  ready = true
  const model = info.model === 'large-v3-turbo-q5_0' ? 'Whisper Large v3 Turbo' : 'Whisper'
  state.textContent = model + ' pronto. A transcrição prioriza pausas na fala em blocos de até 12 segundos.'
} catch (reason) { explain(reason); state.textContent = 'Confira o Recall e recarregue esta página.' }
render()
export {}
