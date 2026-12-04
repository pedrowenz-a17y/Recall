import { GoogleMeetAdapter, meetingCode } from './adapter'

const adapter = new GoogleMeetAdapter(document)
const known = new Map<string, { text: string; time: number }>()
const sent = new Set<string>()
let generation = 0
let pending = 0
let badge: HTMLElement | undefined
let badgeLabel: HTMLSpanElement | undefined
let stopButton: HTMLButtonElement | undefined

function indicator(text: string, active: boolean) {
  if (!badge) {
    badge = document.createElement('aside')
    badge.style.cssText = 'position:fixed;left:16px;top:16px;z-index:2147483647'
    const shadow = badge.attachShadow({ mode: 'closed' })
    const block = document.createElement('div')
    block.style.cssText = 'display:flex;gap:8px;align-items:center;background:#244e40;color:white;border:1px solid #75a992;border-radius:8px;padding:9px 12px;font:13px system-ui;box-shadow:0 4px 14px #0004'
    badgeLabel = document.createElement('span')
    badgeLabel.setAttribute('role', 'status')
    block.append(badgeLabel)
    stopButton = document.createElement('button')
    stopButton.type = 'button'
    stopButton.textContent = 'Interromper'
    stopButton.style.cssText = 'font:inherit;color:#fff;background:#1a392f;border:1px solid #79a995;border-radius:4px;padding:3px 6px;cursor:pointer'
    stopButton.addEventListener('click', () => fail('Captura interrompida pelo operador.'))
    block.append(stopButton)
    shadow.append(block)
    document.body.append(badge)
  }
  badgeLabel!.textContent = `Recall AI · ${text}`
  stopButton!.hidden = !active
}
function stop() { generation += 1; adapter.stop(); known.clear(); sent.clear() }
function fail(text: string) {
  stop()
  indicator(text, false)
  void chrome.runtime.sendMessage({ kind: 'gap' }).catch(() => {})
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.id !== chrome.runtime.id || !meetingCode(location.href)) return
  if (message.kind === 'probe') { reply({ ok: true }); return }
  if (message.kind === 'stop') {
    stop()
    if (message.state === 'finished') { badge?.remove(); badge = undefined }
    else indicator('Captura pausada', false)
    reply({ ok: true }); return
  }
  if (message.kind !== 'start' || typeof message.started !== 'number') return
  stop()
  const current = generation
  const started = message.started
  // Ignore all visible captions acquired before explicit start/resume.
  for (const caption of adapter.read().captions) known.set(caption.key, { text: caption.text, time: Date.now() })
  indicator('Aguardando legendas · ative o CC no Meet', true)
  adapter.observe(() => {
    if (generation !== current || !badge?.isConnected) { if (generation === current) fail('Indicador perdido. Captura interrompida.'); return }
    const { available, captions } = adapter.read()
    indicator(available ? 'Captura autorizada' : 'Aguardando legendas · ative o CC no Meet', true)
    for (const caption of captions) {
      const previous = known.get(caption.key)
      if (previous?.text === caption.text) continue
      const time = previous?.time ?? Date.now()
      known.set(caption.key, { text: caption.text, time })
      const fresh = !sent.has(caption.key)
      sent.add(caption.key)
      if (known.size > 300) {
        const oldest = known.keys().next().value
        if (oldest) { known.delete(oldest); sent.delete(oldest) }
      }
      if (pending >= 48) { fail('Fila cheia. A captura foi interrompida.'); break }
      pending += 1
      void chrome.runtime.sendMessage({ kind: 'caption', captionId: caption.key, speaker: caption.speaker,
        text: caption.text, elapsed: Math.max(0, time - started), fresh }).then(response => {
        if (generation === current && !response?.committed) fail(response?.error ?? 'Falha de comunicação. Capture novamente com autorização.')
      }).catch(() => { if (generation === current) fail('Ponte desconectada. Captura interrompida.') }).finally(() => { pending -= 1 })
    }
  })
  reply({ ok: true })
})
