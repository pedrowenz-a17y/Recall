import { ArrowDownToLine, ArrowUpRight, AudioLines, FileAudio, FileText, Plus, Video, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

export function WebCapture({ onTranscript, onImport, onCreate, busy }: {
  onCreate: () => void
  busy: boolean
  onTranscript: (title: string, text: string) => void
  onImport: () => void
}) {
  const audioDialog = useRef<HTMLDialogElement>(null)
  const meetDialog = useRef<HTMLDialogElement>(null)
  const [status, setStatus] = useState('')
  const [running, setRunning] = useState(false)
  const worker = useRef<Worker | null>(null)
  const generation = useRef(0)
  const file = useRef<HTMLInputElement>(null)
  function cancel() {
    generation.current++
    worker.current?.terminate()
    worker.current = null
  }
  useEffect(() => cancel, [])

  async function transcribe(audio: File) {
    cancel()
    const current = generation.current
    setRunning(true)
    setStatus('Lendo áudio…')
    try {
      if (audio.size > 64 * 1024 * 1024) throw new Error('Escolha um arquivo de até 64 MB.')
      const decoder = new AudioContext({ sampleRate: 16000 })
      let decoded: AudioBuffer
      try { decoded = await decoder.decodeAudioData(await audio.arrayBuffer()) }
      finally { await decoder.close() }
      if (current !== generation.current) return
      if (decoded.duration > 1800) throw new Error('Divida o áudio em trechos de até 30 minutos.')
      const mono = new Float32Array(decoded.length)
      for (let c = 0; c < decoded.numberOfChannels; c++) {
        const channel = decoded.getChannelData(c)
        for (let i = 0; i < mono.length; i++) mono[i] += channel[i] / decoded.numberOfChannels
      }
      const engine = new Worker('/whisper/transcribe-v1.js', { type: 'module' })
      worker.current = engine
      function finish(message: string) { cancel(); setRunning(false); setStatus(message) }
      engine.onerror = () => finish('Não foi possível iniciar o Whisper neste navegador.')
      engine.onmessage = ({data}) => {
        if (current !== generation.current) return
        if (data.status) { setStatus(data.status); return }
        if (data.error) { finish(data.error); return }
        const text = String(data.text ?? '').trim()
        if (!text || text.length > 100_000) { finish('Nenhuma fala reconhecida ou transcrição acima do limite. Tente um trecho menor.'); return }
        finish('')
        onTranscript(audio.name.replace(/\.[^.]+$/, '').slice(0,140) || 'Transcrição de áudio', text)
      }
      setStatus('Preparando o modelo Whisper…')
      engine.postMessage(mono, [mono.buffer])
    } catch (reason) {
      if (current !== generation.current) return
      cancel(); setRunning(false)
      setStatus(reason instanceof Error && !(reason instanceof DOMException) ? reason.message : 'Não foi possível ler este áudio. Tente um arquivo WAV ou MP3.')
    }
  }
  return <>
    <section className="classic-hero">
      <div className="sound-art" aria-hidden="true"/>
      <div className="hero-content">
        <h1>Suas conversas, <em>em palavras.</em></h1>
        <p>Transcreva áudios, revise anotações e encontre cada conversa em um só lugar.</p>
        <div className="workspace-actions">
          <button disabled={busy} onClick={() => audioDialog.current?.showModal()}><AudioLines size={18}/> Transcrever áudio</button>
          <button disabled={busy} className="secondary" onClick={onCreate}><Plus size={18}/> Nova conversa</button>
        </div>
      </div>
    </section>
    <section className="classic-quick" aria-labelledby="quick-title">
      <h2 id="quick-title">Acesso rápido</h2>
      <div className="quick-grid">
        <button className="secondary" disabled={busy} onClick={onCreate}>
          <FileText/><ArrowUpRight size={18}/><strong>Inserir texto</strong><small>Cole e organize uma conversa.</small>
        </button>
        <button className="secondary" disabled={busy} onClick={onImport}>
          <ArrowDownToLine/><ArrowUpRight size={18}/><strong>Importar transcrição</strong><small>Abra um arquivo de transcrição.</small>
        </button>
        <button className="secondary" disabled={busy} onClick={() => meetDialog.current?.showModal()}>
          <Video/><ArrowUpRight size={18}/><strong>Capturar no Google Meet</strong><small>Use as legendas da reunião.</small>
        </button>
      </div>
    </section>
    <dialog ref={audioDialog} aria-labelledby="audio-title" aria-busy={running} onCancel={e => { if (running) e.preventDefault() }}>
      <button className="secondary close" aria-label="Fechar" disabled={running} onClick={() => audioDialog.current?.close()}><X size={18}/></button>
      <AudioLines className="dialog-icon"/>
      <h2 id="audio-title">Transcrever áudio com Whisper</h2>
      <p>Escolha um áudio em português de até 30 minutos e 64 MB. O navegador baixa o modelo no primeiro uso e processa o áudio neste dispositivo.</p>
      <input ref={file} hidden type="file" accept="audio/*,.m4a,.wav,.mp3,.webm" onChange={e => {
        const audio = e.target.files?.[0]
        e.target.value = ''
        if (audio) void transcribe(audio)
      }}/>
      {running ? <button className="secondary" onClick={() => {
        cancel()
        setRunning(false)
        setStatus('Transcrição cancelada.')
      }}>Cancelar transcrição</button> :
      <button onClick={() => file.current?.click()}><FileAudio size={17}/> Escolher áudio</button>}
      {status && <p role="status">{status}</p>}
    </dialog>
    <dialog ref={meetDialog} aria-labelledby="meet-title">
      <button className="secondary close" aria-label="Fechar" onClick={() => meetDialog.current?.close()}><X size={18}/></button>
      <Video className="dialog-icon"/>
      <h2 id="meet-title">Capturar legendas do Google Meet</h2>
      <p>No Chrome ou Edge do computador, extraia a extensão. Na página de extensões, ative o modo de desenvolvedor e escolha “Carregar sem compactação”. Selecione a pasta extraída.</p>
      <a href="/Recall-Meet.zip" download>Baixar extensão de legendas</a>
      <p>Ative as legendas no Meet e clique no ícone da extensão. Com autorização dos participantes, inicie a captura. Antes de sair, clique em “Concluir e baixar”.</p>
      <button onClick={() => { meetDialog.current?.close(); onImport() }}>Importar legendas do Meet</button>
    </dialog>
  </>
}
