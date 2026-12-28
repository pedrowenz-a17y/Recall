import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft, ArrowRight, Check, GraduationCap, RotateCcw, X } from 'lucide-react'
import { useTourProgress } from './tour-progress'
import './tour.css'

type Stop = { target: string; title: string; body: string; place: string }
export type TourPage = {id:string; label:string; steps:Stop[]}
const web: Stop[] = [
  {target:'record', title:'Grave pelo microfone', place:'Nova transcrição → Iniciar gravação',
    body:'Com autorização, escolha Iniciar gravação. Selecione Português e Whisper Small. Prepare a transcrição e teste o microfone antes de começar.'},
  {target:'meeting', title:'Capture uma reunião', place:'Nova transcrição → Capturar reunião',
    body:'Escolha a aba da chamada e marque Compartilhar áudio. Inclua o microfone para registrar também a sua voz. Use fones para evitar eco.'},
  {target:'file', title:'Transcreva um arquivo', place:'Nova transcrição → Importar áudio ou vídeo',
    body:'Já tem a gravação? Importe o áudio ou vídeo e confira a transcrição. Revise nomes, números e trechos sinalizados.'},
  {target:'review', title:'Revise antes de fechar', place:'Nova transcrição → Revisar e copiar',
    body:'Revisar e copiar é temporário. Para guardar o texto, use Salvar conversa com uma conta verificada ou baixe o TXT. Descartar e fechar apaga a revisão.'},
  {target:'conversations', title:'Encontre suas conversas', place:'Menu → Conversas',
    body:'Após salvar, confira o título em Conversas. Use Buscar para localizar um trecho. Como visitante, exporte o texto antes de sair ou recarregar.'},
  {target:'tools', title:'Do texto ao relatório', place:'Menu → Ferramentas',
    body:'Explore Resumo e Mapa mental para organizar as ideias. Abra uma conversa e use Relatórios para revisar as seções e exportar em PDF ou Word.'}
]
const windows: Stop[] = [
  {target:'connect', title:'Conecte a extensão', place:'Início → Conectar extensão',
    body:'No Chrome, abra chrome://extensions, ative o modo do desenvolvedor e carregue a pasta indicada pelo Recall. Faça o pareamento e confira se aparece Extensão conectada.'},
  {target:'record', title:'Transcreva uma chamada', place:'Início → Transcrever áudio',
    body:'Peça autorização. Selecione a aba da chamada no Chrome e compartilhe o áudio. Inclua o microfone. Ao terminar, mantenha a aba aberta até a fila acabar. Revise e salve o texto.'},
  {target:'file', title:'Aproveite uma transcrição', place:'Início → Importar transcrição',
    body:'Abra um arquivo de texto ou escolha Inserir texto para colar a conversa. Confira o título e os trechos antes de guardar.'},
  {target:'history', title:'Retome uma conversa', place:'Barra lateral → Buscar conversas',
    body:'Confira o registro em Conversas recentes. Para reencontrá-lo depois, pesquise pelo título ou por um trecho e selecione o resultado.'},
  {target:'models', title:'Prepare o assistente', place:'Barra lateral → Modelos de IA',
    body:'O Whisper Large v3 Turbo já transcreve a fala. Para fazer perguntas sobre o texto, selecione um modelo instalado ou baixe o Qwen ou o Granite e clique em Salvar modelos.'},
  {target:'skills', title:'Conheça as Skills', place:'Barra lateral → Biblioteca de Skills',
    body:'Veja as instruções disponíveis para analisar conversas. Abra a conversa desejada e escolha uma Skill. Confira o resultado no texto original.'}
]

