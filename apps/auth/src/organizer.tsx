import type { OrganizerData as Data, Clock, Meeting, Session, FolderItem } from './organization'
import { useEffect, useMemo, useRef, useState } from 'react'
import { CalendarDays, ChartColumn, Columns3, Folder, Search, Timer, X, ChevronLeft, ChevronRight, Trash2 } from 'lucide-react'
import { createPortal } from 'react-dom'
import { Palette, searchKey as key, snippet, type Result } from './search'
import { Today } from './today'
import { read, storage } from './personal'
import { separatePlan, withPlan } from './plan'
import type { Conversation } from './conversations'
import './organizer.css'

const tabs = [
  ['calendar','Calendário',CalendarDays], ['focus','Foco',Timer], ['board','Kanban',Columns3],
  ['folders','Pastas',Folder], ['search','Busca global',Search], ['week','Semana',ChartColumn],
] as const
export type Panel = typeof tabs[number][0]
function timer(minutes:number):Clock { return {minutes,remaining:minutes*60,end:0} }
function load(scope:string):Data {
  const d=read(scope,'organizer-v1')
  const empty={meetings:[],folders:[],assignments:{},active:[],sessions:[],clock:timer(25)}
  if (!d || !Array.isArray(d.meetings) || !Array.isArray(d.folders) || !Array.isArray(d.active) ||
      !Array.isArray(d.sessions) || !d.assignments || !Number.isFinite(d.clock?.end) ||
      !Number.isFinite(d.clock.remaining) || !Number.isFinite(d.clock.minutes)) return empty
  if (d.meetings.some((m:Meeting)=>typeof m?.title!=='string'||typeof m.date!=='string'||typeof m.time!=='string'|| !Number.isFinite(m.minutes)) ||
      d.folders.some((f:FolderItem)=>typeof f?.title!=='string'||typeof f.id!=='string') ||
      d.sessions.some((s:Session)=>typeof s?.date!=='string'||!Number.isFinite(s.minutes))) return empty
  return d
}
function day(date:Date) {
  return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-')
}
function shift(date:Date,n:number) {
  return new Date(date.getFullYear(),date.getMonth(),date.getDate()+n,12)
}
function minute(time:string) {
  const [h,m]=time.split(':').map(Number)
  return h*60+m
}
function overlaps(a:Meeting,b:Meeting) {
  return a.date===b.date && minute(a.time)<minute(b.time)+b.minutes && minute(b.time)<minute(a.time)+a.minutes
}

