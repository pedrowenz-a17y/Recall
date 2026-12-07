import { meetingCode } from './adapter'
import { isPairingCode } from './pairing'

type Capture = {
  tab: number; session_id: string; conversation_id: string; sequence: number
  code: string; state: 'active' | 'paused'; started: number; count: number
}
type Input = Record<string, unknown> & { kind: string }
type LocalState = { token?: string; capture?: Capture }
const endpoint = 'http://127.0.0.1:47642/v1/capture'
const load = async () => await chrome.storage.session.get(['token', 'capture']) as LocalState
let serial: Promise<unknown> = Promise.resolve()

function enqueue<T>(action: () => Promise<T>) {
  const next = serial.then(action, action)
  serial = next.catch(() => {})
  return next
}

async function post(token: string | undefined, input: Input, retry = false) {
  if (!token) throw new Error('Pareie a extensão com o Recall.')
  const body = JSON.stringify({ version: 1, ...input })
  let response: Response
  const request = () => fetch(endpoint, { method: 'POST', headers: {
    'Content-Type': 'application/json', Authorization: `Bearer ${token}`,
  }, body, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(3500) })
  try { response = await request() }
  catch {
    if (!retry) throw new Error('A ponte do Recall não respondeu.')
    try { response = await request() } catch { throw new Error('A ponte caiu. A captura pode conter lacunas.') }
  }
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || 'A ponte rejeitou a operação.')
  return result
}

async function markInterrupted(tab: number) {
  const { capture, token } = await load()
  if (capture?.tab !== tab) return
  await chrome.storage.session.remove('capture')
  await post(token, {
    kind: 'transition', session_id: capture.session_id, conversation_id: capture.conversation_id,
    sequence: capture.sequence + 1, event_id: crypto.randomUUID(), state: 'gap',
  }, true).catch(() => {})
}

chrome.tabs.onRemoved.addListener(tab => { void enqueue(() => markInterrupted(tab)) })
chrome.tabs.onUpdated.addListener((tab, details) => {
  if (details.status === 'loading') void enqueue(() => markInterrupted(tab))
})

chrome.runtime.onMessage.addListener((input: Input, sender, sendReply) => {
  const fromPopup = sender.url === chrome.runtime.getURL('popup.html')
  if (!fromPopup && (!sender.tab?.id || !sender.url || !meetingCode(sender.url))) return
  void enqueue(async () => {
    const { token, capture } = await load()
    if (fromPopup && input.kind === 'pair') {
      let credential = input.token
      if (typeof credential === 'string' && /^\d{8}$/.test(credential)) {
        let response: Response
        try {
          response = await fetch('http://127.0.0.1:47642/v1/pair', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pin: credential }), cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(5000),
          })
        } catch { throw new Error('Abra o Recall neste computador, desbloqueie o cofre e tente novamente.') }
        const reply = await response.json()
        if (!response.ok) throw new Error(reply.error || 'Gere outro código no Recall.')
        credential = reply.token
      }
      if (!isPairingCode(credential)) throw new Error('Código de pareamento inválido.')
      await post(credential, { kind: 'hello' })
      if (capture) await markInterrupted(capture.tab)
      await chrome.storage.session.set({ token: credential })
      return {}
    }
    if (fromPopup && input.kind === 'status') {
      await post(token, { kind: 'hello' })
      return { capture }
    }
    if (fromPopup && input.kind === 'start') {
      if (capture) throw new Error('Finalize a captura atual antes de começar outra.')
      if (input.authorized !== true || typeof input.tab !== 'number') throw new Error('Confirme a autorização.')
      const tab = await chrome.tabs.get(input.tab)
      const code = tab.url && meetingCode(tab.url)
      if (!tab.id || !code) throw new Error('Abra a aba de uma reunião do Google Meet.')
      await chrome.tabs.sendMessage(tab.id, { kind: 'probe' })
      const result = await post(token, { kind: 'start', meeting_code: code, authorization: true, authorization_version: 'pt-BR-1' })
      const next: Capture = { tab: tab.id, code, state: 'active', started: Date.now(), count: 0,
        session_id: result.session_id, conversation_id: result.conversation_id, sequence: 0 }
      await chrome.storage.session.set({ capture: next })
      try { await chrome.tabs.sendMessage(tab.id, { kind: 'start', started: next.started }) }
      catch { await markInterrupted(tab.id); throw new Error('Não foi possível iniciar a captura nesta aba.') }
      return { capture: next }
    }
    if (!capture) throw new Error('Inicie uma captura.')
    if (!fromPopup && sender.tab?.id !== capture.tab) throw new Error('A sessão pertence a outra aba.')
    if (fromPopup && input.tab !== capture.tab) throw new Error('Abra a aba vinculada para controlar a captura.')
    const seq = capture.sequence + 1
    const event = { session_id: capture.session_id, conversation_id: capture.conversation_id, sequence: seq, event_id: crypto.randomUUID() }
    if (fromPopup && ['pause', 'resume', 'finish'].includes(input.kind)) {
      const state = input.kind === 'pause' ? 'paused' : input.kind === 'resume' ? 'active' : 'finished'
      if (state !== 'active') await chrome.tabs.sendMessage(capture.tab, { kind: 'stop', state }).catch(() => {})
      await post(token, { ...event, kind: 'transition', state }, true)
      if (state === 'finished') { await chrome.storage.session.remove('capture'); return {} }
      const next = { ...capture, sequence: seq, state }
      await chrome.storage.session.set({ capture: next })
      if (state === 'active') {
        try { await chrome.tabs.sendMessage(capture.tab, { kind: 'start', started: next.started }) }
        catch { await markInterrupted(capture.tab); throw new Error('A aba associada deixou de responder.') }
      }
      return { capture: next }
    }
    if (!fromPopup && input.kind === 'gap') { await markInterrupted(capture.tab); return {} }
    if (!fromPopup && input.kind === 'caption' && capture.state === 'active') {
      await post(token, { ...event, kind: 'caption', caption_id: input.captionId, text: input.text, speaker: input.speaker,
        elapsed_ms: input.elapsed }, true)
      const next = { ...capture, sequence: seq, count: capture.count + (input.fresh === true ? 1 : 0) }
      await chrome.storage.session.set({ capture: next })
      return { committed: true }
    }
    throw new Error('Evento incompatível com a sessão atual.')
  }).then(result => sendReply({ ok: true, ...result }), error => sendReply({ ok: false, error: error instanceof Error ? error.message : 'Falha na captura.' }))
  return true
})