export function useTour(desktop = false, prepare?:()=>void, page?:TourPage, enabled=true) {
  const {id,label,steps} = page ?? {id:'home',label:'Início',steps:desktop ? windows : web}
  const {pages,save,automatic} = useTourProgress(desktop)
  const trigger = useRef<HTMLButtonElement>(null)
  const seen = !!pages[id]
  const progress = Math.min(pages[id]?.step ?? 0,steps.length)
  const finished = progress===steps.length
  const [active,setActive] = useState<string>()
  const open = active===id && !finished
  useLayoutEffect(()=>{setActive(undefined)},[id])
  useLayoutEffect(()=>{if (!enabled) setActive(undefined)},[enabled])
  function move(step:number) {
    save(id,{label,step,total:steps.length})
    if (step===steps.length) setActive(undefined)
  }
  function start() {
    prepare?.()
    if (finished || !seen) move(0)
    setActive(id)
  }
  // Keep the delay independent of progress updates and inline callbacks.
  const firstVisit = useEffectEvent(()=>{
    if (!enabled || !automatic || seen || open) return
    const button=trigger.current
    if (button && !button.getClientRects().length) return
    const modal=button?.closest('dialog')
    if (Array.from(document.querySelectorAll('dialog[open]')).some(node=>node!==modal)) return
    start()
  })
  useEffect(()=>{
    if (!enabled || !automatic || seen || open) return
    // Don't interrupt typing or a recording started during the page transition.
    let timer:number
    const cancel=()=>window.clearTimeout(timer)
    function show() {
      if (document.querySelector('.launch-intro,.opening')) {
        timer=window.setTimeout(show,300)
      } else firstVisit()
    }
    timer=window.setTimeout(show,350)
    document.addEventListener('input',cancel,true)
    return ()=>{
      cancel()
      document.removeEventListener('input',cancel,true)
    }
  },[id,enabled,automatic,seen,open])
  const meter = !finished && <button className="tour-launch" type="button" title={'Tutorial · '+label} aria-label="Tutorial"
    aria-description={label+' · '+progress+' de '+steps.length+' etapas concluídas'} onClick={start}>
    <GraduationCap size={19}/>
    <span>Tutorial{page && <em>{label}</em>}</span><small>{progress}/{steps.length}</small>
    <progress aria-label="Progresso do tutorial" value={progress} max={steps.length}/>
  </button>
  const dialog = open && createPortal(<TourDialog key={id} label={label} steps={steps} index={progress} move={move} dismiss={()=>setActive(undefined)}/>,document.body)
  return { trigger, meter, dialog, start, finished, progress, replay: finished ? start : undefined, target: open ? steps[progress].target : undefined }
}

export function PageGuide({page,desktop=false}:{page:TourPage;desktop?:boolean}) {
  const tour=useTour(desktop,undefined,page)
  if(tour.finished) return null
  return <>
    <button ref={tour.trigger} type="button" className="page-guide" aria-label={'Tutorial · '+page.label} onClick={tour.start}>
      <GraduationCap size={16}/> Tutorial <small>{tour.progress}/{page.steps.length}</small>
    </button>
    {tour.dialog}
  </>
}

export function GuideSettings({desktop=false}:{desktop?:boolean}) {
  const {pages,save,automatic,setAutomatic}=useTourProgress(desktop)
  const [restored,setRestored]=useState('')
  const done=Object.entries(pages).filter(([,p])=>p.step===p.total)
  return <>
    <label className="guide-automatic">
      <input type="checkbox" checked={automatic} onChange={e=>setAutomatic(e.currentTarget.checked)}/>
      Abrir tutoriais na primeira visita a cada área
    </label>
    {done.length>0 && <details className="guide-settings">
      <summary>Tutoriais concluídos ({done.length})</summary>
      <p>Reative o guia para vê-lo de novo na página correspondente.</p>
      {done.map(([id,page])=><button className="secondary" type="button" key={id}
        onClick={()=>{save(id);setRestored(page.label)}}>
        <RotateCcw size={14}/> Reativar · {page.label}
      </button>)}
    </details>}
    {restored && <small role="status">Tutorial reativado em {restored}.</small>}
  </>
}

