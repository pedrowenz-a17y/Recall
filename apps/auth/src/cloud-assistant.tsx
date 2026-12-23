import { PageGuide } from '../../shared/tour'
import { assistantTour } from './workspace-tours'
import {useEffect,useRef,useState} from 'react'
import {AudioLines,ArrowUp,Copy,Plus,Square,Trash2,X} from 'lucide-react'
import type { FirebaseApp } from 'firebase/app'
import {cloudAIError,generateFromTranscript,questionLimit} from './cloud-ai'
import {useBook,type Reference,type Turn} from './notebook'
import {findSources,validReference,cited,type Material} from './consultation'
import {downloadFile} from './plan'
import {highlights,passages} from './passages'
import {storage,read} from './personal'

function RichText({text}:{text:string}){
  // Text nodes only, including when the model produces HTML or a URL.
  return <div className="answer">{text.split('\n').map((line,i)=>{
    if(line.startsWith('>'))return <blockquote key={i}>{line.slice(1)}</blockquote>
    if(/^[-*] /.test(line))return <div key={i}>• {line.slice(2)}</div>
    if(/^\|.+\|$/.test(line))return <div className="cells" key={i}>{line.slice(1,-1).split('|').map((cell,j)=><span key={j}>{cell}</span>)}</div>
    return <div key={i}>{line.split('**').map((part,j)=>j%2?<strong key={j}>{part}</strong>:part)}</div>
  })}</div>
}
export function CloudAssistant({app,current,others,scope,visit,close,skills,prompt}:{
  app?:FirebaseApp;current:Material;others:Material[];scope:string;visit:(r:Reference)=>void;close:()=>void;skills:()=>void;prompt:string
}){
  const {book,patch}=useBook()
  const chats=book.chats.length?book.chats:[{name:'Nova consulta',turns:[]}]
  const chat=chats[0]
  const [query,ask]=useState(prompt)
  const [ids,pick]=useState<string[]>([])
  const [remote,cloud]=useState(false)
  const [allowed,authorize]=useState(false)
  const [running,set]=useState(false)
  const [draft,show]=useState('')
  const [feedback,say]=useState('')
  const [width,size]=useState(()=>Number(read(scope,'assistant-size'))||360)
  const active=useRef<AbortController|null>(null)
  const feed=useRef<HTMLDivElement>(null)
  const sources=[current,...others.filter(o=>ids.includes(o.id))]
  const keys=sources.map(s=>s.id).sort()
  const prior=chat.turns.filter(t=>t.sourceIds.join('|')===keys.join('|')&&t.refs.every(r=>validReference(sources,r))).slice(-3)
  useEffect(()=>()=>active.current?.abort(),[])
  useEffect(()=>{if(feed.current)feed.current.scrollTop=feed.current.scrollHeight},[chat.turns.length,draft])
  const consentScope=JSON.stringify(sources.map(s=>[s.id,s.title,s.text]))
  useEffect(()=>{authorize(false)},[consentScope,remote,chat.name])
  useEffect(()=>{ask(prompt);if(prompt&&app)cloud(true)},[prompt,app])
  function stop(){authorize(false);active.current?.abort();active.current=null;show('');set(false);say('Resposta interrompida.')}
  async function run(q:string){
    q=q.trim()
    if(!q||q.length>questionLimit||running||!current.text.trim())return
    if(chat.turns.length>=50){say('Abra um novo chat para continuar.');return}
    let refs=findSources(sources,q,prior.at(-1))
    let answer=''
    const ctrl=new AbortController()
    active.current=ctrl
    set(true);say('')
    try{
      if(remote){
        if(!app||!allowed||!navigator.onLine)throw Error('Confirme as fontes e a conexão.')
        if(!refs.length)refs=sources.flatMap(s=>highlights(passages(s.text)).map(p=>({id:s.id,title:s.title,start:p.start,body:p.body.slice(0,640),time:p.time})))
        if(!refs.length)throw Error('Nenhum trecho disponível para consulta.')
        const context=JSON.stringify({trechos:refs.map((r,i)=>({codigo:'R'+(i+1),fonte:r.title,texto:r.body})),
          historico:prior.map(t=>[t.question,t.answer.slice(0,800)])})
        answer=await generateFromTranscript(app,context,q,ctrl.signal,v=>{if(!ctrl.signal.aborted)show(v)})
        if(ctrl.signal.aborted)return
        refs=cited(answer,refs)
        answer=answer.replace(/\[R\d+\]/g,'').trim()
        if(!refs.length)answer='Sem citação verificável. Confira a fonte antes de usar.\n'+answer
      }else answer=refs.length?'Trechos encontrados na seleção':'Não encontrei uma correspondência. Tente uma palavra usada na conversa.'
      const turn:Turn={question:q,answer,engine:remote?'Gemini':'Busca local',refs,sourceIds:keys}
      patch({chats:[{name:chat.name==='Nova consulta'?q.slice(0,48):chat.name,turns:[...chat.turns,turn]},...chats.slice(1)]})
      ask('')
    }catch(e){if(!ctrl.signal.aborted)say(cloudAIError(e))}
    finally{if(active.current===ctrl){active.current=null;show('');set(false);authorize(false)}}
  }
  return <aside className="premium-dock" style={{'--chat-size':width+'px'} as React.CSSProperties} aria-label="Recall Assistant" aria-busy={running}>
    <header><AudioLines size={20}/><strong>Recall Assistant</strong>
      <button type="button" aria-label="Fechar assistente" className="text-button" onClick={close}><X size={17}/></button>
    </header>
    <div><PageGuide page={assistantTour}/></div>
    <details><summary data-tour="chat-source">Chats e fontes · {sources.length}</summary>
      <div className="row-tools">
        <select disabled={running} aria-label="Histórico de chats" value="0" onChange={e=>{
          const i=Number(e.target.value);patch({chats:[chats[i],...chats.filter((_,j)=>i!==j)]});pick([]);ask('')
        }}>{chats.map((c,i)=><option key={i} value={i}>{c.name}</option>)}</select>
        <button className="secondary" disabled={running||!chat.turns.length} onClick={()=>{pick([]);patch({chats:[{name:'Nova consulta',turns:[]},...chats]})}}><Plus size={14}/>Novo chat</button>
        <button className="secondary" disabled={running} onClick={()=>{const name=window.prompt('Nome do chat',chat.name)?.trim();if(name)patch({chats:[{...chat,name:name.slice(0,60)},...chats.slice(1)]})}}>Renomear</button>
        <button className="secondary" disabled={!chat.turns.length} onClick={()=>downloadFile(chat.name,chat.turns.map(t=>[t.question,t.engine,t.answer,...t.refs.map(r=>r.title+' '+r.time+' '+r.body)].join('\n')).join('\n\n'),'txt')}>Exportar chat</button>
        <button className="secondary" disabled={running} onClick={()=>{if(confirm('Excluir este chat local?'))patch({chats:chats.slice(1)})}}><Trash2 size={15}/>Excluir chat</button>
      </div>
      {others.map(o=><label key={o.id} className="check"><input type="checkbox" checked={ids.includes(o.id)} disabled={running||!ids.includes(o.id)&&ids.length>=3} onChange={e=>pick(e.target.checked?[...ids,o.id]:ids.filter(id=>id!==o.id))}/>{o.title}</label>)}
      <label className="chat-width">Largura<input type="range" min={310} max={510} value={width} onChange={e=>{size(+e.target.value);try{storage(scope).setItem('recall:'+scope+':assistant-size',e.target.value)}catch{}}}/></label>
    </details>
    <small>{sources.map(s=>s.title||'Sem título').join(' · ')}</small>
    <div className="premium-chat" ref={feed}>
      {!chat.turns.length&&<><h3>O que você quer rever?</h3><p>Encontre uma fala ou volte às decisões.</p></>}
      {chat.turns.map((turn,i)=><article key={i}><p className="asked">{turn.question}</p><small>{turn.engine}</small>
        <RichText text={turn.answer}/>
        {turn.refs.map((r,j)=><button className="quote" key={j} disabled={!validReference([current,...others],r)} onClick={()=>visit(r)}>
          <b>{r.title} · {r.time||'Trecho'}</b>{r.body}
        </button>)}
        <div className="row-tools"><button className="text-button" onClick={()=>void navigator.clipboard.writeText([turn.answer,...turn.refs.map(r=>r.title+' '+r.time+' '+r.body)].join('\n')).then(()=>say('Copiado.')).catch(()=>say('Cópia bloqueada.'))}><Copy size={14}/>Copiar</button>
        <button className="text-button" disabled={running||remote&&!allowed} onClick={()=>void run(turn.question)}>Gerar novamente</button></div>
      </article>)}
      {running&&<RichText text={draft||'Consultando…'}/>}
    </div>
    <div className="row-tools"><button className="secondary" onClick={()=>ask('Principais decisões')}>Decisões</button><button className="secondary" onClick={()=>ask('Resumo')}>Resumo</button><button className="secondary" onClick={skills}>Abrir Skills</button></div>
    {app?<label>Motor<select disabled={running} value={remote?'cloud':'local'} onChange={e=>cloud(e.target.value==='cloud')}><option value="local">Busca local</option><option value="cloud">Gemini</option></select></label>:<small>Busca local por palavras e regras · sem IA generativa</small>}
    {remote&&<label className="check"><input type="checkbox" checked={allowed} disabled={running} onChange={e=>authorize(e.target.checked)}/>Autorizo enviar ao Gemini a pergunta, trechos das fontes acima e até três trocas deste chat com essas fontes.</label>}
    <form onSubmit={e=>{e.preventDefault();void run(query)}}>
      <textarea data-tour="chat-question" aria-label="Pergunta ao Recall" placeholder="Pergunte sobre a transcrição…" rows={2} value={query} maxLength={questionLimit} disabled={running} onChange={e=>ask(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();e.currentTarget.form?.requestSubmit()}}}/>
      {running?<button type="button" onClick={stop} aria-label="Interromper resposta"><Square size={16}/></button>:<button type="submit" disabled={!current.text.trim()||!query.trim()||remote&&!allowed} aria-label="Enviar pergunta"><ArrowUp size={17}/></button>}
    </form>
    <small role="status">{feedback||'Histórico local por transcrição'}</small>
  </aside>
}
