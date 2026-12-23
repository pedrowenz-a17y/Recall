import { FileAudio,FileText, Copy, Video, X, Ellipsis, ShieldCheck, NotebookPen } from 'lucide-react'
import { useRef, useState } from 'react'
import { Signal,useSignalMotion } from './signal'
import { lazy, Suspense } from 'react'
import type { Transcript } from './conversations'
import { QuickReview } from './quick-review'
const AudioDialog=lazy(()=>import('./audio-dialog').then(m=>({default:m.AudioDialog})))

export function WebCapture({ guest,onBatch,onTranscript,onSaveReview, onImport, onCreate, busy, quick, reviewNow, finishQuick }: {
  guest:boolean
  onSaveReview?:(value:Transcript)=>Promise<void>
  onBatch:(result:import("./audio-dialog").BatchResult)=>void
  reviewNow:()=>void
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
  const [review,setReview]=useState<Transcript>()
  const meetDialog = useRef<HTMLDialogElement>(null)
  return <>
    <div className="studio-head"><h1>Nova transcrição</h1><span title="O áudio é processado neste dispositivo"><ShieldCheck size={16}/>Áudio local</span></div>
    <p className="studio-sub">Grave uma conversa, importe um arquivo ou capture uma reunião.</p>
    <section className="console-hero" data-depth={motion.depth} data-background={motion.background}>
      <Signal paused={audioOpen || quick || !!review}/>
      <button className="start-session" disabled={busy} onClick={() => {setEntry('mic');setAudioOpen(true)}}>
        <i aria-hidden="true"/>
        <span>Iniciar gravação</span>
      </button>
    </section>
    <div className="source-tray" role="group" aria-label="Acesso rápido">
      <button className="secondary" disabled={busy} onClick={()=>{setEntry('file');setAudioOpen(true)}}><FileAudio size={19}/>Importar áudio ou vídeo</button>
      <button className="secondary" disabled={busy} onClick={()=>{setEntry('system');setAudioOpen(true)}}><Video size={19}/>Capturar reunião</button>
      <button className="secondary" disabled={busy} onClick={reviewNow} title="Revisão temporária, sem salvamento automático"><Copy size={18}/>Revisar e copiar</button>
      <button className="secondary more-input" disabled={busy} aria-label="Mais opções" title="Mais opções" popoverTarget="other-inputs"><Ellipsis size={21}/></button>
      <div id="other-inputs" popover="auto" className="input-popup" onClick={e=>e.currentTarget.hidePopover()}>
        <button onClick={onCreate}><NotebookPen size={17}/>Nova conversa</button>
        <button onClick={onImport}><FileText size={17}/>Importar texto</button>
        <button onClick={() => meetDialog.current?.showModal()}><Video size={17}/>Legendas do Meet</button>
      </div>
    </div>
    {guest&&<small className="session-note">Visitante · Exporte antes de sair ou recarregar. A lista é temporária.</small>}
    <details className="guide"><summary>Primeiros passos</summary>
      <p>Escolha o microfone ou um arquivo. O Recall usa Voxtral ou Whisper no dispositivo. O primeiro uso pode exigir um download. Revise os trechos e abra Relatórios para gerar o documento.</p>
    </details>
    {(audioOpen || quick) && <Suspense fallback={<small role="status">Preparando áudio…</small>}>
      <AudioDialog onBatch={onBatch} startFile={entry==='file'&&!quick} startMic={entry==='mic'&&!quick} quick={quick} onTranscript={(title,text,privateReview,media)=>{
        setAudioOpen(false);finishQuick()
        if (privateReview) setReview({title,text})
        else onTranscript(title,text,media)
      }} onClose={()=>{setAudioOpen(false);finishQuick()}}/>
    </Suspense>}
    {review!==undefined && <QuickReview initial={review} save={onSaveReview} close={()=>setReview(undefined)}/>}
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
