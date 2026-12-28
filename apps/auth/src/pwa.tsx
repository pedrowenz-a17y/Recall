import { createPortal } from 'react-dom'
import { Download, MonitorDown, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

type InstallEvent = Event & {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}
let promptEvent: InstallEvent | undefined
let installed = matchMedia('(display-mode: standalone)').matches || Boolean((navigator as Navigator & {standalone?: boolean}).standalone)
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault()
  promptEvent = event as InstallEvent
  window.dispatchEvent(new Event('recall-install'))
})
window.addEventListener('appinstalled', () => {
  installed = true
  promptEvent = undefined
  window.dispatchEvent(new Event('recall-install'))
})
function manualInstall() {
  if (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
    return 'No Safari, toque em Compartilhar, escolha Adicionar à Tela de Início e confirme em Adicionar.'
  }
  if (/Safari/.test(navigator.userAgent) && !/Chrom/.test(navigator.userAgent)) return 'No Safari do Mac, abra Arquivo e escolha Adicionar ao Dock, quando disponível.'
  return 'Abra o menu do navegador e procure Instalar aplicativo ou Adicionar à tela inicial. '
}
export function InstallApp({beforeOpen}:{beforeOpen?:()=>void}) {
  const [state, refresh] = useState({ installed, available: !!promptEvent })
  const [message, setMessage] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const mode = matchMedia('(display-mode: standalone)')
    const sync = () => refresh({ installed: installed || mode.matches, available: !!promptEvent })
    window.addEventListener('recall-install', sync)
    mode.addEventListener('change', sync)
    sync()
    return () => { window.removeEventListener('recall-install', sync); mode.removeEventListener('change', sync) }
  }, [])
  if (state.installed) return null
  async function install() {
    const event = promptEvent
    if (!event) { setMessage(manualInstall()); return }
    promptEvent = undefined
    try {
      await event.prompt()
      const { outcome } = await event.userChoice
      if (outcome === 'accepted') dialog.current?.close()
      else setMessage('Instalação cancelada.')
    } catch { setMessage(manualInstall()) }
    window.dispatchEvent(new Event('recall-install'))
  }
  return <>
    <button className="secondary install" title="Instalar aplicativo" aria-label="Instalar aplicativo" onClick={() => { beforeOpen?.(); setMessage(''); dialog.current?.showModal() }}>
      <Download size={16} aria-hidden="true"/><span>Instalar aplicativo</span>
    </button>
    {createPortal(<dialog ref={dialog} className="install-choices" aria-labelledby="install-title">
      <img src="/icons/recall-mark-192.png" width="48" height="48" alt="" />
      <h2 id="install-title">Instalar Recall</h2>
      <button className="secondary close" aria-label="Agora não" onClick={()=>dialog.current?.close()}><X size={18}/></button>
      {!/iPad|iPhone|iPod|Android/.test(navigator.userAgent)&&!(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)&&<>
      <a className="exe-download" href="https://github.com/pedrowenz-a17y/Recall/releases/download/v0.6.10/Recall-AI-Setup-Windows-x64.exe">
        <MonitorDown size={20}/> Baixar para Windows x64 <span>.exe</span>
      </a>
      <p>Inclui Whisper Large v3 Turbo e Ollama. O Windows pode avisar que o instalador não tem assinatura digital.</p>
      <h3>Aplicativo web</h3>
      </>}
      {state.available ? <button className="secondary" onClick={() => void install()}>Instalar aplicativo</button> : <p>{manualInstall()}</p>}
      {message && <p role="status">{message}</p>}
      <button className="text-button" onClick={() => dialog.current?.close()}>Continuar pelo navegador</button>
    </dialog>,document.body)}
  </>
}
export function ReleaseNotice({ enabled = true }: { enabled?: boolean }) {
  const [waiting, setWaiting] = useState<ServiceWorker>()
  const [warning, setWarning] = useState('')
  const apply = useRef(false)
  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
    let active = true
    let registration: ServiceWorkerRegistration | undefined
    function inspect() {
      if (active && registration?.waiting && navigator.serviceWorker.controller) setWaiting(registration.waiting)
    }
    function found() { registration?.installing?.addEventListener('statechange', inspect) }
    function check() { if (document.visibilityState === 'visible') void registration?.update().catch(() => {}) }
    function changed() { if (apply.current) location.reload() }
    function message(event: MessageEvent) {
      if (event.data === 'close-other-tabs') { apply.current = false; setWarning('Feche as outras janelas do Recall antes de atualizar.') }
    }
    void navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then(reg => {
      if (!active) return
      registration = reg
      reg.addEventListener('updatefound', found)
      found()
      inspect()
    }).catch(() => {})
    const edit = (event: Event) => { if (event.target instanceof Element) event.target.closest('form')?.setAttribute('data-edited', '') }
    document.addEventListener('input', edit)
    navigator.serviceWorker.addEventListener('controllerchange', changed)
    navigator.serviceWorker.addEventListener('message', message)
    document.addEventListener('visibilitychange', check)
    return () => {
      active = false
      document.removeEventListener('input', edit)
      registration?.removeEventListener('updatefound', found)
      document.removeEventListener('visibilitychange', check)
      navigator.serviceWorker.removeEventListener('controllerchange', changed)
      navigator.serviceWorker.removeEventListener('message', message)
    }
  }, [])
  if (!waiting || !enabled) return null
  return <aside className="release-notice"><strong>Nova versão disponível</strong><p>Atualize o aplicativo para acessar as últimas melhorias.</p>
    <button onClick={() => {
      if (document.querySelector('form:focus-within, form[data-edited], form.conversation-editor, [aria-busy="true"], dialog[open]')) { setWarning('Conclua a edição ou a operação atual antes de atualizar.'); return }
      apply.current = true
      waiting.postMessage('apply-update')
    }}>Atualizar agora</button> <button className="secondary" onClick={() => setWaiting(undefined)}>Mais tarde</button>
    {warning && <p role="status">{warning}</p>}
  </aside>
}
export function useOnline() {
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const sync = () => setOnline(navigator.onLine)
    window.addEventListener('online', sync)
    window.addEventListener('offline', sync)
    return () => { window.removeEventListener('online', sync); window.removeEventListener('offline', sync) }
  }, [])
  return online
}
