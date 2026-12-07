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
const chunks: { start_ms: number; end_ms: number; field: HTMLTextAreaElement }[] = []
let frames = 0
const start = element<HTMLButtonElement>('start')
const stop = element<HTMLButtonElement>('stop')
const save = element<HTMLButtonElement>('save')
const state = element('state')
const error = element('error')
const endpoint = 'http://127.0.0.1:47642/v1/audio'
const { token } = await chrome.storage.session.get('token')
let context: AudioContext | undefined
let streams: MediaStream[] = []
let processor: AudioWorkletNode | undefined
let stopping = false
const samples = new Int16Array(16000 * 12)
let used = 0
let quietFrames = 0
let pending = 0
let sequence = Promise.resolve()
let draftId = crypto.randomUUID()
let ready = false
let busy = false
let recording = false

function render() {
  start.hidden = recording
  start.disabled = !ready || busy || pending > 0 || !consent.checked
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

async function request(path: string, body: BodyInit, contentType: string) {
  if (!token) throw new Error('Pareie a extensão em Configurações → Chamadas no Recall.')
  const response = await fetch(endpoint + path, { method: 'POST', headers: {
    Authorization: 'Bearer ' + token, 'Content-Type': contentType,
  }, body, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(130000) })
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || 'O Recall recusou a operação.')
  return result
}
function explain(reason: unknown) {
  error.textContent = reason instanceof Error && !(reason instanceof TypeError) ? reason.message : 'Abra o Recall, desbloqueie o cofre e confira o pareamento.'
}
function release() {
  recording = false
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
    const chunk = chunks.find(c => c.start_ms <= ms && ms < c.end_ms && c.field.value.trim())
    const entry = document.createElement('li')
    if (chunk) {
      const link = document.createElement('button')
      link.type = 'button'
      link.textContent = clock(ms) + ' · Ver trecho'
      link.onclick = () => chunk.field.focus()
      entry.append(link)
    } else {
      entry.textContent = clock(ms) + (recording || pending ? ' · Aguardando trecho' : ' · Sem fala transcrita')
    }
    markers.append(entry)
  }
}
function appendChunk(text: string, start_ms: number, end_ms: number) {
  const label = document.createElement('label')
  label.textContent = clock(start_ms) + ' – ' + clock(end_ms)
  const field = document.createElement('textarea')
  field.rows = 2
  field.setAttribute('aria-label', 'Revisar trecho ' + (chunks.length + 1))
  field.value = text
  field.oninput = () => { render(); showMarkers() }
  chunks.push({ start_ms, end_ms, field })
  label.append(field)
  draft.append(label)
  empty.hidden = true
}
function flush() {
  if (!used) return
  const pcm = samples.slice(0, used)
  const startMs = Math.floor((frames - used) / 16)
  const endMs = Math.floor(frames / 16)
  used = 0
  quietFrames = 0
  if (!pcm.some(value => Math.abs(value) > 32)) return
  pending++
  sequence = sequence.then(async () => {
    const { text } = await request('', pcm.buffer, 'application/octet-stream')
    if (typeof text === 'string' && text.trim()) appendChunk(text.trim(), startMs, endMs)
  }).catch(reason => {
    release()
    used = 0
    explain(reason)
    state.textContent = 'Captura interrompida. Um trecho pode estar ausente.'
  }).finally(() => { pending--; render(); showMarkers() })
}
function pause() {
  if (!recording || stopping || !processor) return
  stopping = true
  stop.disabled = true
  streams.forEach(stream => stream.getTracks().forEach(track => track.stop()))
  processor.port.postMessage('stop')
}
function finishPause() {
  release()
  flush()
  state.textContent = 'Captura pausada. Revise o texto assim que os últimos trechos aparecerem.'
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
    const mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true }, video: false })
    streams.push(mic)
    if (shared.getAudioTracks()[0].readyState !== 'live') throw new Error('A aba encerrou o compartilhamento de áudio.')
    context = new AudioContext({ sampleRate: 16000 })
    await context.resume()
    await context.audioWorklet.addModule('./audio-worklet.js')
    processor = new AudioWorkletNode(context, 'recall-capture', {
      channelCount: 1, channelCountMode: 'explicit', outputChannelCount: [1],
    })
    processor.onprocessorerror = () => {
      finishPause()
      error.textContent = 'O Chrome interrompeu o processamento do áudio. Retome a captura para continuar.'
    }
    for (const stream of streams) {
      context.createMediaStreamSource(new MediaStream(stream.getAudioTracks())).connect(processor)
      stream.getAudioTracks()[0].onended = () => { if (recording) pause() }
    }
    processor.connect(context.destination)
    recording = true
    processor.port.onmessage = ({ data: frame }: MessageEvent<Float32Array | 'stopped' | 'marked'>) => {
      if (frame === 'stopped') { finishPause(); return }
      if (frame === 'marked') {
        const ms = Math.floor(frames / 16)
        if (moments.length < 1000 && moments.at(-1) !== ms) moments.push(ms)
        showMarkers()
        render()
        return
      }
      for (const value of frame) {
        frames++
        // Reserve headroom for the two mixed tracks to avoid hard clipping.
        const mono = value * 0.5
        quietFrames = Math.abs(mono) < 0.004 ? quietFrames + 1 : 0
        samples[used++] = Math.round(Math.max(-1, Math.min(1, mono)) * 32767)
        if (used === samples.length || (used >= 16000 * 8 && quietFrames >= 16000 * 0.32)) {
          flush()
          if (!stopping && pending >= 3) {
            pause()
            error.textContent = 'O Whisper está processando os trechos acumulados. Retome quando o botão estiver disponível.'
          }
        }
      }
    }
    state.textContent = 'Captando microfone e áudio da aba. Nenhum arquivo de áudio é gravado.'
  } catch (reason) {
    release()
    explain(reason)
  } finally { busy = false; render() }
}
stop.onclick = pause
mark.onclick = () => { if (recording && !mark.disabled) processor?.port.postMessage('mark') }
consent.onchange = title.oninput = render
save.onclick = async () => {
  if (save.disabled) return
  busy = true
  render()
  try {
    const segments = chunks.filter(c => c.field.value.trim()).map(c => ({
      text: c.field.value.trim(), start_ms: c.start_ms, end_ms: c.end_ms,
    }))
    await request('/review', JSON.stringify({ version: 1, kind: 'audio_review', draft_id: draftId, title: title.value.trim(), patient: patient.value.trim(), moments, segments }), 'application/json')
    draft.replaceChildren()
    chunks.length = moments.length = 0
    frames = 0
    patient.value = ''
    title.value = 'Conversa transcrita'
    empty.hidden = false
    showMarkers()
    draftId = crypto.randomUUID()
    error.textContent = ''
    state.textContent = 'Conversa salva. Abra o histórico no Recall.'
    consent.checked = false
    start.textContent = 'Iniciar transcrição'
  } catch (reason) { explain(reason) } finally { busy = false; render() }
}
window.addEventListener('pagehide', release)
try {
  await request('', new Uint8Array(), 'application/octet-stream')
  ready = true
  state.textContent = 'Whisper pronto. A transcrição prioriza pausas na fala em blocos de até 12 segundos.'
} catch (reason) { explain(reason); state.textContent = 'Confira o Recall e recarregue esta página.' }
render()
export {}
