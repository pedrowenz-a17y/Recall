import { useEffect, useId, useState, type ReactNode } from 'react'
import { ArrowUpRight, CalendarDays, Command, MessageSquare } from 'lucide-react'

export function searchKey(value:string) {
  return value.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{M}/gu, '')
}

export function snippet(text:string,term:string,normalized?:string) {
  const at = term ? (normalized??searchKey(text)).indexOf(term) : -1
  if (at < 0) return text.slice(0,150)
  const start = Math.max(0,at-35)
  return <>{start>0 && '…'}{text.slice(start,at)}<mark>{text.slice(at,at+term.length)}</mark>{text.slice(at+term.length,at+term.length+95)}</>
}

export type Result = {
  key:string
  kind:'conversation'|'command'|'meeting'
  title:string
  detail?:ReactNode
  select:()=>void
}

export function Palette({query,change,results,loading}:{
  query:string;change:(text:string)=>void;results:Result[];loading:boolean
}) {
  const id=useId()
  const [index,setIndex]=useState(0)
  const active=Math.min(index,results.length-1)
  useEffect(()=>{
    document.getElementById(id+'-'+active)?.scrollIntoView({block:'nearest'})
  },[id,active])
  return <>
    <input data-tour="search-term" type="search" role="combobox" autoComplete="off" aria-label="Busca global" aria-expanded="true"
      aria-controls={id} aria-activedescendant={active>=0?id+'-'+active:undefined} aria-autocomplete="list"
      placeholder="Conversas, etiquetas, pastas ou comandos" value={query}
      onChange={event=>{change(event.target.value);setIndex(0)}}
      onKeyDown={event=>{
        if (event.nativeEvent.isComposing || !results.length) return
        if (event.key==='Enter') { event.preventDefault();results[active].select() }
        if (event.key==='ArrowDown' || event.key==='ArrowUp') {
          event.preventDefault()
          setIndex((active+(event.key==='ArrowDown'?1:-1)+results.length)%results.length)
        }
      }}/>
    <small data-tour="search-help" className="palette-help">↑ ↓ Navegar · Enter abrir · Esc fechar</small>
    <div role="listbox" id={id} aria-label="Resultados" className="palette-list">
      {results.map((result,i)=>{
        const Icon=result.kind==='meeting'?CalendarDays:result.kind==='command'?Command:MessageSquare
        return <div role="option" id={id+'-'+i} aria-selected={active===i} key={result.key}
          className="org-item" onClick={result.select}>
          <Icon size={17}/><div><strong>{result.title}</strong>
            {result.detail && <small>{result.detail}</small>}
          </div><ArrowUpRight size={16}/>
        </div>
      })}
    </div>
    {!loading && !results.length && <p role="status">Nenhum resultado nas conversas carregadas.</p>}
  </>
}
