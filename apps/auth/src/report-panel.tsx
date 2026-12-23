import {useBook,type DocumentVersion} from './notebook'
import {cloudAIError,generateFromTranscript} from './cloud-ai'
import {segments} from './segments'
import {validatedNarrative} from './reports'
import {animate} from 'motion/mini'
import {useEffect,useRef,useState} from 'react'
import {FileDown} from 'lucide-react'
import {assemble,formats,groups,presets,renderReport,safety,templates,type Format,type ReportData,type Source} from './reports'

export function ReportPanel({current,others,id,app,visit,navigate}:{id?:string;app?:import('firebase/app').FirebaseApp;visit:(id:string)=>void;navigate:(view:'text')=>void;current:Source;others:(Source&{id:string})[]}){
  const [template,choose]=useState(0)
  const [sections,select]=useState(presets[0])
  const [title,rename]=useState(current.title)
  const [theme,style]=useState(0)
  const [detail,level]=useState(1)
  const [en,lang]=useState(false)
  const [cover,setCover]=useState(false)
  const [brand,setBrand]=useState(true)
  const [ids,pick]=useState<string[]>([])
  const {book,patch}=useBook()
  const [key,focus]=useState('')
  const [organization,company]=useState('')
  const [remote,authorize]=useState(false)
  const [range,filter]=useState('all')
  const [preview,display]=useState<ReportData>()
  const operation=useRef<AbortController|null>(null)
  useEffect(()=>()=>operation.current?.abort(),[])
  const entry=book.reports.find(r=>r.key===key)
  function show(data:ReportData){
    display(data)
    patch({reports:book.reports.map(r=>r.key===key?{...r,at:Date.now(),previous:r.previous??r.data,data}:r)})
  }
  function open(r:DocumentVersion){
    focus(r.key);display(r.data);style(r.data.theme);lang(r.data.en);setBrand(r.data.brand);fail('')
  }
  function create(data:ReportData,sourceIds:string[]){
    const r={key:crypto.randomUUID(),at:Date.now(),data,sourceIds}
    patch({reports:[r,...book.reports]});open(r)
  }
  function reorder(i:number,j:number){
    if(!preview)return
    const items=[...preview.sections]
    const [item]=items.splice(i,1)
    if(j>=0)items.splice(j,0,item)
    show({...preview,sections:items})
  }
  const [error,fail]=useState('')
  const [loading,wait]=useState('')
  const paper=useRef<HTMLElement>(null)
  const hasPreview=!!preview
  useEffect(()=>{
    const node=paper.current
    const root=document.documentElement.dataset
    if(!node||root.panels==='false'||['off','reduce'].includes(root.motionMode??'')||matchMedia('(prefers-reduced-motion: reduce)').matches)return
    const anim=animate(node,{opacity:[0,1],transform:['perspective(900px) translateY(12px) rotateX(4deg)','perspective(900px) translateY(0px) rotateX(0deg)']},{duration:.34,ease:'easeOut'})
    return ()=>anim.cancel()
  },[hasPreview])
  const rows=segments(current.text)
  const chapters=rows.filter(row=>book.notes[row.key]?.chapter)
  const chosen=chapters.find(c=>c.key===range)
  const excerpt=chosen?current.text.slice(chosen.offset,chapters[chapters.indexOf(chosen)+1]?.offset):
    range==='marked'?rows.filter(r=>book.notes[r.key]?.label||book.notes[r.key]?.note).map(r=>r.line).join('\n'):current.text
  const sources=[{...current,text:excerpt,id:id||''},...others.filter(s=>ids.includes(s.id))]
  const requestedSources=JSON.stringify(sources.map(s=>[s.id,s.text]))
  useEffect(()=>authorize(false),[requestedSources])
  async function build(){
    fail('')
    if(!excerpt.trim()||!title.trim()){fail('Informe o título e a transcrição.');return}
    if(template===7&&sources.length<2){fail('Selecione outra conversa para comparar.');return}
    if(sources.reduce((n,s)=>n+s.text.length,0)>500000){fail('Use até 500 mil caracteres por relatório.');return}
    const data=assemble(sources,template,detail,sections,en)
    if(!data.sections.length){fail('Nenhum trecho corresponde a essas seções. Selecione outra seção.');return}
    if(template===8)sources.sort((a,b)=>(a.updated??Infinity)-(b.updated??Infinity))
    if(remote&&app){
      const controller=new AbortController()
      operation.current=controller;wait('ia')
      try{
        const raw=await generateFromTranscript(app,JSON.stringify(sources.map((s,i)=>({id:i+1,text:s.text}))),
          'Escreva um relatório '+templates[template]+', nível '+['breve','padrão','completo'][detail]+'. Use títulos em '+(en?'inglês':'português')+
          ' e conteúdo em português. Estruture uma narrativa fiel por seção: '+sections.map(i=>groups[i]).join(', ')+
          '. Responda somente com um array JSON de objetos { "name":"título", "body":"texto sem códigos ou horários", "refs":[1] }. Liste em refs apenas os ids numéricos que sustentam a seção.',controller.signal)
        if(controller.signal.aborted)return
        data.sections=validatedNarrative(raw,sources.length)
      }catch(e){if(!controller.signal.aborted)fail(cloudAIError(e));return}
      finally{wait('');operation.current=null;authorize(false)}
    }
    create({title,theme,en,cover,brand,organization,review:template===6,generated:remote,...data},sources.map(s=>s.id))
  }
  async function save(format:Format){
    if(!preview||loading)return
    fail('');wait(format)
    try{
      const blob=await renderReport(preview,format)
      const a=document.createElement('a')
      a.download='Recall - '+preview.title.replace(/[\\/:*?"<>|]/g,'-').slice(0,90)+'.'+format
      a.href=URL.createObjectURL(blob);a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),15000)
    }catch(e){fail(e instanceof Error?e.message:'Não foi possível gerar o arquivo.')}
    finally{wait('')}
  }
  const toggle=(a:number[],i:number)=>a.includes(i)?a.filter(n=>n!==i):[...a,i]
  return <section className="precision reports">
    <h2>{preview?'Revisar relatório':'Novo relatório'}</h2>
    {preview?<>
      <div className="row-tools">
        <button type="button" data-tour="reports-model" className="secondary" disabled={!!loading} onClick={()=>{display(undefined);focus('');fail('')}}>Alterar opções</button>
        {formats.map(f=><button className="secondary" type="button" key={f} data-tour={f==="pdf"?"reports-build":undefined} disabled={!!loading} onClick={()=>void save(f)}><FileDown size={15}/>{loading===f?'Gerando…':f.toUpperCase()}</button>)}
      </div>
      <small>{preview.generated?'Gemini · confira os fatos e as fontes.':'Trechos locais.'} {id?'Histórico neste navegador.':'Salve a conversa para guardar o histórico.'}</small>
      {entry&&<div className="row-tools">
        <button type="button" className="secondary" onClick={()=>create({...preview,title:preview.title+' (cópia)'},entry.sourceIds)}>Duplicar</button>
        <button type="button" className="secondary" onClick={()=>patch({reports:book.reports.map(r=>r===entry?{...r,previous:preview}:r)})}>Marcar versão</button>
        {entry.previous&&<button type="button" className="secondary" onClick={()=>{
          display(entry.previous);patch({reports:book.reports.map(r=>r===entry?{...r,data:r.previous!,previous:preview}:r)})
        }}>Restaurar versão</button>}
        {entry.sourceIds.map((sid,i)=><button key={i} type="button" className="secondary" disabled={!!sid&&sid!==id&&!others.some(s=>s.id===sid)} onClick={()=>sid&&sid!==id?visit(sid):navigate('text')}>Abrir fonte {i+1}</button>)}
      </div>}
      <article ref={paper} className="pages" data-style={theme}>
        {brand&&<b>RECALL </b>}{preview.organization}
        <input aria-label="Título da prévia" maxLength={140} value={preview.title} onChange={e=>show({...preview,title:e.target.value})}/>
        {preview.review&&<p>{safety(preview)}</p>}
        {preview.sources.map((s,i)=><p key={i} data-tour={i===0?"reports-sources":undefined}>[{i+1}] {s}</p>)}
        {preview.sections.map((s,i)=><div key={i}>
          <input aria-label={'Seção '+(i+1)} value={s.name} maxLength={100} onChange={e=>show({...preview,sections:preview.sections.map((v,j)=>i===j?{...v,name:e.target.value}:v)})}/>
          <textarea data-tour={i===0?"reports-sections":undefined} aria-label={'Conteúdo '+(i+1)} rows={Math.min(14,s.body.split('\n').length+2)} value={s.body} onChange={e=>show({...preview,sections:preview.sections.map((v,j)=>i===j?{...v,body:e.target.value}:v)})}/>
          <div className="row-tools">
            <button type="button" disabled={!i} onClick={()=>reorder(i,i-1)}>Subir</button>
            <button type="button" disabled={i===preview.sections.length-1} onClick={()=>reorder(i,i+1)}>Descer</button>
            <button type="button" disabled={preview.sections.length===1} onClick={()=>reorder(i,-1)}>Excluir seção</button>
          </div>
        </div>)}
        <button type="button" onClick={()=>show({...preview,sections:[...preview.sections,{name:en?'Notes':'Observações',body:''}]})}>Adicionar seção</button>
      </article>
    </>:<>
      {book.reports.length>0&&<details open><summary>Histórico local · {book.reports.length}</summary>
        {book.reports.map(r=><div className="row-tools" key={r.key}>
          <button type="button" className="secondary" disabled={!!loading} onClick={()=>open(r)}>{r.data.title||'Sem título'}</button>
          <small>{new Date(r.at).toLocaleString('pt-BR')}</small>
          <button type="button" className="secondary" disabled={!!loading} onClick={()=>{if(confirm('Excluir este relatório local?'))patch({reports:book.reports.filter(v=>v!==r)})}}>Excluir relatório</button>
        </div>)}</details>}
      <p>{remote?'Gemini · narrativa para revisão':'Modo local · seleção de trechos'}</p>
      <fieldset disabled={!!loading} className="report-config">
      <div className="report-fields">
        <label>Cabeçalho<input value={organization} placeholder="Organização (opcional)" maxLength={38} onChange={e=>company(e.target.value)}/></label>
        <label>Nome do relatório<input value={title} maxLength={140} onChange={e=>rename(e.target.value)}/></label>
        <label>Modelo<select data-tour="reports-model" value={template} onChange={e=>{const t=+e.target.value;choose(t);select(presets[t]);level([2,8].includes(t)?2:t===1?0:1)}}>
          {templates.map((v,i)=><option key={v} value={i}>{v}</option>)}</select></label>
        <label>Detalhamento<select value={detail} onChange={e=>level(+e.target.value)}><option value={0}>Breve</option><option value={1}>Padrão</option><option value={2}>Completo</option></select></label>
        <label>Estilo<select value={theme} onChange={e=>style(+e.target.value)}><option value={0}>Minimalista</option><option value={1}>Corporativo</option><option value={2}>Acadêmico</option></select></label>
        <label>Idioma dos títulos<select value={Number(en)} onChange={e=>lang(!!+e.target.value)}><option value={0}>Português</option><option value={1}>Inglês</option></select></label>
      </div>
      <div className="row-tools">
        <label className="check"><input type="checkbox" checked={cover} onChange={()=>setCover(!cover)}/>Capa</label>
        <label className="check"><input type="checkbox" checked={brand} onChange={()=>setBrand(!brand)}/>Marca Recall</label>
      </div>
      <details open={template===7}><summary data-tour="reports-sources">Fontes · {sources.length}</summary>
        <p>{current.title||'Conversa atual'}</p>
        <label>Parte da conversa<select value={range} onChange={e=>filter(e.target.value)}>
          <option value="all">Texto inteiro</option><option value="marked">Com nota ou marcação</option>
          {chapters.map(c=><option key={c.key} value={c.key}>{book.notes[c.key]?.chapter}</option>)}
        </select></label>
        {others.map(s=><label key={s.id} className="check"><input type="checkbox" checked={ids.includes(s.id)} onChange={e=>pick(e.target.checked?[...ids,s.id]:ids.filter(id=>id!==s.id))}/>{s.title}</label>)}
      </details>
      <details open={template===9}><summary data-tour="reports-sections">Seções · {sections.length}</summary>
        <div className="row-tools">{groups.map((name,i)=><label key={i} className="check"><input type="checkbox" checked={sections.includes(i)} onChange={()=>select(toggle(sections,i))}/>{name}</label>)}</div>
      </details>
      {app&&<label className="check"><input type="checkbox" checked={remote} onChange={e=>authorize(e.target.checked)}/>Autorizo enviar o texto das {sources.length} fontes selecionadas ao Gemini para gerar este relatório.</label>}
      <button type="button" data-tour="reports-build" className="build-report" onClick={build}>{loading?'Gerando…':'Gerar prévia'}</button>
      </fieldset>
      {loading==='ia'&&<button type="button" className="secondary" onClick={()=>operation.current?.abort()}>Interromper geração</button>}
    </>}
    {error&&<p role="alert">{error}</p>}
  </section>
}
