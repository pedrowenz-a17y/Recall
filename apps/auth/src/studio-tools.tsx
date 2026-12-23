import {BookOpen,FileDown,Search,MessageSquare,Users,AlignLeft,Highlighter,Quote,FileCheck2,Scissors,Shield,Subtitles} from 'lucide-react'
import {captions,segments} from './segments'
import {lazy,Suspense,useMemo,useState} from 'react'
import {passages,highlights} from './passages'
import {storage,read} from './personal'
import {searchKey} from './search'
import {ReportPanel} from './report-panel'
import {topics,type Source} from './reports'
import type {View} from './views'
import {downloadFile} from './plan'
const Graph=lazy(()=>import('./graph'))
type Row=Source&{id:string}
type Props={app?:import('firebase/app').FirebaseApp;ask:(prompt:string)=>void;scope:string;id?:string;current:Source;others:Row[];view:View;navigate:(v:View)=>void;visit:(id:string)=>void;reveal:(a:number,b:number)=>void}
type Link={a:string;b:string;reason:string}
function store(scope:string,key:string,value:unknown){
  try{storage(scope).setItem('recall:'+scope+':'+key,JSON.stringify(value));return true}
  catch{alert('Não foi possível gravar neste navegador.');return false}
}
function Connections({scope,current,id,others,visit}:Props){
  const [links,set]=useState<Link[]>(()=>read(scope,'links')||[])
  const [target,choose]=useState('')
  const [reason,describe]=useState('')
  const [suggestion,suggest]=useState<string>()
  const connected=others.map(s=>({...s,link:links.find(l=>l.a===id&&l.b===s.id||l.b===id&&l.a===s.id)}))
    .filter(s=>s.link).sort((a,b)=>(a.updated??0)-(b.updated??0))
  const available=others.filter(s=>!connected.some(c=>c.id===s.id))
  const selected=available.find(s=>s.id===target)
  if(!id)return <p data-tour="links-source">Salve a conversa para criar uma conexão.</p>
  function save(next:Link[]){if(store(scope,'links',next)){set(next);choose('');describe('');suggest(undefined)}}
  return <section className="precision">
    <h2 data-tour={connected.length?undefined:"links-history"}>Conexões</h2>
    <p>Escolha uma conversa para comparar os termos aqui no dispositivo.</p>
    <div className="row-tools">
      <select data-tour="links-source" value={target} aria-label="Conversa relacionada" onChange={e=>{choose(e.target.value);suggest(undefined);describe('')}}>
        <option value="">Selecionar conversa</option>{available.map(s=><option key={s.id} value={s.id}>{s.title}</option>)}
      </select>
      <button type="button" className="secondary" data-tour="links-compare" disabled={!selected} onClick={()=>{
        const theirs=new Set(topics(passages(selected!.text)))
        suggest(topics(passages(current.text)).filter(t=>theirs.has(t)).slice(0,6).join(', '))
      }}>Comparar termos</button>
    </div>
    {suggestion!==undefined&&<div className="row-tools">
      <span>{suggestion?'Em comum · '+suggestion:'Sem termos em comum.'}</span>
      {suggestion&&<button type="button" className="secondary" onClick={()=>{describe(suggestion);suggest(undefined)}}>Usar como motivo</button>}
      <button type="button" className="secondary" onClick={()=>suggest(undefined)}>Descartar sugestão</button>
    </div>}
    {selected&&<div className="row-tools">
      <input maxLength={110} aria-label="Motivo da conexão" placeholder="Motivo da conexão" value={reason} onChange={e=>describe(e.target.value)}/>
      <button type="button" onClick={()=>save([...links,{a:id,b:target,reason:reason.trim()||'Conversas relacionadas'}])}>Conectar</button>
    </div>}
    {!!connected.length&&<>
      <Suspense fallback={<small>Carregando mapa…</small>}><Graph key={connected.map(s=>s.id).join()} title={current.title} branches={connected.map(s=>({label:s.title,detail:s.link!.reason,open:()=>visit(s.id)}))}/></Suspense>
      <h3 data-tour="links-history">Por última alteração</h3>
      {connected.map(s=><div className="row-tools" key={s.id}>
        {s.updated&&<time>{new Date(s.updated).toLocaleDateString('pt-BR')}</time>}
        <button type="button" className="secondary" onClick={()=>visit(s.id)}>{s.title}</button>
        <span>{s.link!.reason}</span>
        <button type="button" className="text-button" onClick={()=>save(links.filter(l=>l!==s.link))}>Desconectar</button>
      </div>)}
    </>}
  </section>
}

