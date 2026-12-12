import type { FirebaseApp } from 'firebase/app'
import { Sparkles } from 'lucide-react'
import { useEffect,useRef,useState, type FormEvent } from 'react'
import { cloudAIConfigured, cloudAIError, generateFromTranscript, questionLimit } from './cloud-ai'

export function CloudAssistant({ app, transcript }: { app: FirebaseApp; transcript: string }) {
  const [question, setQuestion] = useState('')
  const [pending, setPending] = useState(false)
  const [result, setResult] = useState<{ source: string; heading: string; text: string }>()
  const [error, setError] = useState('')
  const controller=useRef<AbortController|undefined>(undefined)
  const [recent,keep]=useState<{q?:string;text:string}[]>([])
  const [consent,authorize]=useState(false)
  const [feedback,notify]=useState('')
  useEffect(()=>{
    keep([]);setResult(undefined);authorize(false);setError('');notify('')
    return ()=>controller.current?.abort()
  },[transcript])
  const available = consent && cloudAIConfigured && Boolean(transcript.trim())

  async function run(query?: string) {
    if (!available || pending) return
    setPending(true)
    setResult(undefined)
    setError('')
    try {
      const ctrl=new AbortController()
      controller.current=ctrl
      notify('')
      const text = await generateFromTranscript(app, transcript, query,ctrl.signal,value=>{
        if(!ctrl.signal.aborted)setResult({source:transcript,heading:query?'Resposta':'Resumo',text:value})
      })
      if(ctrl.signal.aborted)return
      keep(prev=>[{q:query,text},...prev].slice(0,8))
      setResult({ source: transcript, heading: query ? 'Resposta' : 'Resumo', text })
    } catch (reason) { if(!controller.current?.signal.aborted)setError(cloudAIError(reason)) }
    finally { setPending(false) }
  }

  function ask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (question.trim()) void run(question)
  }

  return <section className="cloud-assistant" aria-busy={pending} aria-labelledby="cloud-assistant-title">
    <div className="cloud-assistant-title">
      <Sparkles size={20} aria-hidden="true" />
      <h2 id="cloud-assistant-title">IA na nuvem</h2>
    </div>
    {cloudAIConfigured ? <>
      <label className="check"><input type="checkbox" checked={consent} disabled={pending} onChange={e=>authorize(e.target.checked)}/>Autorizo enviar o texto desta conversa ao Gemini.</label>
      <form onSubmit={ask}>
        <label>Pergunta sobre a transcrição
          <textarea rows={2} maxLength={questionLimit} value={question} disabled={!available || pending}
            onChange={event => setQuestion(event.target.value)} />
        </label>
        <div className="workspace-actions">
          <button type="submit" disabled={!available || pending || !question.trim()}>Perguntar à IA</button>
          <button className="secondary" type="button" disabled={!available || pending} onClick={() => void run()}>
            Gerar resumo
          </button>
        </div>
      </form>
       {pending && <button type="button" onClick={()=>{controller.current?.abort();notify('Resposta interrompida.')}}>Interromper resposta</button>}
      {recent.length>0&&<details><summary>Histórico desta revisão</summary>{recent.map((r,i)=><div key={i}>
        <strong>{r.q||'Resumo'}</strong><p>{r.text}</p>
        <button type="button" disabled={!available||pending} onClick={()=>void run(r.q)}>Gerar novamente</button>
      </div>)}</details>}<small role="status">{feedback}</small>
      {error && <p role="alert">{error}</p>}
      {result && result.source === transcript && <div className="cloud-answer" role="status">
        <h3>{result.heading}</h3>
        <p>{result.text}</p><button type="button" onClick={()=>void navigator.clipboard.writeText(result.text).then(()=>notify('Resposta copiada.')).catch(()=>notify('Cópia bloqueada.'))}>Copiar resposta</button>
      </div>}
    </> : <p role="status">A IA na nuvem aguarda ativação no projeto do Recall.</p>}
  </section>
}
