import { ArrowDownToLine, AudioLines, Plus, Video, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { Signal, MotionControl, useSignalMotion } from './signal'
import { AudioDialog } from './audio-dialog'

export function WebCapture({ onTranscript, onImport, onCreate, busy }: {
  onCreate: () => void
  busy: boolean
  onTranscript: (title: string, text: string) => void
  onImport: () => void
}) {
  const [audioOpen, setAudioOpen] = useState(false)
  const meetDialog = useRef<HTMLDialogElement>(null)
  const motion = useSignalMotion()
  return <>
    <section className="console-hero" data-paused={motion.paused}>
      <Signal paused={motion.paused || audioOpen} dial/>
      <MotionControl paused={motion.paused} onToggle={motion.toggle}/>
      <button className="record-action" disabled={busy} onClick={() => setAudioOpen(true)}>
        <span className="dial"><AudioLines size={37} strokeWidth={2.1}/></span>
        <span>Transcrever áudio</span>
      </button>
    </section>
    <div className="quick-grid" role="group" aria-label="Acesso rápido">
      <button className="secondary" disabled={busy} onClick={onCreate}><Plus size={18}/>Nova conversa</button>
      <button className="secondary" disabled={busy} onClick={onImport}><ArrowDownToLine size={18}/>Importar</button>
      <button className="secondary" disabled={busy} onClick={() => meetDialog.current?.showModal()}><Video size={18}/>Google Meet</button>
    </div>
    {audioOpen && <AudioDialog paused={motion.paused} onTranscript={onTranscript} onClose={() => setAudioOpen(false)}/>}
    <dialog ref={meetDialog} aria-labelledby="meet-title">
      <button className="secondary close" aria-label="Fechar" onClick={() => meetDialog.current?.close()}><X size={18}/></button>
      <Video className="dialog-icon"/>
      <h2 id="meet-title">Legendas do Meet</h2>
      <p>Extraia o ZIP. Em Extensões, ative o modo de desenvolvedor e escolha “Carregar sem compactação”.</p>
      <a href="/Recall-Meet.zip" download>Baixar extensão de legendas</a>
      <p>Ative as legendas e inicie a extensão com autorização. Ao terminar, clique em “Concluir e baixar”.</p>
      <button onClick={() => { meetDialog.current?.close(); onImport() }}>Importar legendas do Meet</button>
    </dialog>
  </>
}
