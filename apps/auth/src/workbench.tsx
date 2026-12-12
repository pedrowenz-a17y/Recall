import { Invite } from './invite'
import { storage, read } from './personal'
import { useEffect, useState } from 'react'
import { CalendarDays, Check, CircleCheck, Copy, Download, Plus, Printer, RotateCcw, Trash2 } from 'lucide-react'
import type { Passage } from './insights'
import { calendar, downloadFile, maxTasks, validTask, type Task } from './plan'

export function Planner({title, parts, tasks, change}: {
  title:string; parts:Passage[]; tasks:Task[]; change:(tasks:Task[])=>void
}) {
  const completed = tasks.filter(t => t.done).length
  const suggestions = [...new Set(parts.filter(p => p.action && p.body.length <= 500 && !/^(?:aprovamos|decidimos)\b/i.test(p.body)).map(p => p.body))]
    .filter(body => !tasks.some(t => t.label === body)).slice(0,5)
  function add(label = '') {
    change([...tasks, {label,owner:'',due:'',done:false}])
  }
  function edit(i:number, patch:Partial<Task>) {
    change(tasks.map((t,j) => j === i ? {...t,...patch} : t))
  }
  return <section className="planner">
    <div className="editor-tools">
      <strong>{completed} de {tasks.length} concluídas</strong>
      <button className="text-button" type="button" onClick={() => add()} disabled={tasks.length >= maxTasks}><Plus size={16}/>Nova tarefa</button>
    </div>
    <progress max={tasks.length || 1} value={completed} aria-label="Tarefas concluídas"/>
    {tasks.map((t,i) => <div className="task-row" key={i}>
      <input type="checkbox" aria-label={'Concluir tarefa '+(i+1)} checked={t.done} onChange={() => edit(i,{done:!t.done})}/>
      <textarea rows={1} className="task-name" autoFocus={!t.label} placeholder="O que fazer?" value={t.label} maxLength={500}
        aria-label={'Tarefa '+(i+1)} onChange={e => edit(i,{label:e.target.value.replace(/[\n\r]+/g,' ')})}/>
      <input placeholder="Responsável" value={t.owner} maxLength={64} aria-label={'Responsável '+(i+1)}
        onChange={e => edit(i,{owner:e.target.value.replaceAll('|','')})}/>
      <input type="date" min="0001-01-01" max="9999-12-31" aria-label={'Prazo '+(i+1)} value={t.due} onChange={e => edit(i,{due:e.target.value})}/>
      <button className="secondary" type="button" aria-label={'Remover tarefa '+(i+1)} onClick={() => change(tasks.filter((_,j) => i!==j))}><Trash2 size={15}/></button>
    </div>)}
    {tasks.some(t => t.due && !t.done && validTask(t)) && <button type="button" className="text-button"
      onClick={() => downloadFile(title + ' - Prazos',calendar(title,tasks),'ics')}><CalendarDays size={16}/>Baixar prazos pendentes (.ics)</button>}
    {suggestions.length > 0 && tasks.length < maxTasks && <div className="suggestions">
      <p>Da transcrição</p>
      {suggestions.map(body => <button type="button" key={body} className="secondary" onClick={() => add(body)}><Plus size={15}/>{body}</button>)}
    </div>}
    {tasks.length > 0 && <p className="tiny">Ao salvar, a lista vai junto com a conversa.</p>}
  </section>
}

