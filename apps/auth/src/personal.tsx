import { useEffect, useState } from 'react'
import { Star, Tags } from 'lucide-react'
import { maxTasks, type Task } from './plan'

export function storage(scope:string) {
  return scope.startsWith('user:') ? localStorage : sessionStorage
}
export function read(scope:string,key:string,tab=false) {
  try { return JSON.parse((tab ? sessionStorage : storage(scope)).getItem('recall:'+scope+':'+key) || 'null') }
  catch { return null }
}

type Copy = {original?:string;title:string;text:string;tasks:Task[]}
export function clearDraft(scope:string) {
  try { for (const key of Object.keys(sessionStorage)) if(key.startsWith('recall:'+scope+':draft:')) sessionStorage.removeItem(key) } catch { /* Storage disabled */ }
}
export function useRecovery(scope:string,draft?:Copy) {
  const [id,setId] = useState(()=>crypto.randomUUID() as string)
  const [backups,setBackups] = useState(()=>{
    try { return Object.keys(sessionStorage).filter(k=>k.startsWith('recall:'+scope+':draft:')).flatMap(key=>{
    const id=key.split(':').pop()!
    if (!scope) return []
    const d = read(scope,'draft:'+id,true)
    if ((d?.original===undefined||typeof d.original==='string'&&d.original.length<=100000)&&typeof d?.title === 'string' && d.title.length<=140 && typeof d.text === 'string' && d.text.length<=100000 &&
      Array.isArray(d.tasks) && d.tasks.length<=maxTasks && d.tasks.every((t:Task)=>typeof t?.label==='string' &&
      typeof t.owner==='string' && typeof t.due==='string' && typeof t.done==='boolean')) return [{id,copy:d as Copy}]
    return []
    }) } catch {return []}
  })
  const [failed,setFailed] = useState(false)
  useEffect(()=>{
    if (!scope) return
    if (!draft) { try { sessionStorage.removeItem('recall:'+scope+':draft:'+id) } catch {} return }
    try {
      sessionStorage.setItem('recall:'+scope+':draft:'+id,JSON.stringify(draft))
      setFailed(false)
    } catch { setFailed(true) }
  },[scope,draft?.title,draft?.text,draft?.tasks,id])
  function dismiss(key:string,restore=false) {
    if (restore) setId(key)
    else try { sessionStorage.removeItem('recall:'+scope+':draft:'+key) } catch {}
    setBackups(items=>items.filter(d=>d.id!==key))
  }
  return {backups,dismiss,failed}
}

type Mark = {star:boolean;tags:string[]}
export function useMarks(scope:string) {
  function loadMarks():Record<string,Mark> {
    const data = scope && read(scope,'marks')
    if (!data || typeof data!=='object') return {}
    return Object.fromEntries(Object.entries<Mark>(data).filter(([,m])=> typeof m?.star==='boolean' &&
      Array.isArray(m.tags) && m.tags.every(t=>typeof t==='string')))
  }
  const [items,setItems] = useState(loadMarks)
  useEffect(()=>{
    function refresh(event:Event) {
      if (event instanceof StorageEvent && event.key!==null && event.key!=='recall:'+scope+':marks') return
      setItems(loadMarks())
    }
    window.addEventListener('storage',refresh)
    window.addEventListener('recall-restored',refresh)
    return ()=>{
      window.removeEventListener('storage',refresh)
      window.removeEventListener('recall-restored',refresh)
    }
  },[scope])
  const [star,setStar] = useState(false)
  const [tag,setTag] = useState('')
  const [failed,setFailed] = useState(false)
  const tags = [...new Set(Object.values(items).flatMap(m=>m.tags))].sort()
  function update(id:string,value?:Mark) {
    const next = {...items}
    if (value && (value.star || value.tags.length)) next[id]=value
    else delete next[id]
    setItems(next)
    if (tag && !Object.values(next).some(m=>m.tags.includes(tag))) setTag('')
    try { storage(scope).setItem('recall:'+scope+':marks',JSON.stringify(next)); setFailed(false) }
    catch { setFailed(true) }
  }
  return {items,update,resetFilters(){setTag('');setStar(false)},filtered:!!tag||star,
    matches:(id:string)=>(!star || items[id]?.star) && (!tag || items[id]?.tags.includes(tag)),
    filters:<div className="organize">
      <button type="button" className="secondary" aria-pressed={star} onClick={()=>setStar(!star)}><Star size={16} fill={star?'currentColor':'none'}/>Favoritas</button>
      {!!tags.length && <select aria-label="Filtrar por etiqueta" value={tag} onChange={e=>setTag(e.target.value)}>
        <option value="">Todas as etiquetas</option>{tags.map(t=><option key={t}>{t}</option>)}</select>}
      {failed && <small role="alert">Organização disponível só até recarregar.</small>}
    </div>}
}

export function Organize({mark={star:false,tags:[]},save}:{mark?:Mark;save:(mark:Mark)=>void}) {
  const [editing,setEditing] = useState(false)
  const [value,setValue] = useState(mark.tags.join(', '))
  function apply() {
    const tags = [...new Set(value.split(',').map(t=>t.trim().toLocaleLowerCase('pt-BR')).filter(Boolean))]
    if (tags.length>8 || tags.some(t=>t.length>32)) return
    save({...mark,tags}); setEditing(false); setValue(tags.join(', '))
  }
  return <div className="organize">
    <button type="button" className="secondary" aria-pressed={mark.star} onClick={()=>save({...mark,star:!mark.star})}>
      <Star size={16} fill={mark.star?'currentColor':'none'}/>Favorita</button>
    <button type="button" className="secondary" aria-expanded={editing} onClick={()=>setEditing(!editing)}><Tags size={16}/>Etiquetas</button>
    {editing ? <><input aria-label="Etiquetas" placeholder="trabalho, estudo" value={value} maxLength={270} onChange={e=>setValue(e.target.value)}
      onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();apply()}}}/>
      <button type="button" onClick={apply}>Aplicar</button><small>Até 8 etiquetas de 32 caracteres, separadas por vírgulas.</small></> :
      mark.tags.map(t=><small key={t}>#{t}</small>)}
  </div>
}
