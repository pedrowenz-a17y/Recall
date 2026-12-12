import { useEffect,useState } from 'react'
import { History, Folders, Archive, Ellipsis, Folder, FolderPlus, Star, Trash2 } from 'lucide-react'
import {read,storage} from './personal'
import type {OrganizerData} from './organization'
import type {Conversation} from './conversations'

type Status='archive'|'trash'|'active'
export function useShelf(scope:string){
  const [state,set]=useState<Record<string,Status>>(()=>read(scope,'shelf')||{})
  function change(id:string,value:Status){
    const next={...state,[id]:value}
    try{storage(scope).setItem('recall:'+scope+':shelf',JSON.stringify(next));set(next)}
    catch{alert('Sem espaço para organizar neste navegador.')}
  }
  useEffect(()=>{
    function refresh(){set(read(scope,'shelf')||{})}
    window.addEventListener('storage',refresh)
    window.addEventListener('recall-restored',refresh)
    return ()=>{window.removeEventListener('storage',refresh);window.removeEventListener('recall-restored',refresh)}
  },[scope])
  return {state,change}
}

export function Library<V>({items,scope,shelf,visit,stars,edit,remove}:{
  items:Conversation<V>[];scope:string;shelf:ReturnType<typeof useShelf>
  visit:(item:Conversation<V>)=>void;stars:(id:string)=>boolean
  edit:(item:Conversation<V>,duplicate:boolean)=>void;remove:(item:Conversation<V>)=>void
}){
  const [menu,setMenu]=useState('')
  const [revision,refresh]=useState(0)
  const key='recall:'+scope+':organizer-v1'
  useEffect(()=>{
    const reload=()=>refresh(v=>v+1)
    window.addEventListener('recall-organized',reload)
    window.addEventListener('storage',reload)
    return ()=>{window.removeEventListener('recall-organized',reload);window.removeEventListener('storage',reload)}
  },[])
  const data:OrganizerData=read(scope,'organizer-v1')??{meetings:[],sessions:[],folders:[],assignments:{},active:[],clock:{minutes:25,remaining:1500,end:0}}
  function save(patch:Partial<OrganizerData>){
    try{storage(scope).setItem(key,JSON.stringify({...data,...patch}));refresh(revision+1);window.dispatchEvent(new Event('recall-restored'))}
    catch{alert('Falha ao salvar a pasta neste navegador.')}
  }
  function add(parent=''){
    const title=prompt(parent?'Nome da subpasta':'Nome da pasta')?.trim()
    if(!title)return
    if(title.length>48||data.folders.some(f=>f.title.toLowerCase()===title.toLowerCase()))return alert('Escolha outro nome com até 48 caracteres.')
    save({folders:[...data.folders,{title,id:crypto.randomUUID(),parent}]})
  }
  function move(id:string,folder:string){
    if(items.some(c=>c.id===id))save({assignments:{...data.assignments,[id]:folder}})
    setMenu('')
  }
  const active=items.filter(i=>!['archive','trash'].includes(shelf.state[i.id]))
  function entries(rows:Conversation<V>[],section:string,folder=false){
    if(!rows.length)return <small>Vazio</small>
    return rows.map(item=>{
      const id=item.id,k=section+id
      return <div key={k} className="lib-entry" draggable onDragStart={e=>e.dataTransfer.setData('application/recall',id)}
        onContextMenu={e=>{e.preventDefault();setMenu(k)}} onKeyDown={e=>{if(e.key==='Escape')setMenu('')}}>
        <button title={item.title} aria-label={'Abrir transcrição em '+section+' · '+item.title} onClick={()=>visit(item)}>{item.title}</button>
        <button aria-expanded={menu===k} aria-label={'Opções de '+item.title} onClick={()=>setMenu(menu===k?'':k)}><Ellipsis size={16}/></button>
        {menu===k && <div className="lib-context">
          {shelf.state[id]!=='trash' && <>
            <button onClick={()=>edit(item,false)}>Renomear</button>
            <button onClick={()=>edit(item,true)}>Duplicar</button>
            <select aria-label="Mover para pasta" value={data.assignments[id]||''} onChange={e=>move(id,e.target.value)}>
              <option value="">Sem pasta</option>{data.folders.map(f=><option key={f.id} value={f.id}>{f.title}</option>)}
            </select>
          </>}
          {!folder&&(section==='Arquivo'||section==='Lixeira')?<button onClick={()=>shelf.change(id,'active')}>Restaurar</button>:<button onClick={()=>shelf.change(id,'archive')}>Arquivar</button>}
          {!folder&&section==='Lixeira'?<button onClick={()=>remove(item)}>Excluir definitivamente…</button>:<button onClick={()=>shelf.change(id,'trash')}>Mover para lixeira</button>}
        </div>}
      </div>
    })
  }
  function folders(parent=''):React.ReactNode{
    return data.folders.filter(f=>parent?f.parent===parent:!data.folders.some(a=>a.id===f.parent)).map(f=>
      <details key={f.id} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.stopPropagation();move(e.dataTransfer.getData('application/recall'),f.id)}}>
        <summary><Folder size={15}/>{f.title}</summary>
        {entries(active.filter(c=>data.assignments[c.id]===f.id),f.title,true)}
        {!parent && <><button onClick={()=>add(f.id)}>+ Subpasta</button>{folders(f.id)}</>}
      </details>)
  }
  return <section className="library" aria-label="Biblioteca">
    <details><summary><Star size={15}/>Favoritos</summary>{entries(active.filter(i=>stars(i.id)),'Favoritos')}</details>
    <button onClick={()=>add()}><FolderPlus size={16}/>Nova pasta</button>
    {folders()}
    <details><summary><History size={16}/>Histórico</summary>{entries(active,'Histórico')}</details>
    <details className="library-more"><summary><Folders size={16}/>Organização local</summary>
    <details><summary><Archive size={15}/>Arquivo</summary>{entries(items.filter(i=>shelf.state[i.id]==='archive'),'Arquivo')}</details>
    <details><summary><Trash2 size={15}/>Lixeira</summary>{entries(items.filter(i=>shelf.state[i.id]==='trash'),'Lixeira')}</details>
    <small>Arquivo e lixeira deste navegador</small></details>
  </section>
}
