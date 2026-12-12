import { Copy, CalendarDays, ChevronRight, ListChecks, MessageSquare, Timer } from 'lucide-react'
import type { Conversation } from './conversations'
import type { Meeting } from './organization'
import type { Task } from './plan'

export function Today<V>({now,today,meetings,latest,due,open,calendar,focus,board,search,loading,partial,review}:{
  now:number; today:string; meetings:Meeting[]; latest?:Conversation<V>
  due:{task:Task;item:Conversation<V>;id:string}[]
  open:(item:Conversation<V>,plan?:boolean)=>void
  calendar:(day:string)=>void; focus:()=>void; board:()=>void; search:()=>void
  loading:boolean;partial:boolean;review:()=>void
}) {
  const next=meetings.filter(m=>m.date>=today && new Date(m.date+'T'+m.time).getTime()+m.minutes*60000>now)
    .sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))[0]
  const when=next && (new Date(next.date+'T'+next.time).getTime()<=now ? 'Agora' :
    (next.date===today?'':next.date.slice(5).split('-').reverse().join('/')+' · ')+next.time)
  return <section className="today" aria-labelledby="today-title">
    <div className="today-top">
      <h2 id="today-title">Hoje</h2>
      <time dateTime={today}>{new Date(now).toLocaleDateString('pt-BR',{weekday:'short',day:'numeric',month:'short'})}</time>
      <button className="text-button" onClick={focus}><Timer size={15}/>Modo foco</button>
    </div>
    <div className="today-grid">
      {next ? <button className="secondary" onClick={()=>calendar(next.date)}>
        <CalendarDays size={19}/><span><small>Reunião · {when}</small>
        <strong>{next.title}</strong></span><ChevronRight size={15}/>
      </button> : <button className="secondary" onClick={review}>
        <Copy size={18}/><span><small>Áudio sem histórico</small>
        <strong>Revisar e copiar</strong></span><ChevronRight size={15}/>
      </button>}
      <button className="secondary" onClick={()=>due.length===1?open(due[0].item,true):board()}>
        <ListChecks size={20}/><span><small>Prazos de hoje{due.length>0?' · '+due.length:''}</small>
        <strong>{due.length ? due[0].task.label : loading?'Carregando…':partial?'Consultar Kanban':'Ver Kanban'}</strong></span><ChevronRight size={15}/>
      </button>
      <button className="secondary" aria-label={latest?'Retomar última conversa':undefined} aria-describedby={latest?'last-title':undefined}
        onClick={()=>latest?open(latest):search()}>
        <MessageSquare size={18}/><span><small>{latest?'Última conversa':'Busca global'}</small>
        <strong id="last-title">{latest?.title ?? (loading?'Carregando…':'Explorar comandos')}</strong></span><ChevronRight size={15}/>
      </button>
    </div>
    {due.length>1 && <div className="today-due">{due.map(c=><button className="text-button" key={c.id} onClick={()=>open(c.item,true)}>
      {c.task.label}<small>{c.item.title}</small></button>)}</div>}
    {partial && <small>Prazos das conversas carregadas. Carregue mais no Kanban.</small>}
  </section>
}