export function Organizer<V>({panel,setPanel,scope,items,marks,open,save,editing,loading,connectionError,todayHost,hide,loadMore,paging,review}:{
  review:()=>void
  todayHost:HTMLElement|null
  hide:boolean
  loadMore?:()=>void
  paging?:boolean
  panel?:Panel
  setPanel:(value?:Panel)=>void
  scope:string
  items:Conversation<V>[]
  marks:Record<string,{tags:string[]}>
  open:(item:Conversation<V>,tasks:boolean,match?:string)=>boolean
  save:(item:Conversation<V>,text:string)=>Promise<void>
  editing?:string
  loading:boolean
  connectionError:string
}) {
  const ref=useRef<HTMLDialogElement>(null)
  const [data,setData]=useState(()=>load(scope))
  const [failure,setFailure]=useState(false)
  const [now,setNow]=useState(Date.now)
  const [message,setMessage]=useState('')
  const [writing,setWriting]=useState(false)
  const [date,setDate]=useState(()=>day(new Date()))
  const [offset,setOffset]=useState(0)
  const [query,setQuery]=useState('')
  const [folder,setFolder]=useState('')
  const [unfiled,setUnfiled]=useState(false)
  const [notice,setNotice]=useState('')
  const {meetings,folders,assignments,sessions,clock}=data
  const today=day(new Date(now))
  const remaining=clock.end ? Math.max(0,Math.ceil((clock.end-now)/1000)) : clock.remaining
  function update(patch:Partial<Data>) { setData(previous=>({...previous,...patch})) }
  const storedKey='recall:'+scope+':organizer-v1'
  const lastSaved=useRef(data)
  useEffect(()=>{
    function refresh(event:Event) {
      if (event instanceof StorageEvent && event.key!==storedKey && event.key!==null) return
      const latest=load(scope)
      lastSaved.current=latest
      setData(latest)
    }
    window.addEventListener('storage',refresh)
    window.addEventListener('recall-restored',refresh)
    return ()=>{
      window.removeEventListener('storage',refresh)
      window.removeEventListener('recall-restored',refresh)
    }
  },[scope,storedKey])
  useEffect(()=>{
    if (lastSaved.current===data) return
    try {
      storage(scope).setItem(storedKey,JSON.stringify(data))
      window.dispatchEvent(new Event('recall-organized'))
      lastSaved.current=data
      setFailure(false)
    } catch { setFailure(true) }
  },[data,scope,storedKey])
  useEffect(()=>{
    if (!panel && !clock.end && !todayHost) return
    setNow(Date.now())
    const tick=window.setInterval(()=>setNow(Date.now()),clock.end?500:30000)
    return ()=>clearInterval(tick)
  },[clock.end,panel,todayHost])
  useEffect(()=>{
    if (!clock.end || remaining>0) return
    const finished={date:day(new Date(clock.end)),minutes:clock.minutes}
    setData(previous=>previous.clock.end===clock.end ? {...previous,clock:timer(clock.minutes),sessions:[...previous.sessions,finished]} : previous)
    setNotice('Foco concluído · '+clock.minutes+' min')
  },[clock,remaining])
  useEffect(()=>{
    if (!panel) { ref.current?.close(); setQuery(''); return }
    if (!ref.current?.open) ref.current?.showModal()
    if (ref.current) ref.current.scrollTop=0
    setMessage('')
    if (panel==='search') ref.current?.querySelector<HTMLInputElement>('input[role=combobox]')?.select()
    else setQuery('')
  },[panel])
  const tasks=useMemo(()=>!panel && !todayHost ? [] : items.flatMap(item=>{
    const plan=separatePlan(item.text)
    return plan.tasks.map((task,index)=>({item,task,index,plan,id:JSON.stringify([item.id,index,task.label])}))
  }),[items,!!panel || !!todayHost])
  const searchIndex=useMemo(()=>{
    if (panel!=='search') return []
    const names=new Map(folders.map(f=>[f.id,f.title]))
    return items.map(item=>{
      const meta=[names.get(assignments[item.id]),...(marks[item.id]?.tags??[])].filter(Boolean).join(' · ')
      const body=separatePlan(item.text)
      return {item,meta,body,title:key(item.title),details:key(meta),text:key(body.text)}
    })
  },[items,marks,folders,assignments,panel==='search'])
  const stamp=(s:number)=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')
  function calendar(date:string) { setDate(date);setPanel('calendar') }
  const home=todayHost && createPortal(<Today review={review} now={now} today={today} meetings={meetings}
    due={tasks.filter(c=>!c.task.done && c.task.due===today)} latest={items[0]} open={visit} calendar={calendar}
    focus={()=>setPanel('focus')} search={()=>setPanel('search')} board={()=>setPanel('board')} loading={loading}
    partial={!!loadMore || !!connectionError}/>,todayHost)
  if (!panel) return <>{home}{clock.end || notice ? <button className="focus-chip" onClick={()=>setPanel('focus')}><Timer size={16}/>{clock.end?stamp(remaining):notice}</button> : null}</>

  function visit(item:Conversation<V>,tasks=false,match='') {
    if (open(item,tasks,match)) setPanel()
  }
  async function move(card:typeof tasks[number],stage:string) {
    setMessage('')
    setWriting(true)
    try {
      if (card.task.done !== (stage==='Concluído')) {
        const changed=card.plan.tasks.map((t,i)=>i===card.index?{...t,done:!t.done}:t)
        await save(card.item,withPlan(card.plan.text,changed))
      }
      const active=data.active.filter(id=>id!==card.id)
      if(stage==='Em andamento') active.push(card.id)
      update({active})
    } catch { setMessage('Falha ao salvar. Confira a conexão e a versão da conversa.') }
    finally { setWriting(false) }
  }
  const stages=['A fazer','Em andamento','Concluído']
  const stageOf=(card:typeof tasks[number])=>card.task.done?stages[2]:data.active.includes(card.id)?stages[1]:stages[0]
  const selected=new Date(date+'T12:00:00')
  const first=new Date(selected.getFullYear(),selected.getMonth(),1,12)
  const month=Array.from({length:new Date(first.getFullYear(),first.getMonth()+1,0).getDate()},(_,i)=>day(shift(first,i)))
  const selectedMeetings=meetings.filter(m=>m.date===date).sort((a,b)=>a.time.localeCompare(b.time))
  const deadlines=tasks.filter(c=>!c.task.done && c.task.due)
  const monday=shift(new Date(now),offset*7-(new Date(now).getDay()+6)%7)
  const week=Array.from({length:7},(_,i)=>day(shift(monday,i)))
  const stats=week.map(d=>({
    date:d,minutes:sessions.filter(s=>s.date===d).reduce((n,s)=>n+s.minutes,0),
    meetings:meetings.filter(m=>m.date===d).length,
    edits:items.filter(i=>i.updated && day(new Date(i.updated))===d).length
  }))
  const short=(d:string)=>d.slice(5).split('-').reverse().join('/')
  const chosen=folders.find(f=>f.id===folder)
  const results:Result[]=[]
  if (panel==='search') {
    const term=key(query.trim())
    const commands:Result[]=tabs.filter(([id])=>id!=='search').map(([id,title])=>({
      kind:'command',key:id,title:id==='focus'&&!clock.end?'Iniciar foco':'Abrir '+title.toLocaleLowerCase('pt-BR'),
      select:()=>{
        if (id==='focus' && !clock.end) {
          const start=Date.now()
          setNow(start);setNotice('')
          update({clock:{...clock,end:start+clock.remaining*1000}})
        }
        if (id==='calendar') setDate(today)
        setPanel(id)
      }
    }))
    results.push(...commands.filter(c=>key(c.title).includes(term)))
    for (const {item,meta,body,title,details,text} of searchIndex) {
      const task=term && body.tasks.find(t=>key([t.owner,t.label,t.due].join(' ')).includes(term))
      if (!task && !title.includes(term) && !details.includes(term) && !text.includes(term)) continue
      const inTask=!!task && !text.includes(term)
      results.push({kind:'conversation',key:'c'+item.id,title:item.title,
        detail:<>{meta && <span>{meta}</span>}{!hide && <span>{inTask && task?snippet([task.label,task.owner,task.due].filter(Boolean).join(' · '),term):snippet(body.text,term,text)}</span>}</>,
        select:()=>visit(item,inTask,term)})
    }
    for (const m of meetings) if (key(m.title).includes(term)) results.push({
      kind:'meeting',key:'m'+m.id,title:m.title,detail:short(m.date)+' · '+m.time,select:()=>calendar(m.date)
    })
  }
  return <>{home}<dialog className="organizer" data-panel={panel} ref={ref} aria-label="Organizar" onCancel={event=>{event.preventDefault();if(!writing)setPanel()}}>
    <header><h2>Organizar</h2><button className="secondary" disabled={writing} aria-label="Fechar organização" onClick={()=>setPanel()}><X size={18}/></button></header>
    <nav aria-label="Ferramentas de organização">{tabs.map(([id,title,Icon])=>
      <button key={id} className="secondary" aria-pressed={panel===id} disabled={writing} onClick={()=>setPanel(id)}><Icon size={17}/>{title}</button>)}</nav>
    {connectionError && <p role="alert">{connectionError}</p>}
    {failure && <p role="alert">Armazenamento indisponível. As alterações locais podem se perder.</p>}
    {message && <p role="alert">{message}</p>}
    {loading && <small role="status">Atualizando conversas…</small>}
    <section key={panel} className="org-panel">
      {panel==='calendar' && <div className="cal-layout">
        <div>
          <div className="org-row">
            <button className="secondary" aria-label="Mês anterior" onClick={()=>setDate(day(shift(first,-1)))}><ChevronLeft/></button>
            <strong>{first.toLocaleDateString('pt-BR',{month:'long',year:'numeric'})}</strong>
            <button className="secondary" aria-label="Próximo mês" onClick={()=>setDate(day(shift(first,month.length)))}><ChevronRight/></button>
          </div>
          <div className="month-grid">
            {['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'].map(w=><small key={w}>{w}</small>)}
            {month.map((d,i)=><button key={d} className="secondary" style={i===0?{gridColumnStart:(first.getDay()+6)%7+1}:undefined}
              aria-pressed={date===d} aria-label={short(d)} data-event={meetings.some(m=>m.date===d)||deadlines.some(c=>c.task.due===d)}
              onClick={()=>{setDate(d);setMessage('')}}>{i+1}</button>)}
          </div>
          <button className="text-button" onClick={()=>setDate(today)}>Hoje</button>
        </div>
        <div><h3>Agenda · {short(date)}</h3>
          {selectedMeetings.map(m=><div className="org-row meeting" key={m.id}>
            <div><small>{m.time} · {m.minutes} min {selectedMeetings.some(b=>b!==m && overlaps(m,b)) && '· Conflito'}</small><strong>{m.title}</strong></div>
            <button className="secondary" aria-label={'Excluir '+m.title} onClick={()=>{if(confirm('Excluir reunião?'))update({meetings:meetings.filter(b=>b.id!==m.id)})}}><Trash2 size={16}/></button>
          </div>)}
          {deadlines.filter(c=>c.task.due===date).map(c=><button className="secondary org-item" key={c.id} onClick={()=>visit(c.item,true)}>Prazo · {c.task.label}</button>)}
          <form onSubmit={event=>{
            event.preventDefault()
            const form=event.currentTarget
            const fields=new FormData(form)
            const meeting={id:crypto.randomUUID(),title:String(fields.get('title')).trim(),date,time:String(fields.get('time')),minutes:Number(fields.get('minutes'))}
            if(!meeting.title || minute(meeting.time)+meeting.minutes>1440) return setMessage('Preencha o título e termine até meia-noite.')
            if(selectedMeetings.some(m=>overlaps(m,meeting)) && !confirm('Já existe uma reunião nesse horário. Agendar mesmo assim?')) return
            update({meetings:[...meetings,meeting]})
            setMessage('')
            form.reset()
          }}>
            <input name="title" aria-label="Título da reunião" required maxLength={120} placeholder="Nova reunião"/>
            <div className="org-row"><label>Início<input type="time" name="time" defaultValue="09:00" required/></label>
              <label>Minutos<input type="number" name="minutes" min="1" max="1440" required defaultValue="30"/></label></div>
            <button>Agendar reunião</button>
            <small>Na agenda deste navegador, sem convite ou lembrete.</small>
          </form>
        </div>
      </div>}
      {panel==='focus' && <div className="focus-mode">
        <div className="focus-ring" style={{background:'conic-gradient(var(--accent) '+remaining/(clock.minutes*60)*360+'deg,var(--line) 0)'}}>
          <strong role="timer">{stamp(remaining)}</strong>
        </div>
        <div className="org-row">{[1,15,25,50].map(m=><button key={m} className="secondary" disabled={!!clock.end} aria-pressed={clock.minutes===m} onClick={()=>{update({clock:timer(m)});setNotice('')}}>{m} min</button>)}</div>
        <div className="org-row"><button onClick={()=>{
          const now=Date.now()
          setNow(now)
          setNotice('')
          update({clock:clock.end ? {...clock,end:0,remaining:Math.max(1,Math.ceil((clock.end-now)/1000))} : {...clock,end:now+clock.remaining*1000}})
        }}>{clock.end?'Pausar':remaining===clock.minutes*60?'Iniciar foco':'Continuar'}</button>
        <button className="secondary" onClick={()=>{update({clock:timer(clock.minutes)});setNotice('')}}>Reiniciar</button></div>
        <small role="status">{notice || 'Sessões concluídas aparecem em Semana.'}</small>
        {notice && <button className="text-button" onClick={()=>setNotice('')}>Dispensar</button>}
      </div>}
      {panel==='board' && <>
        <div className="board">{stages.map(stage=>{
          const cards=tasks.filter(c=>stageOf(c)===stage)
          return <div key={stage}><h3>{stage} · {cards.length}</h3>
            {cards.map(c=><article key={c.id}>
              <button className="text-button" onClick={()=>visit(c.item,true)} disabled={writing}>{c.task.label}</button>
              <small>{[c.item.title,c.task.owner,c.task.due && short(c.task.due)].filter(Boolean).join(' · ')}</small>
              <select aria-label={'Status de '+c.task.label} value={stage} disabled={writing || editing===c.item.id}
                onChange={e=>void move(c,e.target.value)}>{stages.map(s=><option key={s}>{s}</option>)}</select>
            </article>)}
          </div>
        })}</div>
        <small>{editing?'Feche a edição para mover tarefas dessa conversa.':'Crie tarefas na conversa e salve. Concluir ou reabrir atualiza a conversa.'}</small>
      </>}
      {panel==='folders' && <>
        <form className="org-row" onSubmit={e=>{
          e.preventDefault()
          const form=e.currentTarget
          const title=String(new FormData(form).get('name')).trim()
          if(!title || folders.some(f=>key(f.title)===key(title))) return setMessage('Escolha um nome de pasta diferente.')
          const id=crypto.randomUUID()
          update({folders:[...folders,{id,title}]})
          setFolder(id);setUnfiled(false);setMessage('');form.reset()
        }}>
          <input name="name" aria-label="Nome da pasta" placeholder="Nova pasta" required maxLength={48}/>
          <button>Criar pasta</button>
        </form>
        <div className="folder-options">
          <button className="secondary" aria-pressed={!folder&&!unfiled} onClick={()=>{setFolder('');setUnfiled(false)}}>Todas</button>
          <button className="secondary" aria-pressed={unfiled} onClick={()=>{setFolder('');setUnfiled(true)}}>Sem pasta</button>
          {folders.map(f=><button key={f.id} className="secondary" aria-pressed={folder===f.id} onClick={()=>{setFolder(f.id);setUnfiled(false)}}>{f.title}</button>)}
        </div>
        {chosen && <button className="text-button" onClick={()=>{
          if (!confirm('Remover a pasta e manter as conversas?')) return
          update({folders:folders.filter(f=>f.id!==folder),assignments:Object.fromEntries(Object.entries(assignments).filter(([,id])=>id!==folder))})
          setFolder('')
        }}><Trash2 size={15}/>Remover pasta</button>}
        {items.filter(i=>unfiled?!assignments[i.id]:!folder||assignments[i.id]===folder).map(item=>
          <div className="org-row meeting" key={item.id}>
            <button className="text-button" onClick={()=>visit(item)}>{item.title}</button>
            <select aria-label={'Pasta de '+item.title} value={assignments[item.id]||''}
              onChange={e=>update({assignments:{...assignments,[item.id]:e.target.value}})}>
              <option value="">Sem pasta</option>{folders.map(f=><option key={f.id} value={f.id}>{f.title}</option>)}
            </select>
          </div>)}
        {!items.length && <small>Salve uma conversa para organizá-la.</small>}
        {chosen && <small>Em Todas, escolha esta pasta ao lado da conversa.</small>}
      </>}
      {panel==='search' && <Palette query={query} change={setQuery} results={results} loading={loading}/>}
      {panel==='week' && <>
        <div className="org-row"><button className="secondary" aria-label="Semana anterior" onClick={()=>setOffset(offset-1)}><ChevronLeft/></button>
          <strong>{short(week[0])} — {short(week[6])}</strong>
          <button className="secondary" aria-label="Próxima semana" onClick={()=>setOffset(offset+1)}><ChevronRight/></button></div>
        <div className="metrics">{([['minutes','Minutos de foco'],['meetings','Reuniões agendadas'],['edits','Conversas atualizadas']] as const).map(([field,title])=>
          <div key={field}><strong>{stats.reduce((n,s)=>n+s[field],0)}</strong><small>{title}</small></div>)}</div>
        <h3>Foco por dia · min</h3>
        <div className="week-chart" key={offset}>{stats.map(s=><div key={s.date}>
          <small>{s.minutes}</small><i style={{height:Math.max(3,s.minutes/Math.max(1,...stats.map(d=>d.minutes))*115)}}/>
          <small>{short(s.date)}</small></div>)}</div>
        <small>{deadlines.filter(c=>week.includes(c.task.due)).length} prazos pendentes na semana · Conversas pela última edição</small>
      </>}
    </section>
    {loadMore && panel!=='focus' && <div className="org-row page-more"><small>{items.length} conversas carregadas</small>
      <button className="secondary" disabled={writing||paging} onClick={loadMore}>{paging?'Carregando…':'Carregar mais conversas'}</button></div>}
    <footer>{scope==='guest'?'Sessão temporária':'Reuniões, pastas, foco e status em andamento ficam neste navegador.'}</footer>
  </dialog></>
}
