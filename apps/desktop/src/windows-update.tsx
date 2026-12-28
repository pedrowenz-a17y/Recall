import { Channel, invoke } from '@tauri-apps/api/core'
import { Download, RefreshCw, RotateCw } from 'lucide-react'
import { useState } from 'react'
import { errorText } from './api'

type Release = { current: string, available: string | null, ready: boolean }

export function WindowsUpdate() {
  const [release, setRelease] = useState<Release>()
  const [phase, setPhase] = useState<'idle'|'checking'|'downloading'|'installing'>('idle')
  const [percent, setPercent] = useState(0)
  const [error, setError] = useState('')
  const busy = phase !== 'idle'

  async function update() {
    if (busy) return
    setError('')
    const version = release?.available
    try {
      if (!version) {
        setPhase('checking')
        setRelease(await invoke<Release>('check_update'))
      } else if (!release.ready) {
        setPhase('downloading')
        setPercent(0)
        const progress = new Channel<number>(setPercent)
        await invoke('download_update', {version, progress})
        setRelease({...release, ready: true})
      } else {
        setPhase('installing')
        await invoke('install_update', {version})
      }
    } catch (reason) {
      setError(errorText(reason))
      if (!release?.ready) setRelease(undefined)
    } finally { setPhase('idle') }
  }

  return <section aria-label="Atualizações do Recall" className="settings-row windows-update">
    <div aria-live="polite">
      <strong>{release ? 'Recall ' + release.current : 'Recall para Windows'}</strong>
      <p>{phase === 'downloading' ? (percent === 99 ? 'Conferindo o pacote…' : 'Baixando atualização…')
        : release?.ready ? 'Atualização verificada. Salve seu trabalho e encerre as consultas antes de reiniciar o Recall.'
        : release?.available ? 'Versão ' + release.available + ' disponível. O download inclui o Whisper e o Ollama.'
        : release ? 'Você está usando a versão mais recente.' : 'Atualize o aplicativo neste computador.'}</p>
    </div>
    <button className={'button small ' + (release?.available ? 'primary' : 'secondary')} disabled={busy} onClick={update}>
      {release?.ready ? <RotateCw size={15}/> : release?.available ? <Download size={15}/> : <RefreshCw size={15}/>}
      {phase === 'checking' ? 'Verificando…' : phase === 'installing' ? 'Reiniciando…'
        : phase === 'downloading' ? percent + '%' : release?.ready ? 'Atualizar e reiniciar'
        : release?.available ? 'Baixar atualização' : 'Verificar atualizações'}
    </button>
    {error && <p className="form-error" role="alert">{error}</p>}
  </section>
}
