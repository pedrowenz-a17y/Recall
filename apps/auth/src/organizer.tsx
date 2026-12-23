import { PageGuide } from '../../shared/tour'
import { searchTour } from './workspace-tours'
import {existing} from './notebook'
import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import type { Conversation } from './conversations'
import type { OrganizerData } from './organization'
import type { View } from './views'
import { read } from './personal'
import { separatePlan,downloadFile } from './plan'
import { Palette,searchKey,snippet,type Result } from './search'
import './organizer.css'

const commands:[string,View,string?][]=[
  ['Nova transcrição','text'],['Importar arquivo','text','.source-tray button:first-child'],
  ['Iniciar gravação','text','.start-session'],['Abrir configurações','text','.visuals-button'],
  ['Gerar relatório','reports'],['Explorar Skills','skills'],['Abrir mapa mental','map']
]
export function CommandSearch<V>({scope,items,marks,hide,close,loadMore,paging,loading,error,visit,command}:{
  scope:string;items:Conversation<V>[];marks:Record<string,{tags:string[];star:boolean}>;hide:boolean
  close:()=>void;loadMore?:()=>void;paging?:boolean;loading:boolean;error:string
  visit:(c:Conversation<V>,term:string,view:View)=>void;command:(view:View,target?:string)=>void
}){
  const ref=useRef<HTMLDialogElement>(null)
  const [query,set]=useState('')
  const term=searchKey(query.trim())
  useEffect(()=>{
    const el=ref.current!
    el.showModal()
    el.querySelector('input')?.focus()
    return ()=>el.close()
  },[])
  const legacy:OrganizerData|null=read(scope,'organizer-v1')
  const results:Result[]=commands.filter(([name])=>searchKey(name).includes(term)).map(([title,view,target])=>({
    key:title,kind:'command',title,select:()=>{ref.current?.close();command(view,target)}
  }))
  if(legacy&&searchKey('Exportar dados antigos').includes(term))results.push({key:'export',kind:'command',title:'Exportar dados antigos',
    detail:'Agenda, sessões, pastas e tarefas das conversas carregadas',
    select:()=>downloadFile('Recall - dados anteriores',JSON.stringify({legacy,tarefas:items.map(c=>({id:c.id,tasks:separatePlan(c.text).tasks})).filter(c=>c.tasks.length)},null,2),'txt')})
  for(const item of items){
    const folder=legacy?.folders.find(f=>f.id===legacy.assignments[item.id])
    const info=[folder?.title,...marks[item.id]?.tags??[],item.updated&&new Date(item.updated).toLocaleDateString('pt-BR')].filter(Boolean).join(' · ')
    const book=term.length>=2?existing(scope,item.id):undefined
    if(book){
      for(const report of book.reports){
        if(searchKey([report.data.title,...report.data.sections.flatMap(s=>[s.name,s.body])].join(' ')).includes(term))
          results.push({key:'report:'+report.key,kind:'conversation',title:report.data.title,detail:'Relatório · '+item.title,select:()=>visit(item,'','reports')})
      }
      const note=Object.values(book.notes).find(n=>searchKey([n.chapter,n.note,n.label].join(' ')).includes(term))
      if(note)results.push({key:'note:'+item.id,kind:'conversation',title:item.title,detail:hide?'Anotação':note.chapter||note.note||note.label,select:()=>visit(item,'','text')})
    }
    const text=separatePlan(item.text).text
    const match=!!term&&searchKey(text).includes(term)
    if(!match&&!searchKey(item.title+' '+info).includes(term))continue
    results.push({key:item.id,kind:'conversation',title:item.title,detail:<>{info}{!hide&&<span>{snippet(text,term)}</span>}</>,select:()=>visit(item,match?term:'','text')})
  }
  return <dialog className="organizer" data-panel="search" ref={ref} aria-label="Buscar no Recall" onCancel={close}>
    <header><h2>Buscar no Recall</h2><button className="secondary" onClick={close} aria-label="Fechar busca"><X size={18}/></button></header>
    <section className="org-panel"><PageGuide page={searchTour}/><Palette query={query} change={set} results={results} loading={loading}/>
    {error&&<p role="alert">{error}</p>}
    {loadMore&&<><small>A busca considera as conversas carregadas.</small><button className="secondary page-more" disabled={paging} onClick={loadMore}>Carregar mais conversas</button></>}
    </section>
  </dialog>
}
