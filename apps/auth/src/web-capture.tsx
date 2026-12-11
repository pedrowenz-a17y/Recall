import { ArrowDownToLine, ArrowUpRight, AudioLines, FileText, Plus, Video, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { AudioDialog } from './audio-dialog'

export function WebCapture({ onTranscript, onImport, onCreate, busy }: {
  onCreate: () => void
  busy: boolean
  onTranscript: (title: string, text: string) => void
  onImport: () => void
}) {
  const [audioOpen, setAudioOpen] = useState(false)
  const meetDialog = useRef<HTMLDialogElement>(null)
  return <>
    <section className="classic-hero">
      <div className="sound-art" aria-hidden="true"/>
      <div className="hero-content">
        <h1>Suas conversas, <em>em palavras.</em></h1>
        <p>Transcreva o som do PC, seu microfone ou um arquivo. Revise o texto e guarde suas conversas.</p>
        <div className="workspace-actions">
          <button disabled={busy} onClick={() => setAudioOpen(true)}><AudioLines size={18}/> Transcrever áudio</button>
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
    {audioOpen && <AudioDialog onTranscript={onTranscript} onClose={() => setAudioOpen(false)}/>}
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
