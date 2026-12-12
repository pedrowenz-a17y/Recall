import { useEffect, useRef, useState, type RefObject } from 'react'
import { Copy, LockKeyhole } from 'lucide-react'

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

// Keep the one-off transcript outside Conversations, draft recovery, study and cloud tools.
export function QuickReview({initial,close}:{initial:string;close:()=>void}) {
  const ref=useRef<HTMLDialogElement>(null)
  const area=useRef<HTMLTextAreaElement>(null)
  const [text,setText]=useState(initial)
  useEffect(()=>{
    ref.current?.showModal()
    function warn(event:BeforeUnloadEvent) { event.preventDefault() }
    window.addEventListener('beforeunload',warn)
    return ()=>window.removeEventListener('beforeunload',warn)
  },[])
  function discard() {
    if (text.trim() && !window.confirm('Descartar o texto desta revisão? O conteúdo copiado permanece na área de transferência.')) return
    ref.current?.close()
    close()
  }
  return <dialog className="recorder quick-review" ref={ref} aria-labelledby="review-title"
    onCancel={e=>{e.preventDefault();discard()}}>
    <div className="recorder-heading"><LockKeyhole className="dialog-icon"/><h2 id="review-title">Revisar e copiar</h2></div>
    <p>Sem histórico ou rascunho no Recall. Confira o texto antes de copiar.</p>
    <textarea aria-label="Texto para revisão" ref={area} value={text} autoComplete="off" spellCheck={false}
      autoCorrect="off" autoCapitalize="off" rows={12} onChange={e=>setText(e.target.value)}/>
    <div className="workspace-actions"><CopyText area={area} text={text} primary/>
      <button className="secondary" onClick={discard}>Descartar e fechar</button></div>
    <p className="privacy">O sistema pode guardar ou sincronizar o que você copiar.</p>
  </dialog>
}
