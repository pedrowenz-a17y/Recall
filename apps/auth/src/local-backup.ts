import {validBook,type Book} from './book-schema.ts'
import type { OrganizerData, Session } from './organization'
import { validDate } from './plan.ts'

type Marks=Record<string,{star:boolean;tags:string[]}>
type Deck=Record<string,{step:number;due:number}>
type Backup={books?:Record<string,Book>;shelf?:Record<string,string>;links?:{a:string;b:string;reason:string}[];filters?:{name:string;query:string}[];organizer:OrganizerData|null;marks:Marks;decks:Record<string,Deck>}
type Store=Pick<Storage,'getItem'|'setItem'|'removeItem'|'key'|'length'>
const prefix=(uid:string)=>'recall:user:'+uid+':'
function keys(store:Store) {
  return Array.from({length:store.length},(_,i)=>store.key(i)??'')
}
const validId=(value:string)=>typeof value==='string' && /^[\w-]{1,128}$/.test(value) && !Object.hasOwn(Object.prototype,value)
const object=(v:unknown)=>!!v && typeof v==='object' && !Array.isArray(v)
function validDeckKey(name:string) {
  const bytes=name.slice(5).split('.')
  return name.startsWith('deck:') && bytes.length===32 && bytes.every(n=>/^(0|[1-9]\d{0,2})$/.test(n) && Number(n)<256)
}
function validActive(raw:string) {
  if (typeof raw!=='string'|| raw.length>3500) return false
  try {
    const task=JSON.parse(raw)
    return Array.isArray(task) && task.length===3 && validId(task[0]) && Number.isInteger(task[1]) &&
      task[1]>=0 && task[1]<80 && typeof task[2]==='string' && task[2].length<=500
  } catch {return false}
}
const validMinutes=(m:number)=>[1,15,25,50].includes(m)
function validOrganizer(data:OrganizerData) {
  if (!object(data)) return false
  const {meetings,folders,assignments,active,sessions,clock}=data
  return Array.isArray(meetings) && meetings.every(m=>validId(m?.id) && typeof m.title==='string' && m.title.trim() && m.title.length<=120 &&
    typeof m.date==='string' && m.date && validDate(m.date) && typeof m.time==='string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(m.time) &&
    Number.isInteger(m.minutes) && m.minutes>0 && Number(m.time.slice(0,2))*60+Number(m.time.slice(3))+m.minutes<=1440) &&
    Array.isArray(folders) && folders.every(f=>validId(f?.id) && (!f.parent||validId(f.parent)) && typeof f.title==='string' && f.title.trim() && f.title.length<=48) &&
    object(assignments) && Object.entries(assignments).every(([key,id])=>validId(key) && (id==='' || validId(id))) &&
    Array.isArray(active) && active.every(validActive) &&
    Array.isArray(sessions) && sessions.every(s=>typeof s?.date==='string' && s.date && validDate(s.date) && validMinutes(s.minutes)) &&
    object(clock) && validMinutes(clock.minutes) && Number.isInteger(clock.remaining) && clock.remaining>=0 && clock.remaining<=clock.minutes*60 &&
    Number.isSafeInteger(clock.end) && clock.end>=0 && clock.end<=Date.now()+86400000
}
export function validateDevice(input:unknown):Backup {
  const b=input as Backup
  if (!object(b) || (b.organizer!==null && !validOrganizer(b.organizer)) || !object(b.marks) ||
      !Object.entries(b.marks).every(([id,m])=>validId(id) && typeof m?.star==='boolean' && Array.isArray(m.tags) &&
        m.tags.length<=8 && m.tags.every(t=>typeof t==='string' && t.length<=32)) ||
      !object(b.decks) || !Object.entries(b.decks).every(([name,deck])=>validDeckKey(name) && object(deck) &&
        Object.entries(deck).every(([i,p])=>/^(\d|[12]\d)$/.test(i) && Number.isInteger(p?.step) &&
        p.step>=1 && p.step<=5 && Number.isSafeInteger(p.due) && p.due>0 && p.due<=Date.now()+32*86400000))) {
    throw new Error('Dados locais inválidos. Confira o arquivo de backup.')
  }
  if ((b.shelf!==undefined&&(!object(b.shelf)||!Object.entries(b.shelf).every(([k,v])=>validId(k)&&['active','archive','trash'].includes(v))))||
    (b.links!==undefined&&(!Array.isArray(b.links)||!b.links.every(l=>validId(l?.a)&&validId(l?.b)&&l.a!==l.b&&typeof l.reason==='string'&&l.reason.length<=110)))||
    (b.filters!==undefined&&(!Array.isArray(b.filters)||!b.filters.every(f=>typeof f?.name==='string'&&f.name.length<=36&&typeof f.query==='string'&&f.query.length<=240)))){
    throw Error('Biblioteca inválida no backup.')
  }
  if(b.books!==undefined&&(!object(b.books)||!Object.entries(b.books).every(([k,v])=>validId(k)&&validBook(v))))throw Error('Histórico local inválido no backup.')
  return b
}
export function exportDevice(uid:string,store:Store=localStorage):Backup {
  const start=prefix(uid)
  const read=(key:string)=>JSON.parse(store.getItem(start+key)??'null')
  const decks=Object.fromEntries(keys(store).filter(k=>k.startsWith(start+'deck:')).map(k=>k.slice(start.length)).map(k=>[k,read(k)]))
  const studio=start+'studio-v1:'
  const books=Object.fromEntries(keys(store).filter(k=>k.startsWith(studio)).map(k=>[k.slice(studio.length),read(k.slice(start.length))]))
  const b=validateDevice({...(Object.keys(books).length?{books}:{}),organizer:read('organizer-v1'),marks:read('marks')??{},decks,...Object.fromEntries(['shelf','links','filters'].flatMap(k=>read(k)?[[k,read(k)]]:[]))})
  const clock=b.organizer?.clock
  if (clock?.end) {
    clock.remaining=Math.max(1,Math.min(clock.minutes*60,Math.ceil((clock.end-Date.now())/1000)))
    clock.end=0
  }
  return b
}
// Older focus sessions only have a duration and day. Preserve repeated sessions on the
// same day while making repeated imports of the same backup idempotent.
function mergeSessions(current:Session[],backup:Session[]) {
  const counts=new Map<string,number>()
  const key=(s:Session)=>s.date+'/'+s.minutes
  for (const s of current) counts.set(key(s),(counts.get(key(s))??0)+1)
  return current.concat(backup.filter(s=>{
    const n=counts.get(key(s))??0
    if (n) counts.set(key(s),n-1)
    return !n
  }))
}
function byId<T extends {id:string}>(current:T[],backup:T[]) {
  return Array.from(new Map([...backup,...current].map(x=>[x.id,x])).values())
}
export function restoreDevice(uid:string,raw:unknown,store:Store=localStorage) {
  const backup=validateDevice(raw)
  const local=exportDevice(uid,store)
  const start=prefix(uid)
  const changes=new Map<string,string>()
  const save=(name:string,data:unknown)=>changes.set(start+name,JSON.stringify(data))
  const b=backup.organizer
  if (b) {
    // Preserve a running local timer, but never start one from an imported file.
    const a:OrganizerData|null=JSON.parse(store.getItem(start+'organizer-v1')??'null')
    save('organizer-v1',{
      meetings:byId(a?.meetings??[],b.meetings),folders:byId(a?.folders??[],b.folders),
      active:[...new Set([...(a?.active??[]),...b.active])],
      assignments:{...b.assignments,...a?.assignments},
      sessions:mergeSessions(a?.sessions??[],b.sessions),
      clock:a?.clock??{minutes:b.clock.minutes,remaining:b.clock.remaining||b.clock.minutes*60,end:0}
    })
  }
  for(const [id,book] of Object.entries(backup.books??{})){
    if(!local.books?.[id])save('studio-v1:'+id,book)
  }
  if(backup.shelf)save('shelf',{...backup.shelf,...local.shelf})
  if(backup.links)save('links',[...new Map([...backup.links,...(local.links??[])].map(l=>[[l.a,l.b].sort().join('/'),l])).values()])
  if(backup.filters)save('filters',[...new Map([...backup.filters,...(local.filters??[])].map(f=>[f.query,f])).values()])
  save('marks',{...backup.marks,...local.marks})
  for (const [key,deck] of Object.entries(backup.decks)) save(key,{...deck,...local.decks[key]})
  const previous=new Map<string,string|null>()
  try {
    for (const [key,value] of changes) {
      const before=store.getItem(key)
      if (before===value) continue
      store.setItem(key,value)
      previous.set(key,before)
    }
  } catch {
    for (const [key,value] of [...previous].reverse()) {
      if (value===null) store.removeItem(key)
      else store.setItem(key,value)
    }
    throw new Error('Não foi possível recuperar os dados locais. Libere espaço e tente de novo. Conversas já recuperadas serão preservadas.')
  }
  if (typeof window!=='undefined') window.dispatchEvent(new Event('recall-restored'))
}
export function eraseDevice(uid:string,stores:Store[]=[localStorage,sessionStorage]) {
  const start=prefix(uid)
  for (const store of stores) {
    for (const key of keys(store)) if (key.startsWith(start)) store.removeItem(key)
  }
}
