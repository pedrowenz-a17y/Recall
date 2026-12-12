import {useEffect,useMemo,useRef,useState} from 'react'
import {deviceMedia,type Media} from './media'
import {searchKey} from './search'
import {Split,Scissors,Star} from 'lucide-react'

export function Playback({media,scope,id,retain,onRetain,text,change}:{
  media?:Media;scope:string;id?:string;retain:boolean;onRetain:(next:boolean)=>void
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
  const [marks,mark]=useState<number[]>([])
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
  const lines=useMemo(()=>text.split('\n').map((line,i)=>{
    const stamp=line.match(/^\[?(\d{1,5}:\d\d(?::\d\d)?)(?:[.,]\d+)?(?:–[\d:.,]+)?\]?\s*/)?.[1]
    return {line,i,stamp,sec:stamp?stamp.split(':').reduce((v,x)=>60*v+Number(x),0):-1}
  }),[text])
  const selected=useMemo(()=>lines.filter(l=>l.line.trim()&&(!onlyStars||marks.includes(l.i))&&(!query||searchKey(l.line).includes(searchKey(query)))),[lines,query,onlyStars,marks])
  let active=-1
  if(copy)for(const l of lines)if(l.sec>=0&&l.sec<=time)active=l.i
  function jump(sec:number,play=false){
    if(!player.current)return
    player.current.currentTime=Math.min(duration,Math.max(0,sec))
    if(play)void player.current.play().catch(()=>report('Não foi possível reproduzir o áudio.'))
  }
  function patch(i:number,value:string,count=1){
    const next=text.split('\n')
    next.splice(i,count,value)
    if(next.join('\n').length>100000){report('O texto excede o limite da conversa.');return}
    if(value.includes('\n')||count>1){repeat(undefined);mark([])}
    change(next.join('\n'))
  }
  return <>
    {copy&&url&&<>
      <div className="peaks">{wave.map((h,i)=><i key={i} style={{height:Math.max(2,h*100)+'%',opacity:i/wave.length<time/duration?1:.38}}/>)}
        <input type="range" aria-label="Posição do áudio" min="0" max={duration} step=".01" value={time} onChange={e=>{repeat(undefined);jump(Number(e.target.value))}}/>
      </div>
      <audio ref={player} controls src={url} preload="metadata" onLoadedMetadata={e=>setDuration(Number.isFinite(e.currentTarget.duration)?e.currentTarget.duration:0)}
        onError={()=>report('O navegador não consegue reproduzir esta faixa.')}
        onTimeUpdate={e=>{
          const t=e.currentTarget.currentTime
          if(loop!==undefined&&lines[loop]){
            const end=lines.find(l=>l.i>loop&&l.sec>lines[loop].sec)?.sec??duration
            if(end&&t>=end){jump(lines[loop].sec,true);return}
          }
          setTime(t)
        }}/>
      <div className="row-tools">
        <button type="button" className="secondary" onClick={()=>jump(time-10)}>−10 s</button>
        <button type="button" className="secondary" onClick={()=>jump(time+10)}>+10 s</button>
        <select aria-label="Velocidade do áudio" defaultValue="1" onChange={e=>{if(player.current)player.current.playbackRate=Number(e.target.value)}}>
          {[.5,.75,1,1.25,1.5,1.75,2].map(x=><option key={x} value={x}>{x}×</option>)}
        </select>
        <button type="button" className="secondary" aria-pressed={loop!==undefined} disabled={active<0&&loop===undefined} onClick={()=>{if(loop===undefined){repeat(active);jump(lines[active].sec,true)}else repeat(undefined)}}>Repetir trecho</button>
        <a download={copy.blob instanceof File?copy.blob.name:'Recall.wav'} href={url}>Baixar original</a>
      </div>
      {saved&&id?<button type="button" className="text-button" onClick={async()=>{
        if(!confirm('Apagar a cópia deste navegador?'))return
        try{await deviceMedia(scope,id,null);setSaved(undefined)}catch{report('Não foi possível apagar o áudio.')}
      }}>Remover áudio deste navegador</button>:scope!=='guest'?<label className="check"><input type="checkbox" checked={retain} onChange={e=>onRetain(e.target.checked)}/>Guardar o arquivo neste navegador ao salvar. Não use em computador compartilhado.</label>:<small>Visitante · baixe o original antes de fechar a revisão.</small>}
    </>}
    {error&&<p role="alert">{error}</p>}
    {!!text.trim()&&<details className="cuts">
      <summary>Revisar trechos</summary>
      <div className="row-tools"><input aria-label="Buscar trecho" placeholder="Buscar na transcrição" value={query} onChange={e=>filter(e.target.value)}/>
        <button type="button" aria-pressed={onlyStars} className="secondary" onClick={()=>star(!onlyStars)}>Marcados nesta revisão</button>
      </div>
      {!selected.length&&<small>Nenhum trecho encontrado.</small>}
      <div className="cut-list">
      {selected.slice(0,limit).map(({i,line,stamp,sec})=>{
        let j=i+1
        while(j<lines.length&&!lines[j].line.trim())j++
        const next=lines[j]
        return <div key={i} className="cut" aria-current={active===i}>
          <div className="row-tools">
            <button type="button" disabled={!copy||sec<0} className="secondary" onClick={()=>{repeat(undefined);jump(sec,true)}}>{stamp||'§ '+(i+1)}</button>
            <button type="button" className="secondary" aria-pressed={marks.includes(i)} aria-label={'Marcar trecho '+(i+1)} onClick={()=>mark(a=>a.includes(i)?a.filter(k=>k!==i):[...a,i])}><Star size={15}/></button>
            <button type="button" className="secondary" onClick={e=>{
              const pos=e.currentTarget.closest('.cut')!.querySelector('textarea')!.selectionStart
              if(pos>0&&pos<line.length)patch(i,line.slice(0,pos)+'\n'+line.slice(pos))
              else report('Posicione o cursor no meio do trecho para dividir.')
            }}><Scissors size={14}/>Dividir</button>
            {next&&<button type="button" className="secondary" onClick={()=>patch(i,line+' '+next.line,next.i-i+1)}><Split size={14}/>Unir</button>}
          </div>
          <textarea rows={2} aria-label={'Trecho '+(i+1)} value={line} onChange={e=>patch(i,e.target.value)}/>
        </div>
      })}
      {selected.length>limit&&<button type="button" onClick={()=>more(limit+40)}>Mais trechos</button>}
      </div>
    </details>}
  </>
}
