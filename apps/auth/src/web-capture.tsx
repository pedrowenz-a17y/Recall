import { ArrowDownToLine, AudioLines, Plus, Video, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { Signal } from './signal'
import { lazy, Suspense } from 'react'
import { QuickReview } from './quick-review'
const AudioDialog=lazy(()=>import('./audio-dialog').then(m=>({default:m.AudioDialog})))

export function WebCapture({ onTranscript, onImport, onCreate, busy, quick, finishQuick }: {
  quick:boolean
  finishQuick:()=>void
  onCreate: () => void
  busy: boolean
  onTranscript: (title: string, text: string) => void
  onImport: () => void
}) {
  const [audioOpen, setAudioOpen] = useState(false)
  const [review,setReview]=useState<string>()
  const meetDialog = useRef<HTMLDialogElement>(null)
  return <>
    <section className="console-hero">
      <Signal paused={audioOpen || quick || !!review} dial/>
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
    {(audioOpen || quick) && <Suspense fallback={<small role="status">Preparando áudio…</small>}>
      <AudioDialog quick={quick} onTranscript={(title,text,privateReview)=>{
        setAudioOpen(false);finishQuick()
        if (privateReview) setReview(text)
        else onTranscript(title,text)
      }} onClose={()=>{setAudioOpen(false);finishQuick()}}/>
    </Suspense>}
    {review!==undefined && <QuickReview initial={review} close={()=>setReview(undefined)}/>}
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
