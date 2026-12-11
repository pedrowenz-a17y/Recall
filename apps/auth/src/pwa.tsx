import { Download } from 'lucide-react'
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
  return 'Abra o menu do navegador e procure Instalar aplicativo ou Adicionar à tela inicial. Se a opção estiver indisponível, você pode continuar usando o Recall nesta aba.'
}
export function InstallApp() {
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
      else setMessage('Instalação cancelada. Você pode continuar pelo navegador.')
    } catch { setMessage(manualInstall()) }
    window.dispatchEvent(new Event('recall-install'))
  }
  return <>
    <button className="secondary install" title="Instalar aplicativo" aria-label="Instalar aplicativo" onClick={() => { setMessage(''); dialog.current?.showModal() }}>
      <Download size={16} aria-hidden="true"/><span>Instalar aplicativo</span>
    </button>
    <dialog ref={dialog} aria-labelledby="install-title">
      <img src="/icons/recall-192.png" width="48" height="48" alt="" />
      <h2 id="install-title">Instalar Recall AI</h2>
      <p>Abra o Recall pela tela inicial ou pelo menu de aplicativos, em uma janela própria.</p>
      {state.available ? <button onClick={() => void install()}>Instalar aplicativo</button> : <p>{manualInstall()}</p>}
      {message && <p role="status">{message}</p>}
      <div className="workspace-actions"><button className="secondary" onClick={() => dialog.current?.close()}>Continuar pelo navegador</button>
      <button className="text-button" onClick={() => dialog.current?.close()}>Agora não</button></div>
    </dialog>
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
