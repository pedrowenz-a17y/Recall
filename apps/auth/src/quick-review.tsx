import { useEffect, useRef, useState, type RefObject } from 'react'
import { PageGuide } from '../../shared/tour'
import { reviewTour } from './capture-tours'
import type { Transcript } from './conversations'
import { downloadFile } from './plan'
import { Copy, Download, LockKeyhole, Save } from 'lucide-react'

export function CopyText({area,text,primary=false}:{area:RefObject<HTMLTextAreaElement|null>;text:string;primary?:boolean}) {
  const [status,setStatus]=useState('')
  useEffect(()=>setStatus(''),[text])
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      if (area.current?.value===text) setStatus('Texto copiado')
    } catch {
      area.current?.focus()
      area.current?.select()
      setStatus('Texto selecionado. Use Copiar no dispositivo.')
    }
  }
  return <div className="copy-action">
    <button type="button" className={primary?'':'text-button'} disabled={!text.trim()} onClick={copy}><Copy size={16}/>Copiar texto</button>
    {status && <small role="status">{status}</small>}
  </div>
}

export function ReviewWarnings({area,text,reveal}:{
  area:RefObject<HTMLTextAreaElement|null>
  text:string
  reveal?:(start:number,end:number)=>void
}) {
  const marker='[Revisar áudio]'
  const count=text.split(marker).length-1
  if (!count) return null
  function next() {
    const field=area.current
    if (!field) return
    const index=text.indexOf(marker,field.selectionEnd)
    const start=index<0?text.indexOf(marker):index
    const end=start+marker.length
    if (reveal) return reveal(start,end)
    field.focus()
    field.setSelectionRange(end,end)
    field.setSelectionRange(start,end)
  }
  return <div className="review-warnings">
    <small role="status">{count===1?'1 trecho para conferir':count+' trechos para conferir'}</small>
    <button className="text-button" type="button" onClick={next}>Ir ao próximo trecho</button>
  </div>
}

// Keep edits in memory until the user explicitly chooses a destination.
export function QuickReview({initial,close,save}:{
  initial:Transcript
  close:()=>void
  save?:(value:Transcript)=>Promise<void>
}) {
  const ref=useRef<HTMLDialogElement>(null)
  const area=useRef<HTMLTextAreaElement>(null)
  const [text,setText]=useState(initial.text)
  const [title,setTitle]=useState(initial.title.slice(0,140))
  const [consent,setConsent]=useState(false)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [confirming,setConfirming]=useState(false)
  const valid=!!title.trim() && !!text.trim() && text.length<=100000
  useEffect(()=>{
    ref.current?.showModal()
    function warn(event:BeforeUnloadEvent) { event.preventDefault() }
    window.addEventListener('beforeunload',warn)
    return ()=>window.removeEventListener('beforeunload',warn)
  },[])
  function discard() {
    if (busy) return
    if (save) {setConfirming(true);return}
    if (window.confirm('Descartar definitivamente esta revisão? Sem uma cópia, você perderá o texto.')) close()
  }
  async function submit() {
    if (!save || busy || !valid || !consent) return
    setBusy(true)
    setError('')
    try {
      await save({title:title.trim(),text:text.trim()})
      close()
    } catch {
      setBusy(false)
      setError(navigator.onLine
        ? 'Não foi possível confirmar o salvamento. Baixe o TXT antes de sair e confira a conta.'
        : 'Sem conexão. Baixe o TXT ou tente salvar novamente quando a internet voltar.')
    }
  }
  return <dialog className="recorder quick-review" ref={ref} aria-labelledby="review-title"
    onCancel={e=>{e.preventDefault();if(confirming)setConfirming(false);else discard()}}>
    <div className="recorder-heading"><LockKeyhole className="dialog-icon"/><h2 id="review-title">{save?'Revisar conversa':'Revisar e copiar'}</h2></div>
    {confirming ? <>
      <p role="alert">Fechar sem salvar? Esta revisão será apagada do Recall e não poderá ser recuperada.</p>
      <div className="workspace-actions">
        <button autoFocus onClick={()=>setConfirming(false)}>Voltar para salvar</button>
        <button className="secondary" onClick={close}>Descartar definitivamente</button>
      </div>
    </> : <>
      {!busy && <PageGuide page={reviewTour}/>}
      <p>Revisão temporária. Confira o texto antes de sair. Não há rascunho automático.</p>
      {save && <label>Título<input maxLength={140} value={title} disabled={busy} autoComplete="off" onChange={e=>setTitle(e.target.value)}/></label>}
      <ReviewWarnings area={area} text={text}/>
      <textarea data-tour="review-text" aria-label="Texto para revisão" ref={area} value={text} autoComplete="off" spellCheck={false}
        autoCorrect="off" autoCapitalize="off" rows={9} readOnly={busy} onChange={e=>setText(e.target.value)}/>
      {save && <>
        {text.length>100000 && <p role="alert">Para salvar na conta, reduza o texto a 100 mil caracteres. O TXT inclui o texto inteiro.</p>}
        <label className="check"><input type="checkbox" checked={consent} disabled={busy} onChange={e=>setConsent(e.target.checked)}/>
          Tenho autorização para salvar o título e o texto na nuvem, sem o áudio.</label>
        {busy && <p role="status">Aguardando confirmação do Firebase. Mantenha esta aba aberta.</p>}
        {error && <p role="alert">{error}</p>}
      </>}
      <div className="workspace-actions" data-tour="review-actions">
        {save && <button disabled={busy || !consent || !valid} onClick={submit}><Save size={16}/>{busy?'Salvando…':'Salvar conversa'}</button>}
        <button className="secondary" disabled={!text.trim()} onClick={()=>downloadFile(title,text,'txt')}><Download size={16}/>Baixar TXT</button>
        <CopyText area={area} text={text} primary={!save}/>
      </div>
      <p className="privacy">Proteja o arquivo e a área de transferência. O dispositivo pode sincronizar essas cópias.</p>
      <button className="text-button" data-tour="review-discard" disabled={busy} onClick={discard}>Descartar e fechar</button>
    </>}
  </dialog>
}