type Filter={name:string;query:string}
const categories=['Pesquisa','Pesquisa','Pesquisa','Revisão','Análise','Análise','Análise','Análise','Exportação','Revisão','Revisão']
const local=['Buscar citações','Assuntos frequentes','Palavras no contexto','Limpar repetições','Por participante','Perguntas da conversa','Decisões e tarefas','Resumo breve','Legendas','Mascarar dados','Glossário pessoal']
const skillInfo=[
  [Quote,'Localizar uma fala e conferir sua origem.'],[Highlighter,'Termos recorrentes na conversa.'],
  [Search,'Buscar expressões no contexto.'],[Scissors,'Remover palavras duplicadas em uma cópia.'],
  [Users,'Agrupar falas por prefixos do texto.'],[MessageSquare,'Localizar perguntas pelo sinal de interrogação.'],
  [FileCheck2,'Selecionar possíveis decisões e ações.'],[AlignLeft,'Selecionar três trechos de destaque.'],
  [Subtitles,'Exportar intervalos existentes em SRT ou VTT.'],[Shield,'Revisar dados pessoais em uma cópia.'],
  [BookOpen,'Conferir termos e grafias preferidas.']
] as const
type Recipe={name:string;prompt:string}
function Catalog({current,navigate,scope,id,reveal,others,visit,app,ask:send}:Props){
  const [filters,set]=useState<Filter[]>(()=>read(scope,'filters')||[])
  const [recipes,setRecipes]=useState<Recipe[]>(()=>read(scope,'recipes')||[])
  const [glossary,define]=useState<string>(()=>read(scope,'glossary')||'')
  const [manual,redact]=useState('')
  const [copy,revise]=useState('')
  const [checked,check]=useState(false)
  const lines=useMemo(()=>segments(current.text),[current.text])
  const [category,filterBy]=useState('Todas')
  const [action,select]=useState(0)
  const [query,ask]=useState('')
  const [other,choose]=useState('')
  const [history,remember]=useState<string[]>(()=>id?read(scope,'history:'+id)||[]:[])
  const parts=useMemo(()=>passages(current.text),[current.text])
  const terms=useMemo(()=>topics(parts),[parts])
  const extra=others.find(s=>s.id===other)
  const keys=searchKey(query).split(/\W+/).filter(k=>k.length>2&&!['que','foi','sobre','qual','quais','para','uma','como','falado','por','dos','das'].includes(k))
  const hits=(items:typeof parts)=>items.filter(p=>keys.some(k=>searchKey(p.body).includes(k)))
  const matches=action===5?parts.filter(p=>p.body.endsWith('?')):action===6?parts.filter(p=>p.action):action===7?highlights(parts).slice(0,3):hits(parts)
  const second=action===0&&extra?hits(passages(extra.text)):[]
  const cleaned=current.text.replace(/\b([\p{L}]+)(?:[ \t]+\1\b)+/giu,'$1').replace(/[ \t]+([.,?!])/g,'$1')
  const people=[...new Set(lines.flatMap(row=>row.speaker?[row.speaker]:[]))]
  const replace=()=>glossary.split('\n').reduce((t,rule)=>{
    const [from,to]=rule.split('=>').map(v=>v.trim())
    if(!from||!to||!t.includes(from))return t
    const pieces=t.split(from)
    return t.length+(pieces.length-1)*(to.length-from.length)>100000?t:pieces.join(to)
  },current.text)
  const output=action===10?replace():action===1?terms.slice(0,20).join(' · '):action===3?cleaned:action===4?lines.filter(l=>query&&l.speaker===query).map(l=>l.line).join('\n'):undefined
  const result=output??[...matches,...second].map(p=>(p.time?'['+p.time+'] ':'')+p.body).join('\n')
  const [message,notify]=useState('')
  function run(i:number,q=''){
    ask(q);select(i);notify('');check(false)
    if(i===9)revise(current.text.replace(/[\w.+-]+@[\w.-]+\.\w+|(?:\+?\d[\d ()./-]{7,}\d)/g,'[oculto]'))
    const next=[local[i],...history.filter(h=>h!==local[i])].slice(0,5)
    remember(next);if(id)store(scope,'history:'+id,next)
  }
  return <section className="precision">
    <h2>Skills do Recall</h2>
    <p>{current.title||'Transcrição atual'} · Ferramentas locais</p>
    <label className="row-tools">Categoria
      <select data-tour="skills-category" value={category} onChange={e=>filterBy(e.target.value)}>
        <option>Todas</option>
        {Array.from(new Set(categories)).map(name=><option key={name}>{name}</option>)}
      </select>
    </label>
    <div className="skill-grid">
      {local.map((name,i)=>{
        if(category!=='Todas'&&categories[i]!==category)return null
        const [Icon,hint]=skillInfo[i]
        return <button type="button" className="secondary" key={i} data-tour={i===(category==="Todas"?0:categories.indexOf(category))?"skills-example":undefined} aria-pressed={action===i} onClick={()=>run(i)}>
          <Icon size={18}/><span>{name}<small>{hint}</small></span>
        </button>
      })}
      {(category==='Todas'||category==='Exportação')&&<button type="button" className="secondary" onClick={()=>navigate('reports')}><FileDown size={18}/>Gerar relatório</button>}
    </div>
    <div className="row-tools">
      {([['map','Mapa interativo'],['report','Criar ata'],['links','Comparar conversas']] as const).map(([v,t])=><button className="secondary" type="button" key={v} onClick={()=>navigate(v)}>{t}</button>)}
      {filters.map((f,i)=><button className="secondary" type="button" key={i} onClick={()=>run(0,f.query)}>★ {f.name}</button>)}
    </div>
    <details><summary>Instruções personalizadas · Gemini</summary>
      <small>{app?'Abra no assistente e confira as fontes antes de autorizar.':'Gemini não configurado. Você pode preparar instruções neste navegador.'}</small>
      <div className="row-tools">
        {app&&<><button type="button" className="secondary" onClick={()=>send('Sugira correções de reconhecimento nos trechos fornecidos. Mostre a fala, a hipótese e o motivo sem inventar palavras.')}>Revisão contextual</button>
        <button type="button" className="secondary" onClick={()=>send('Traduza para inglês somente os trechos fornecidos, mantendo o código de cada trecho e distinguindo a tradução do original.')}>Traduzir trechos</button></>}
        <button type="button" className="secondary" onClick={()=>{
          const name=prompt('Nome da Skill')?.trim().slice(0,56)
          if(!name)return
          const instruction=prompt('Instruções, idioma e formato do resultado')?.trim().slice(0,1100)
          if(!instruction)return
          const next=[...recipes,{name,prompt:instruction}]
          if(store(scope,'recipes',next))setRecipes(next)
        }}>Nova Skill</button>
      </div>
      {recipes.map((r,i)=><div key={i} className="row-tools"><b>{r.name}</b><span>{r.prompt}</span>
        {app&&<button type="button" className="secondary" onClick={()=>send(r.prompt)}>Abrir no assistente</button>}
        <button type="button" className="secondary" onClick={()=>{const next=recipes.filter(v=>v!==r);if(confirm('Excluir instrução?')&&store(scope,'recipes',next))setRecipes(next)}}>Excluir</button>
      </div>)}
    </details>
    <section className="skill-results" key={action}>
    <h3 data-tour="skills-result">{local[action]}</h3>
    {action===8&&(captions(lines,false)?<div className="row-tools">{(['srt','vtt'] as const).map(ext=><button key={ext} type="button" onClick={()=>downloadFile(current.title,captions(lines,ext==='vtt')!,ext)}>{ext.toUpperCase()}</button>)}</div>:<p>É preciso ter início e fim válidos em todos os trechos, em ordem. Importe SRT ou VTT.</p>)}
    {action===9&&<>
      <p>Confira nomes, endereços, telefones, documentos e e-mails. A detecção automática pode deixar dados visíveis.</p>
      <div className="row-tools"><input aria-label="Texto para ocultar" placeholder="Nome ou endereço" value={manual} onChange={e=>redact(e.target.value)}/>
        <button type="button" disabled={!manual.trim()||!copy.includes(manual)} onClick={()=>{revise(copy.split(manual).join('[oculto]'));check(false);redact('')}}>Mascarar</button>
      </div>
      <textarea aria-label="Cópia para revisão" rows={7} value={copy} onChange={e=>{revise(e.target.value);check(false)}}/>
      <label className="check"><input type="checkbox" checked={checked} onChange={e=>check(e.target.checked)}/>Revisei os dados visíveis</label>
      <button type="button" disabled={!checked||!copy.trim()} onClick={()=>downloadFile('Cópia revisada',copy,'txt')}>Exportar cópia</button>
    </>}
    {action===10&&<>
      <p>Uma correção por linha, por exemplo “recalque =&gt; Recall”. Confira as trocas na cópia abaixo.</p>
      <textarea rows={4} aria-label="Glossário" maxLength={6000} value={glossary} onChange={e=>define(e.target.value)}/>
      <div className="row-tools">
        <button type="button" onClick={()=>{if(store(scope,'glossary',glossary))notify('Glossário salvo neste navegador.')}}>Guardar glossário</button>
        <button type="button" className="secondary" onClick={()=>downloadFile('Glossário',glossary,'txt')}>Baixar glossário</button>
        <label className="secondary import-file">Importar glossário<input type="file" accept=".txt" onChange={async e=>{
          const file=e.target.files?.[0]
          if(!file||file.size>6000){notify('Escolha um TXT de até 6 KB.');return}
          try{define(await file.text())}catch{notify('Falha na leitura do glossário.')}
        }}/></label>
      </div>
    </>}
    {(action===0||action===2)&&<>
      <div className="row-tools">
        <input aria-label="Pergunta ou termos" maxLength={240} placeholder="O que foi falado sobre o roteiro?" value={query} onChange={e=>ask(e.target.value)}/>
        <button type="button" className="secondary" disabled={!query.trim()} onClick={()=>{
          const name=prompt('Nome da busca personalizada')?.trim().slice(0,36)
          if(!name)return
          const next=[...filters,{name,query}]
          if(store(scope,'filters',next))set(next)
        }}>Salvar busca</button>
        {filters.some(f=>f.query===query)&&<button className="secondary" type="button" onClick={()=>{
          const next=filters.filter(f=>f.query!==query);if(store(scope,'filters',next))set(next)
        }}>Remover busca</button>}
      </div>
      <div className="row-tools">{terms.slice(0,6).map(t=><button type="button" key={t} className="secondary" onClick={()=>ask(t)}>{t}</button>)}</div>
      {action===0&&<select aria-label="Fonte adicional" value={other} onChange={e=>choose(e.target.value)}><option value="">Somente esta conversa</option>{others.map(o=><option key={o.id} value={o.id}>{o.title}</option>)}</select>}
    </>}
    {action===4&&<select aria-label="Participante identificado" value={query} onChange={e=>ask(e.target.value)}><option value="">{people.length?'Escolher participante':'Nenhum nome identificado'}</option>{people.map(n=><option key={n}>{n}</option>)}</select>}
    {action!==8&&action!==9&&(output!==undefined?<p className="clean-copy">{output}</p>:<>
      {matches.slice(0,50).map(p=><button type="button" className="source-row" key={p.start} onClick={()=>reveal(p.start,p.start+p.body.length)}>{p.time&&<time>{p.time}</time>}{p.body}</button>)}
      {extra&&second.slice(0,20).map(p=><button type="button" className="source-row" key={'s'+p.start} onClick={()=>visit(extra.id)}>{extra.title} · {p.time} {p.body}</button>)}
      {!result&&(query||action>4)&&<p>Não encontrei trechos correspondentes.</p>}
    </>)}
    {action!==8&&action!==9&&!!result&&<div className="row-tools"><button type="button" className="secondary" onClick={()=>void navigator.clipboard.writeText(result).then(()=>notify('Resultado copiado.')).catch(()=>notify('Cópia bloqueada.'))}>Copiar resultado</button>
      <button type="button" className="secondary" onClick={()=>downloadFile(current.title+' - '+local[action],result,'txt')}>Exportar resultado</button>
      <small role="status">{message}</small></div>}
    </section>
    {history.length>0&&<small>Recentes · {history.join(' · ')}</small>}
  </section>
}
export default function Studio(props:Props){
  if(props.view==='reports')return <ReportPanel {...props}/>
  if(props.view==='links')return <Connections {...props}/>
  return <Catalog {...props}/>
}
