// This page runs in its own tab so closing the extension popup does not stop capture.
const element = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const consent = element<HTMLInputElement>('consent')
const title = element<HTMLInputElement>('title')
const draft = element<HTMLTextAreaElement>('draft')
const start = element<HTMLButtonElement>('start')
const stop = element<HTMLButtonElement>('stop')
const save = element<HTMLButtonElement>('save')
const state = element('state')
const error = element('error')
const endpoint = 'http://127.0.0.1:47642/v1/audio'
const { token } = await chrome.storage.session.get('token')
let context: AudioContext | undefined
let streams: MediaStream[] = []
let processor: ScriptProcessorNode | undefined
const samples = new Int16Array(16000 * 12)
let used = 0
let pending = 0
let sequence = Promise.resolve()
let draftId = crypto.randomUUID()
let ready = false
let busy = false
let recording = false

function render() {
  start.hidden = recording
  start.disabled = !ready || busy || pending > 0 || !consent.checked
  stop.hidden = !recording
  consent.disabled = busy || recording || pending > 0
  draft.readOnly = recording || busy || pending > 0
  save.disabled = draft.readOnly || !title.value.trim() || !draft.value.trim() || !ready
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
  if (processor) { processor.onaudioprocess = null; processor.disconnect(); processor = undefined }
  streams.forEach(stream => stream.getTracks().forEach(track => track.stop()))
  streams = []
  if (context) { void context.close(); context = undefined }
}
function flush() {
  if (!used) return
  const pcm = samples.slice(0, used)
  used = 0
  if (!pcm.some(value => Math.abs(value) > 32)) return
  pending++
  sequence = sequence.then(async () => {
    const { text } = await request('', pcm.buffer, 'application/octet-stream')
    if (typeof text === 'string' && text.trim()) draft.value += (draft.value ? '\n\n' : '') + text.trim()
  }).catch(reason => {
    release()
    used = 0
    explain(reason)
    state.textContent = 'Captura interrompida. Um trecho pode estar ausente.'
  }).finally(() => { pending--; render() })
}
function pause() {
  release()
  flush()
  state.textContent = 'Captura pausada. Revise o texto assim que os últimos trechos aparecerem.'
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
    processor = context.createScriptProcessor(4096, 1, 1)
    for (const stream of streams) {
      context.createMediaStreamSource(new MediaStream(stream.getAudioTracks())).connect(processor)
      stream.getAudioTracks()[0].onended = () => { if (recording) pause() }
    }
    processor.connect(context.destination)
    recording = true
    processor.onaudioprocess = event => {
      const frame = event.inputBuffer.getChannelData(0)
      for (const value of frame) {
        samples[used++] = Math.round(Math.max(-1, Math.min(1, value)) * 32767)
        if (used === samples.length) {
          flush()
          if (pending >= 3) {
            pause()
            error.textContent = 'O Whisper está processando os trechos acumulados. Retome quando o botão estiver disponível.'
            return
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
consent.onchange = title.oninput = draft.oninput = render
save.onclick = async () => {
  if (save.disabled) return
  busy = true
  render()
  try {
    const segments = draft.value.split(/\n+/).filter(line => line.trim()).map(text => ({ text }))
    await request('/review', JSON.stringify({ version: 1, kind: 'audio_review', draft_id: draftId, title: title.value.trim(), segments }), 'application/json')
    draft.value = ''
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
  state.textContent = 'Whisper pronto. O áudio é processado em blocos de 12 segundos.'
} catch (reason) { explain(reason); state.textContent = 'Confira o Recall e recarregue esta página.' }
render()
export {}
