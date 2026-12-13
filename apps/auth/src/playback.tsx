import {useBook} from './notebook'
import {segments,chapters} from './segments'
import {downloadFile} from './plan'
import {highlights,passages} from './passages'
import {useEffect,useMemo,useRef,useState} from 'react'
import {deviceMedia,type Media} from './media'
import {searchKey} from './search'
import {Split,Scissors,Star} from 'lucide-react'

export function Playback({cue,reading,media,scope,id,retain,onRetain,text,change}:{
  cue:{current:number|undefined};reading:boolean;media?:Media;scope:string;id?:string;retain:boolean;onRetain:(next:boolean)=>void
  text:string;change:(value:string)=>void
}){
  const [saved,setSaved]=useState<Media>()
  const [error,report]=useState('')
  const [url,source]=useState('')
  const [time,setTime]=useState(0)
  const [duration,setDuration]=useState(0)
  const player=useRef<HTMLAudioElement>(null)
  const [query,filter]=useState('')
  const [loop,repeat]=useState<number>()
  const [limit,more]=useState(40)
  const {book,patch:saveBook,undo,redo,canUndo,canRedo}=useBook()
  const {notes,original}=book
  const [replacement,replace]=useState('')
  const [comparison,compare]=useState(false)
  const [editing,edit]=useState<number>()
  const [chapter,choose]=useState('')
  const rows=useMemo(()=>segments(text),[text])
  const marks=useMemo(()=>rows.filter(r=>notes[r.key]?.label).map(r=>r.index),[notes,rows])
  const sections=useMemo(()=>chapters(rows,notes),[rows,notes])
  const current=sections.find(s=>s.row.key===chapter)??sections[0]
  const chapterText=current?text.slice(current.row.offset,current.until):''
  function annotate(key:string,patch:Record<string,string>){
    saveBook({notes:{...notes,[key]:{...notes[key],...patch}}})
  }
  const [onlyStars,star]=useState(false)
  const copy=media||saved
  useEffect(()=>{
    let ignore=false
    if(id&&scope.startsWith('user:'))deviceMedia(scope,id).then(m=>{if(!ignore)setSaved(m)}).catch(()=>{if(!ignore)report('Armazenamento local indisponível.')})
    return ()=>{ignore=true}
  },[scope,id])
  useEffect(()=>{
    if(!copy)return
    const src=URL.createObjectURL(copy.blob)
    source(src)
    return ()=>URL.revokeObjectURL(src)
  },[copy])
  const wave=useMemo(()=>{
    if(!copy)return []
    const width=Math.ceil(copy.peaks.length/180)||1
    const bars:number[]=[]
    for(let i=0;i<copy.peaks.length;i+=width){
      let height=0
      for(let j=i;j<i+width&&j<copy.peaks.length;j++)height=Math.max(height,copy.peaks[j])
      bars.push(Math.sqrt(height))
    }
    return bars
  },[copy])
  const lines=useMemo(()=>rows.map(r=>({...r,i:r.index,sec:r.start===undefined?-1:r.start/1000})),[rows])
  const loopRow=lines.find(l=>l.i===loop)
  const selected=useMemo(()=>lines.filter(l=>l.line.trim()&&(!onlyStars||marks.includes(l.i))&&(!query||searchKey(l.line).includes(searchKey(query)))),[lines,query,onlyStars,marks])
  let active=-1
  if(copy)for(const l of lines)if(l.sec>=0&&l.sec<=time)active=l.i
  function jump(sec:number,play=false){
    if(!player.current)return
    player.current.currentTime=Math.min(duration,Math.max(0,sec))
    if(play)void player.current.play().catch(()=>report('Não foi possível reproduzir o áudio.'))
  }
  useEffect(()=>{
    if(!url)return
    function seek(e?:Event){
      const offset=e?(e as CustomEvent<number>).detail:cue.current
      if(offset===undefined)return
      const row=lines.find(r=>r.offset<=offset&&r.offset+r.line.length>offset)
      if(row&&row.sec>=0&&player.current){repeat(undefined);player.current.currentTime=row.sec}
      cue.current=undefined
    }
    seek()
    window.addEventListener('recall-seek',seek)
    return ()=>window.removeEventListener('recall-seek',seek)
  },[lines,url,cue])
  function patch(i:number,value:string,count=1){
    const next=text.split('\n')
    next.splice(i,count,value)
    if(next.join('\n').length>100000){report('O texto excede o limite da conversa.');return}
    repeat(undefined)
    change(next.join('\n'))
  }
  const originals=original.split("\n"),revisions=text.split("\n")
  return <>
    {copy&&url&&<>
      <div className="peaks">{wave.map((h,i)=><i key={i} style={{height:Math.max(2,h*100)+'%',opacity:i/wave.length<time/duration?1:.38}}/>)}
        <input type="range" aria-label="Posição do áudio" min="0" max={duration} step=".01" value={time} onChange={e=>{repeat(undefined);jump(Number(e.target.value))}}/>
      </div>
      <audio ref={player} controls src={url} preload="metadata" onLoadedMetadata={e=>setDuration(Number.isFinite(e.currentTarget.duration)?e.currentTarget.duration:0)}
        onError={()=>report('O navegador não consegue reproduzir esta faixa.')}
        onTimeUpdate={e=>{
          const t=e.currentTarget.currentTime
          if(loopRow){
            const end=loopRow.end!==undefined?loopRow.end/1000:lines.find(l=>l.i>loopRow.i&&l.sec>loopRow.sec)?.sec??duration
            if(end&&t>=end){jump(loopRow.sec,true);return}
          }
          setTime(t)
        }}/>
      <div className="row-tools">
        <button type="button" className="secondary" onClick={()=>jump(time-5)}>−5 s</button>
        <button type="button" className="secondary" onClick={()=>jump(time+5)}>+5 s</button>
        <select aria-label="Velocidade do áudio" defaultValue="1" onChange={e=>{if(player.current)player.current.playbackRate=Number(e.target.value)}}>
          {[.5,.75,1,1.25,1.5,1.75,2].map(x=><option key={x} value={x}>{x}×</option>)}
        </select>
        <button type="button" className="secondary" aria-pressed={loop!==undefined} disabled={active<0&&loop===undefined} onClick={()=>{if(loop===undefined){repeat(active);jump(lines.find(l=>l.i===active)!.sec,true)}else repeat(undefined)}}>Repetir trecho</button>
        <a download={copy.blob instanceof File?copy.blob.name:'Recall.wav'} href={url}>Baixar original</a>
      </div>
      {saved&&id?<button type="button" className="text-button" onClick={async()=>{
        if(!confirm('Apagar a cópia deste navegador?'))return
        try{await deviceMedia(scope,id,null);setSaved(undefined)}catch{report('Não foi possível apagar o áudio.')}
      }}>Remover áudio deste navegador</button>:scope!=='guest'?<label className="check"><input type="checkbox" checked={retain} onChange={e=>onRetain(e.target.checked)}/>Guardar o arquivo neste navegador ao salvar. Não use em computador compartilhado.</label>:<small>Visitante · baixe o original antes de fechar a revisão.</small>}
    </>}
    {error&&<p role="alert">{error}</p>}
    {reading&&<div className="review-tools">
      <div className="row-tools">
        <button className="secondary" type="button" onClick={undo} disabled={!canUndo}>Desfazer</button>
        <button className="secondary" type="button" onClick={redo} disabled={!canRedo}>Refazer</button>
        <button className="secondary" type="button" aria-expanded={comparison} onClick={()=>compare(!comparison)}>Comparar versões</button>
      </div>
      {comparison&&<div className="revision-pair">
        <div><strong>Original neste dispositivo</strong><pre>{original.split('\n').map((line,i)=>line===revisions[i]?line+'\n':<del key={i}>{line+'\n'}</del>)}</pre>
        <button type="button" className="secondary" disabled={!original||original===text} onClick={()=>{if(confirm('Usar o original na edição?'))change(original)}}>Restaurar original</button></div>
        <div><strong>Revisada</strong><pre>{text.split('\n').map((line,i)=>line===originals[i]?line+'\n':<ins key={i}>{line+'\n'}</ins>)}</pre></div>
      </div>}
      {current&&<details className="cuts"><summary>Capítulos · {sections.length}</summary>
        <div className="chapter-list"><small>{current.manual?'Capítulos manuais':'Divisão local a cada 12 trechos. Use Revisar trechos para criar capítulos manuais.'}</small>
        <select aria-label="Capítulo" value={current.row.key} onChange={e=>choose(e.target.value)}>{sections.map((s,i)=><option value={s.row.key} key={s.row.key}>{s.row.stamp||'§ '+(i+1)} · {s.name}</option>)}</select>
        <p>{highlights(passages(chapterText)).slice(0,2).map(p=>p.body).join(' ')}</p>
        <div className="row-tools">{copy&&current.row.start!==undefined&&<button className="secondary" type="button" onClick={()=>jump(current.row.start!/1000,true)}>Ouvir capítulo</button>}
        <button type="button" className="secondary" onClick={()=>downloadFile(current.name,chapterText,'txt')}>Exportar capítulo</button>
        {current.manual&&<button type="button" className="secondary" onClick={()=>annotate(current.row.key,{chapter:''})}>Remover capítulo</button>}</div></div>
      </details>}
    </div>}
    {reading&&!!text.trim()&&<details className="cuts">
      <summary>Revisar trechos</summary>
      <div className="row-tools"><input aria-label="Buscar trecho" placeholder="Buscar na transcrição" value={query} onChange={e=>filter(e.target.value)}/>
        <button type="button" aria-pressed={onlyStars} className="secondary" onClick={()=>star(!onlyStars)}>Marcados</button>
      </div>
      {query&&<div className="row-tools"><input aria-label="Substituição" value={replacement} onChange={e=>replace(e.target.value)}/>
        <button type="button" disabled={!text.includes(query)} className="secondary" onClick={()=>{
          const next=text.split(query).join(replacement)
          if(next.length>100000){report('A substituição excede o limite.');return}
          if(confirm('Substituir todas as ocorrências exatas, incluindo nomes ou horários?'))change(next)
        }}>Substituir todas</button></div>}
      {!selected.length&&<small>Nenhum trecho encontrado.</small>}
      <div className="cut-list">
      {selected.slice(0,limit).map(({i,line,stamp,sec,key,body})=>{
        const next=lines.find(l=>l.i>i)
        const memo=notes[key]
        return <div key={i} className="cut" aria-current={active===i}>
          <div className="row-tools">
            <button type="button" disabled={!copy||sec<0} className="secondary" onClick={()=>{repeat(undefined);jump(sec,true)}}>{stamp||'§ '+(i+1)}</button>
            <button type="button" className="secondary" aria-pressed={!!memo?.label} aria-label={'Marcar trecho '+(i+1)} onClick={()=>annotate(key,{label:memo?.label?'':'Importante'})}><Star size={15}/></button>
            <button className="line-copy text-button" type="button" aria-expanded={editing===i} onClick={()=>edit(editing===i?undefined:i)}>{body||line}</button>
          </div>
          {editing===i&&<>
            <textarea rows={2} aria-label={'Trecho '+(i+1)} value={line} onChange={e=>patch(i,e.target.value)}/>
            <div className="row-tools"><button type="button" className="secondary" onClick={e=>{
              const pos=e.currentTarget.closest('.cut')!.querySelector('textarea')!.selectionStart
              if(pos>0&&pos<line.length)patch(i,line.slice(0,pos)+'\n'+line.slice(pos))
              else report('Posicione o cursor no meio do trecho para dividir.')
            }}><Scissors size={14}/>Dividir</button>
            {next&&<button type="button" className="secondary" onClick={()=>patch(i,line+' '+next.line,next.i-i+1)}><Split size={14}/>Unir</button>}
            <button type="button" className="secondary" onClick={()=>void navigator.clipboard.writeText(line).catch(()=>report('Cópia bloqueada.'))}>Copiar</button>
            <select aria-label="Marcação" value={memo?.label||''} onChange={e=>annotate(key,{label:e.target.value})}>
              <option value="">Sem marca</option>{['Importante','Revisar','Palavra incerta','Citação','Decisão','Termo técnico'].map(label=><option key={label}>{label}</option>)}
            </select></div>
            <input aria-label="Anotação" placeholder="Adicionar anotação" maxLength={800} value={memo?.note||''} onChange={e=>annotate(key,{note:e.target.value})}/>
            <input aria-label="Nome do capítulo" placeholder="Iniciar capítulo aqui" maxLength={90} value={memo?.chapter||''} onChange={e=>annotate(key,{chapter:e.target.value})}/>
          </>}
          {memo&&<small>{[memo.label,memo.note,memo.chapter].filter(Boolean).join(' · ')}</small>}
        </div>
      })}
      {selected.length>limit&&<button type="button" onClick={()=>more(limit+40)}>Mais trechos</button>}
      </div>
    </details>}
  </>
}
