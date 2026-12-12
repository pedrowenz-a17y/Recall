import {animate} from 'motion/mini'
import {useEffect,useRef,useState} from 'react'
import {FileDown} from 'lucide-react'
import {assemble,formats,groups,presets,renderReport,safety,templates,type Format,type ReportData,type Source} from './reports'

export function ReportPanel({current,others}:{current:Source;others:(Source&{id:string})[]}){
  const [template,choose]=useState(0)
  const [sections,select]=useState(presets[0])
  const [title,rename]=useState(current.title)
  const [theme,style]=useState(0)
  const [detail,level]=useState(1)
  const [en,lang]=useState(false)
  const [cover,setCover]=useState(false)
  const [brand,setBrand]=useState(true)
  const [ids,pick]=useState<string[]>([])
  const [preview,show]=useState<ReportData>()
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
  const sources=[current,...others.filter(s=>ids.includes(s.id))]
  function build(){
    fail('')
    if(!current.text.trim()||!title.trim()){fail('Informe o título e a transcrição.');return}
    if(template===7&&sources.length<2){fail('Selecione outra conversa para comparar.');return}
    if(sources.reduce((n,s)=>n+s.text.length,0)>500000){fail('Use até 500 mil caracteres por relatório.');return}
    const data=assemble(sources,template,detail,sections,en)
    if(!data.sections.length){fail('Nenhum trecho corresponde a essas seções. Selecione outra seção.');return}
    show({title,theme,en,cover,brand,review:template===6,...data})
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
        <button type="button" className="secondary" disabled={!!loading} onClick={()=>{if(confirm('Voltar às opções descarta as edições da prévia. Continuar?')){show(undefined);fail('')}}}>Alterar opções</button>
        {formats.map(f=><button className="secondary" type="button" key={f} disabled={!!loading} onClick={()=>void save(f)}><FileDown size={15}/>{loading===f?'Gerando…':f.toUpperCase()}</button>)}
      </div>
      <small>Edite antes de baixar. A prévia fica aberta só nesta aba do editor.</small>
      <article ref={paper} className="pages" data-style={theme}>
        {brand&&<b>RECALL</b>}
        <input aria-label="Título da prévia" maxLength={140} value={preview.title} onChange={e=>show({...preview,title:e.target.value})}/>
        {preview.review&&<p>{safety(preview)}</p>}
        {preview.sources.map((s,i)=><p key={i}>[{i+1}] {s}</p>)}
        {preview.sections.map((s,i)=><div key={i}>
          <input aria-label={'Seção '+(i+1)} value={s.name} maxLength={100} onChange={e=>show({...preview,sections:preview.sections.map((v,j)=>i===j?{...v,name:e.target.value}:v)})}/>
          <textarea aria-label={'Conteúdo '+(i+1)} rows={Math.min(14,s.body.split('\n').length+2)} value={s.body} onChange={e=>show({...preview,sections:preview.sections.map((v,j)=>i===j?{...v,body:e.target.value}:v)})}/>
        </div>)}
        <button type="button" onClick={()=>show({...preview,sections:[...preview.sections,{name:en?'Notes':'Observações',body:''}]})}>Adicionar seção</button>
      </article>
    </>:<>
      <p>Organize trechos das conversas e revise o texto antes de baixar.</p>
      <div className="report-fields">
        <label>Nome do relatório<input value={title} maxLength={140} onChange={e=>rename(e.target.value)}/></label>
        <label>Modelo<select value={template} onChange={e=>{const t=+e.target.value;choose(t);select(presets[t]);level([2,8].includes(t)?2:t===1?0:1)}}>
          {templates.map((v,i)=><option key={v} value={i}>{v}</option>)}</select></label>
        <label>Detalhamento<select value={detail} onChange={e=>level(+e.target.value)}><option value={0}>Breve</option><option value={1}>Padrão</option><option value={2}>Completo</option></select></label>
        <label>Estilo<select value={theme} onChange={e=>style(+e.target.value)}><option value={0}>Minimalista</option><option value={1}>Corporativo</option><option value={2}>Acadêmico</option></select></label>
        <label>Idioma dos títulos<select value={Number(en)} onChange={e=>lang(!!+e.target.value)}><option value={0}>Português</option><option value={1}>Inglês</option></select></label>
      </div>
      <div className="row-tools">
        <label className="check"><input type="checkbox" checked={cover} onChange={()=>setCover(!cover)}/>Capa</label>
        <label className="check"><input type="checkbox" checked={brand} onChange={()=>setBrand(!brand)}/>Marca Recall</label>
      </div>
      <details open={template===7}><summary>Fontes · {sources.length}</summary>
        <p>{current.title||'Conversa atual'}</p>
        {others.map(s=><label key={s.id} className="check"><input type="checkbox" checked={ids.includes(s.id)} onChange={e=>pick(e.target.checked?[...ids,s.id]:ids.filter(id=>id!==s.id))}/>{s.title}</label>)}
      </details>
      <details open={template===9}><summary>Seções · {sections.length}</summary>
        <div className="row-tools">{groups.map((name,i)=><label key={i} className="check"><input type="checkbox" checked={sections.includes(i)} onChange={()=>select(toggle(sections,i))}/>{name}</label>)}</div>
      </details>
      <button type="button" className="build-report" onClick={build}>Gerar prévia</button>
    </>}
    {error&&<p role="alert">{error}</p>}
  </section>
}
