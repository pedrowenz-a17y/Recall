import { useSyncExternalStore } from 'react'

type Entry = { label:string; step:number; total:number }
type Progress = Record<string,Entry>
const memory = new Map<string,string>()
const autoKey = 'recall:tour:auto:v1'
const changed = 'recall:tour-changed'

function read(key:string) {
  if (memory.has(key)) return memory.get(key)!
  try { return localStorage.getItem(key) ?? '' } catch { return '' }
}
function write(key:string, value:string) {
  try {
    localStorage.setItem(key,value)
    memory.delete(key)
  } catch { memory.set(key,value) }
}
function subscribe(refresh:()=>void) {
  window.addEventListener('storage',refresh)
  window.addEventListener(changed,refresh)
  return ()=>{
    window.removeEventListener('storage',refresh)
    window.removeEventListener(changed,refresh)
  }
}
function parse(raw:string): Progress {
  try {
    const entries=JSON.parse(raw||'{}')
    return Object.fromEntries(Object.entries<Entry>(entries).filter(([,entry])=>
      typeof entry?.label==='string' && Number.isInteger(entry.step) && Number.isInteger(entry.total)
      && entry.step>=0 && entry.total>0 && entry.step<=entry.total))
  } catch { return {} }
}

// Only static guide identifiers, labels and counters are stored. The original
// numeric home key remains readable by the first release with guided tours.
export function useTourProgress(desktop:boolean) {
  const key = 'recall:tour:v1:' + (desktop?'windows':'web')
  const pagesKey = key+':pages'
  const automatic = useSyncExternalStore(subscribe,()=>read(autoKey))!=='off'
  function setAutomatic(enabled:boolean) {
    write(autoKey,enabled?'on':'off')
    window.dispatchEvent(new Event(changed))
  }
  const rawHome = useSyncExternalStore(subscribe,()=>read(key))
  const home = Number(rawHome)
  const pages = parse(useSyncExternalStore(subscribe,()=>read(pagesKey)))
  if (rawHome!=='' && Number.isInteger(home) && home>=0 && home<=6) pages.home={label:'Início',step:home,total:6}
  function save(id:string,entry?:Entry) {
    if (id==='home') write(key,entry?String(entry.step):'')
    else {
      const all=parse(read(pagesKey))
      if(entry) all[id]=entry
      else delete all[id]
      write(pagesKey,JSON.stringify(all))
    }
    window.dispatchEvent(new Event(changed))
  }
  return {pages,save,automatic,setAutomatic}
}
