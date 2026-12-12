import { CalendarDays, ChevronRight, ListChecks } from 'lucide-react'
import type { Conversation } from './conversations'
import type { Meeting } from './organization'
import type { Task } from './plan'

export function Today<V>({now,today,meetings,due,open,calendar,board,partial}:{
  now:number; today:string; meetings:Meeting[]
  due:{task:Task;item:Conversation<V>;id:string}[]
  open:(item:Conversation<V>,plan?:boolean)=>void
  calendar:(day:string)=>void; board:()=>void
  partial:boolean
}) {
  const next=meetings.filter(m=>m.date>=today && new Date(m.date+'T'+m.time).getTime()+m.minutes*60000>now)
    .sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))[0]
  const when=next && (new Date(next.date+'T'+next.time).getTime()<=now ? 'Agora' :
    (next.date===today?'':next.date.slice(5).split('-').reverse().join('/')+' · ')+next.time)
  if(!next&&!due.length)return null
  return <section className="today" aria-label="Compromissos">
    <div className="today-grid">
      {next && <button className="secondary" onClick={()=>calendar(next.date)}>
        <CalendarDays size={19}/><span><small>Reunião · {when}</small>
        <strong>{next.title}</strong></span><ChevronRight size={15}/>
      </button>}
      {due.length>0&&<button className="secondary" onClick={()=>due.length===1?open(due[0].item,true):board()}>
        <ListChecks size={20}/><span><small>Para hoje</small>
        <strong>{due.length===1?due[0].task.label:due.length+' tarefas pendentes'}</strong></span><ChevronRight size={15}/>
      </button>}
    </div>
    {partial&&due.length>0&&<small>Prazos das conversas carregadas.</small>}
  </section>
}