function cardFor(p: Passage) {
  const word = p.terms.filter(term=> term.length >= 4).sort((a,b) => b.length-a.length)[0]
  if (!word || p.body.length > 460 || p.body.split(/\s+/).length < 4) return null
  const masked = p.body.replace(new RegExp('(?<![\\p{L}\\p{N}])'+word+'(?![\\p{L}\\p{N}])','giu'),'_____')
  return masked === p.body ? null : {masked,answer:p.body,word,time:p.time}
}
type Progress = Record<number,{step:number;due:number}>
const intervals = [1,3,7,14,30]
export function Study({parts,scope}:{parts:Passage[];scope:string}) {
  const [deck,setDeck]=useState('')
  useEffect(()=>{
    const bytes=new TextEncoder().encode(JSON.stringify(parts.map(p=>p.body)))
    crypto.subtle.digest('SHA-256',bytes).then(hash=>setDeck('deck:'+Array.from(new Uint8Array(hash)).join('.'))).catch(()=>setDeck('temporary'))
  },[parts])
  return deck ? <Review parts={parts} scope={scope} deck={deck}/> : <p>Preparando cartões…</p>
}
function Review({parts,scope,deck}:{parts:Passage[];scope:string;deck:string}) {
  const [cards] = useState(() => {
    const seen = new Set<string>()
    const deck = []
    for(const p of parts) {
      const card = cardFor(p)
      if (!card || seen.has(card.word)) continue
      deck.push(card)
      seen.add(card.word)
      if (deck.length === 30) break
    }
    return deck
  })
  const [progress,setProgress]=useState<Progress>(()=>{
    const data=read(scope,deck)
    if (!data || typeof data!=='object' || Object.values<Progress[number]>(data).some(v=>
      !Number.isInteger(v?.step) || v.step<1 || v.step>intervals.length || !Number.isFinite(v.due) || v.due>Date.now()+32*86400000)) return {}
    return data
  })
  const [failed,setFailed]=useState(deck==='temporary')
  const [queue,setQueue] = useState(()=>cards.filter((_,i)=>!(progress[i]?.due>Date.now())))
  const next=Math.min(...Object.values(progress).map(p=>p.due))
  const [show,setShow] = useState(false)
  const current = queue[0]
  const days=intervals[Math.min(progress[cards.indexOf(current)]?.step??0,intervals.length-1)]
  function rate(again:boolean) {
    const i=cards.indexOf(current)
    const updated={...progress}
    if(again) delete updated[i]
    else {
      const step=Math.min((updated[i]?.step??0)+1,intervals.length)
      updated[i]={step,due:Date.now()+intervals[step-1]*86400000}
    }
    setProgress(updated)
    try { if(deck!=='temporary') storage(scope).setItem('recall:'+scope+':'+deck,JSON.stringify(updated)) }
    catch { setFailed(true) }
    setQueue(again ? [...queue.slice(1),current] : queue.slice(1))
    setShow(false)
  }
  if (!cards.length) return <p>Use frases de 4 palavras ou mais para montar os cartões.</p>
  return <section className="study">
    <div className="editor-tools">
      <strong>{cards.length - queue.length} de {cards.length} revisados</strong>
      <button type="button" className="text-button" onClick={() => { setShow(false); setQueue(cards) }}><RotateCcw size={15}/>Recomeçar</button>
    </div>
    {failed && <small>Progresso temporário</small>}
    {Number.isFinite(next) && <small>Próxima revisão · {new Date(next).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})}</small>}
    <progress max={cards.length} value={cards.length-queue.length} aria-label="Cartões revisados"/>
    {current ? <>
      <button className="secondary flash" type="button" key={current.word + show} onClick={() => setShow(!show)}>
        <small>{show ? 'Resposta' : 'Complete a frase'} {current.time && ' · ' + current.time}</small>
        <strong>{show ? current.answer : current.masked}</strong>
        <span>{show ? 'Ocultar resposta' : 'Ver resposta'}</span>
      </button>
      {show && <div className="workspace-actions"><div><button type="button" className="secondary" aria-describedby="again-time" onClick={() => rate(true)}>Rever depois</button>
        <small id="again-time">Nesta sessão</small></div>
        <div><button type="button" aria-describedby="next-time" onClick={() => rate(false)}><Check size={17}/>Lembrei</button>
        <small id="next-time">{days===1?'Amanhã':'Em '+days+' dias'}</small></div></div>}
    </> : <h2 role="status"><CircleCheck/> Revisão concluída</h2>}
  </section>
}

export function Report({title, tasks, parts, summary}: {
  title:string; tasks:Task[]; parts:Passage[]; summary:Passage[]
}) {
  const [format,setFormat] = useState('Ata')
  const [message,setMessage] = useState('')
  const name = title.trim() || 'Conversa'
  const bullets = summary.map(p => '• ' + p.body).join('\n')
  const active = tasks.filter(t => !t.done && validTask(t))
  const actions = active.map(t => '• ' + [t.label,t.owner,t.due.split('-').reverse().join('/')].filter(Boolean).join(' — ')).join('\n')
  const next = actions ? '\n\nPróximos passos\n' + actions : ''
  const questions = parts.filter(p=>p.body.endsWith('?')).slice(0,6).map(p=>'• '+p.body).join('\n')
  const content = format === 'E-mail' ? 'Assunto: ' + name + '\n\nOlá, pessoal!\n\nSegue o resumo da nossa conversa.\n\n' + bullets + next + '\n\nSe algo ficou faltando, me avisem.'
    : format === 'Ata' ? name + '\n\nPontos principais\n' + bullets + next + (questions ? '\n\nPerguntas levantadas\n' + questions : '')
    : name + '\n\n' + [...summary.map(p => '- ' + p.body),...tasks.filter(validTask).map(t => '- [' + (t.done ? 'x' : ' ') + '] ' + [t.label,t.owner,t.due].filter(Boolean).join(' · '))].join('\n')
  async function copy() {
    try { await navigator.clipboard.writeText(content); setMessage('Copiado') }
    catch { setMessage('Selecione o texto para copiar.') }
  }
  return <section className="report">
    <div className="switcher">{['Ata','E-mail','Markdown'].map(label => <button key={label} type="button"
      className="secondary" aria-pressed={format === label} onClick={() => {setFormat(label);setMessage('')}}>{label}</button>)}</div>
    <article>{format === 'Ata' ? <>
      <b>{name}</b><h3>Pontos principais</h3><p>{bullets}</p>
      {actions && <><h3>Próximos passos</h3><p>{actions}</p></>}
      {questions && <><h3>Perguntas levantadas</h3><p>{questions}</p></>}
    </> : content}</article>
    {format==="Ata" && <Invite content={content}/>}
    <div className="workspace-actions">
      <button type="button" className="secondary" onClick={() => void copy()}><Copy size={16}/>Copiar</button>
      <button type="button" className="secondary" onClick={() => downloadFile(name+' - '+format,content,format==='Markdown'?'md':'txt')}><Download size={16}/>Baixar</button>
      <button type="button" className="secondary" onClick={() => window.print()}><Printer size={16}/>Imprimir / PDF</button>
      <span role="status">{message}</span>
    </div>
  </section>
}
