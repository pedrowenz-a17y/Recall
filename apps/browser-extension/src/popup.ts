import { meetingCode } from './adapter'

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const pair = $<HTMLFormElement>('pair')
const controls = $('controls')
const status = $('status')
const authorized = $<HTMLInputElement>('authorized')
const start = $<HTMLButtonElement>('start')
const pause = $<HTMLButtonElement>('pause')
const resume = $<HTMLButtonElement>('resume')
const finish = $<HTMLButtonElement>('finish')
const buttons = [start, pause, resume, finish]
const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
const code = tab?.url && meetingCode(tab.url)
let busy = false
let capture: { state: string; code: string; tab: number; started: number; count: number } | undefined

function render() {
  start.hidden = Boolean(capture)
  pause.hidden = capture?.state !== 'active'
  resume.hidden = capture?.state !== 'paused'
  finish.hidden = !capture
  $('consent').hidden = Boolean(capture)
  for (const button of buttons) button.disabled = busy || !code || (capture ? capture.tab !== tab?.id : !authorized.checked)
  const elapsed = capture && Math.max(0, Math.floor((Date.now() - capture.started) / 1000))
  $('meeting').textContent = capture
    ? `Reunião ${capture.code} · ${capture.count} trechos · ${elapsed} s`
    : code ? `Reunião ${code}` : 'Abra uma reunião do Google Meet.'
}
async function command(kind: string, extra: Record<string, unknown> = {}) {
  if (busy) return
  busy = true; render()
  try {
    const result = await chrome.runtime.sendMessage({ kind, tab: tab?.id, ...extra })
    if (!result?.ok) throw new Error(result?.error || 'Não foi possível conectar ao Recall.')
    capture = result.capture
    status.textContent = capture ? (capture.state === 'active' ? 'Captura autorizada' : 'Captação pausada') : 'Recall conectado'
    pair.hidden = true; controls.hidden = false
  } catch (error) {
    status.textContent = error instanceof Error ? error.message : 'Erro de comunicação.'
    if (kind === 'status' || kind === 'pair') { pair.hidden = false; controls.hidden = true }
  } finally { busy = false; render() }
}
pair.addEventListener('submit', event => {
  event.preventDefault()
  const input = $<HTMLInputElement>('token')
  const token = input.value.trim()
  input.value = ''
  void command('pair', { token })
})
authorized.addEventListener('change', render)
start.addEventListener('click', () => void command('start', { authorized: authorized.checked }))
pause.addEventListener('click', () => void command('pause'))
resume.addEventListener('click', () => void command('resume'))
finish.addEventListener('click', () => void command('finish'))
await command('status')
window.setInterval(() => { if (capture) void command('status') }, 1500)