function TourDialog({label,steps,index,move,dismiss}:{label:string;steps:Stop[];index:number;move:(i:number)=>void;dismiss:()=>void}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const step = steps[index]
  const last = index === steps.length-1
  useLayoutEffect(()=>{
    const node = dialog.current!
    node.showModal()
    return ()=>node.close()
  },[])
  useLayoutEffect(()=>{
    // Some tools load lazily, and the profile can cover a mounted editor.
    const find=()=>Array.from(document.querySelectorAll<HTMLElement>('[data-tour="'+step.target+'"]'))
      .find(el=>el.getClientRects().length && getComputedStyle(el).visibility==='visible')
    let target = find()
    const panel = card.current!, focus = ring.current!
    function visible() {
      return target && target.getClientRects().length && getComputedStyle(target).visibility==='visible'
    }
    if (visible()) target!.scrollIntoView({block:'nearest', inline:'nearest', behavior:'instant'})
    panel.style.maxHeight = ""
    panel.scrollTop = 0
    function position() {
      const w=panel.offsetWidth
      let h=Math.min(panel.scrollHeight+2,innerHeight-24)
      let available=innerHeight-24
      const rect = visible() ? target!.getBoundingClientRect() : null
      const gap = 20, pad = 12
      let x = (innerWidth-w)/2, y = (innerHeight-h)/2
      focus.hidden = true
      if (rect && rect.bottom>0 && rect.top<innerHeight && rect.right>0 && rect.left<innerWidth) {
        const {left,top,width,height,right,bottom} = rect
        if (right+gap+w+pad<=innerWidth) { x=right+gap; y=top+(height-h)/2 }
        else if (left-gap-w>=pad) { x=left-gap-w; y=top+(height-h)/2 }
        else if (bottom+gap+h+pad<=innerHeight) { x=left+(width-w)/2; y=bottom+gap }
        else if (top-gap-h>=pad) { x=left+(width-w)/2; y=top-gap-h }
        else if (Math.max(top,innerHeight-bottom)>=210) {
          const above=top>innerHeight-bottom
          available=(above?top:innerHeight-bottom)-gap-pad
          h=Math.min(h,available)
          x=left+(width-w)/2
          y=above?top-gap-h:bottom+gap
        }
        else { panel.style.left=x+'px'; panel.style.top=y+'px'; return }
        Object.assign(focus.style,{left:left-5+'px',top:top-5+'px',width:width+10+'px',height:height+10+'px'})
        focus.hidden = false
      }
      panel.style.maxHeight = available+'px'
      panel.style.left = Math.max(pad, Math.min(innerWidth-w-pad,x))+'px'
      panel.style.top = Math.max(pad, Math.min(innerHeight-h-pad,y))+'px'
    }
    position()
    const observer = new ResizeObserver(position)
    observer.observe(panel)
    if (target) observer.observe(target)
    const pending = new MutationObserver(()=>{
      if (target?.isConnected) return
      target=find()
      if (!target) return
      observer.observe(target)
      target.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})
      position()
    })
    pending.observe(document.body,{childList:true,subtree:true})
    window.addEventListener('animationend',position,true)
    window.addEventListener('resize',position)
    window.addEventListener('scroll',position,true)
    return ()=>{
      pending.disconnect()
      observer.disconnect()
      window.removeEventListener('animationend',position,true)
      window.removeEventListener('resize',position)
      window.removeEventListener('scroll',position,true)
    }
  },[step])
  return <dialog className="tour-dialog" aria-label="Tutorial" ref={dialog} onCancel={e=>{e.stopPropagation();e.preventDefault();dismiss()}} onClose={e=>e.stopPropagation()} onKeyDown={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()}>
    <div className="tour-focus" ref={ring} aria-hidden="true"/>
    <div className="tour-card" ref={card}>
      <div className="tour-top"><GraduationCap size={18}/><span>{label}</span> · {index+1} de {steps.length}
        <button type="button" aria-label="Fechar tutorial" title="Continuar depois" onClick={dismiss}><X size={17}/></button>
      </div>
      <div className="tour-steps" aria-hidden="true">{steps.map((s,i)=><i key={s.target} data-filled={i<=index}/>)}</div>
      <div aria-live="polite" aria-atomic="true">
        <h2>{step.title}</h2><p>{step.body}</p><small>{step.place}</small>
      </div>
      <div className="tour-actions">
        {index>0 && <button type="button" aria-label="Anterior" onClick={()=>move(index-1)}><ArrowLeft size={17}/></button>}
        {index>0 && <button type="button" title="Recomeçar" aria-label="Recomeçar" onClick={()=>move(0)}><RotateCcw size={16}/></button>}
        <button type="button" className="tour-next" onClick={()=>move(index+1)}>
          {last ? <>Concluir <Check size={16}/></> : <>Próximo <ArrowRight size={16}/></>}
        </button>
      </div>
    </div>
  </dialog>
}
