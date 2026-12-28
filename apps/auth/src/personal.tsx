import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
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
type Backup = {id:string;copy:Copy;live:boolean;updated:number}
const sessionKey = (scope:string,id:string) => 'recall:'+scope+':draft:'+id
const liveKey = (scope:string,id:string) => sessionKey(scope,'live-'+id)

export function clearDraft(scope:string) {
  try { for (const key of Object.keys(sessionStorage)) if(key.startsWith(sessionKey(scope,''))) sessionStorage.removeItem(key) } catch { /* Storage disabled */ }
}

function backupsFor(scope:string,live:boolean):Backup[] {
  if(!scope || (live && !scope.startsWith('user:'))) return []
  try {
    const store=live ? localStorage : sessionStorage
    const prefix=(live ? liveKey : sessionKey)(scope,'')
    return Object.keys(store).filter(k=>k.startsWith(prefix)).flatMap(key=>{
      const id=key.slice(prefix.length)
      if(!/^[a-f0-9-]{36}$/.test(id)) return []
      const d=read(scope,'draft:'+(live?'live-':'')+id,!live)
      if ((d?.original===undefined||typeof d.original==='string'&&d.original.length<=100000)&&typeof d?.title === 'string' && d.title.length<=140 && typeof d.text === 'string' && d.text.length<=(live?1000000:100000) &&
        Array.isArray(d.tasks) && d.tasks.length<=maxTasks && d.tasks.every((t:Task)=>typeof t?.label==='string' &&
        typeof t.owner==='string' && typeof t.due==='string' && typeof t.done==='boolean')) {
        const {title,text,tasks,original}=d
        return [{id,live,updated:Number.isSafeInteger(d.updated) && d.updated>0 && d.updated<=8640000000000000?d.updated:0,copy:{title,text,tasks,original}}]
      }
      return []
    })
  } catch {return []}
}

export type LiveRecovery = {
  save:(title:string,text:string)=>boolean
  discard:()=>boolean
}

function saveLive(key:string,copy:Copy) {
  try {
    if(copy.text.length>1000000)return false
    localStorage.setItem(key,JSON.stringify({...copy,updated:Date.now()}))
    return true
  } catch {return false}
}

export function useRecovery(scope:string,draft?:Copy,live=false) {
  const [id,setId] = useState<string>(()=>crypto.randomUUID())
  const load=()=>[...backupsFor(scope,true),...backupsFor(scope,false)].sort((a,b)=>b.updated-a.updated)
  const [backups,setBackups] = useState(load)
  const [failed,setFailed] = useState(false)
  const key=liveKey(scope,id)
  const account=scope.startsWith('user:')
  // Keep one key from the first recognized block through the editor. Another
  // tab can recover it as soon as the owner exits, even after a crash.
  const recording=useMemo<LiveRecovery | undefined>(()=>account ? {
    save:(title,text)=>saveLive(key,{title,text,tasks:[]}),
    discard:()=>{try{localStorage.removeItem(key);return true}catch{return false}},
  }:undefined,[key,account])
  useEffect(()=>{
    if(!account||!navigator.locks)return
    let release:()=>void
    const held=new Promise<void>(resolve=>{release=resolve})
    void navigator.locks.request(key,()=>held).catch(()=>{})
    return ()=>release()
  },[account,key])

  const previousLive=useRef<string | undefined>(undefined)
  useLayoutEffect(()=>{
    if(!scope)return
    const active=live && account ? key : undefined
    const previous=previousLive.current
    previousLive.current=active
    if(previous && previous!==active){
      try{localStorage.removeItem(previous)}
      catch{
        setBackups(load())
        alert('Não foi possível apagar o rascunho deste navegador. Verifique os dados do site.')
      }
      if(!draft)setId(crypto.randomUUID())
    }
    if(active && draft){
      setFailed(!saveLive(active,draft))
      return
    }
    try {
      if(draft)sessionStorage.setItem(sessionKey(scope,id),JSON.stringify(draft))
      else sessionStorage.removeItem(sessionKey(scope,id))
      setFailed(false)
    } catch { setFailed(true) }
  },[scope,draft?.title,draft?.text,draft?.tasks,id,live])

  async function dismiss(item:Backup,restore?:(copy:Copy)=>void) {
    const {id,live,copy}=item
    const name=(live?liveKey:sessionKey)(scope,id)
    function apply(){
      if(live && !backupsFor(scope,true).some(b=>b.id===id && b.updated===item.updated)){
        setBackups(load())
        alert('O rascunho mudou em outra aba. Confira a lista atualizada.')
        return
      }
      if(restore){setId(id);restore(copy)}
      else (live?localStorage:sessionStorage).removeItem(name)
      setBackups(items=>items.filter(d=>d!==item))
    }
    try{
      if(live && navigator.locks){
        await navigator.locks.request(name,{ifAvailable:true},lock=>{
          if(lock)apply()
          else alert('Esta transcrição está aberta em outra aba. Termine a captura ou a revisão lá primeiro.')
        })
      }else apply()
    }catch{alert('Não foi possível acessar o rascunho. Confira o armazenamento deste navegador.')}
  }
  return {backups,dismiss,failed,recording}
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
