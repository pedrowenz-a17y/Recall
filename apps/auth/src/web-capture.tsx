import { FileAudio,ArrowDownToLine, Plus, Video, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { Signal,useSignalMotion } from './signal'
import { lazy, Suspense } from 'react'
import { QuickReview } from './quick-review'
const AudioDialog=lazy(()=>import('./audio-dialog').then(m=>({default:m.AudioDialog})))

export function WebCapture({ onTranscript, onImport, onCreate, busy, quick, finishQuick }: {
  quick:boolean
  finishQuick:()=>void
  onCreate: () => void
  busy: boolean
  onTranscript: (title: string, text: string,media?:import('./media').Media) => void
  onImport: () => void
}) {
  const [entry,setEntry]=useState('mic')
  const motion=useSignalMotion()
  const [audioOpen, setAudioOpen] = useState(false)
  const [review,setReview]=useState<string>()
  const meetDialog = useRef<HTMLDialogElement>(null)
  return <>
    <div className="studio-head"><h1>Nova transcrição</h1><span>Whisper local</span></div>
    <p className="studio-caption">Grave sua voz ou use um arquivo. O áudio fica neste dispositivo.</p>
    <section className="console-hero" data-depth={motion.depth} data-background={motion.background}>
      <Signal paused={audioOpen || quick || !!review}/>
      <button className="start-session" disabled={busy} onClick={() => {setEntry('mic');setAudioOpen(true)}}>
        <i aria-hidden="true"/>
        <span>Iniciar gravação</span>
      </button>
    </section>
    <div className="source-tray">
      <button className="secondary" disabled={busy} onClick={()=>{setEntry('file');setAudioOpen(true)}}><FileAudio size={19}/>Importar áudio ou vídeo</button>
      <button className="secondary" disabled={busy} onClick={()=>{setEntry('system');setAudioOpen(true)}}><Video size={19}/>Capturar reunião</button>
    </div>
    <div className="quick-grid" role="group" aria-label="Acesso rápido">
      <button className="secondary" disabled={busy} onClick={onCreate}><Plus size={18}/>Nova conversa</button>
      <button className="secondary" disabled={busy} onClick={onImport}><ArrowDownToLine size={18}/>Importar</button>
      <button className="secondary" disabled={busy} onClick={() => meetDialog.current?.showModal()}><Video size={18}/>Google Meet</button>
    </div>
    {(audioOpen || quick) && <Suspense fallback={<small role="status">Preparando áudio…</small>}>
      <AudioDialog startFile={entry==='file'&&!quick} startMic={entry==='mic'&&!quick} quick={quick} onTranscript={(title,text,privateReview,media)=>{
        setAudioOpen(false);finishQuick()
        if (privateReview) setReview(text)
        else onTranscript(title,text,media)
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
