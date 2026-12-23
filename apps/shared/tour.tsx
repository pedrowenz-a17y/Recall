import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft, ArrowRight, Check, GraduationCap, RotateCcw, X } from 'lucide-react'
import './tour.css'

type Stop = { target: string; title: string; body: string; place: string }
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
    body:'Peça autorização. Selecione a aba da chamada no Chrome e compartilhe o áudio. Inclua o microfone para registrar a sua voz. Revise o texto antes de salvar.'},
  {target:'file', title:'Aproveite uma transcrição', place:'Início → Importar transcrição',
    body:'Abra um arquivo de texto ou escolha Inserir texto para colar a conversa. Confira o título e os trechos antes de guardar.'},
  {target:'history', title:'Retome uma conversa', place:'Barra lateral → Buscar conversas',
    body:'Confira o registro em Conversas recentes. Para reencontrá-lo depois, pesquise pelo título ou por um trecho e selecione o resultado.'},
  {target:'models', title:'Prepare o assistente', place:'Barra lateral → Modelos de IA',
    body:'O Whisper já transcreve a fala. Para fazer perguntas sobre o texto, selecione um modelo instalado ou baixe o Qwen e clique em Salvar modelos.'},
  {target:'skills', title:'Conheça as Skills', place:'Barra lateral → Biblioteca de Skills',
    body:'Veja as instruções disponíveis para analisar conversas. Abra a conversa desejada e escolha uma Skill. Confira o resultado no texto original.'}
]

export function useTour(desktop = false, prepare?:()=>void) {
  const steps = desktop ? windows : web
  const key = 'recall:tour:v1:' + (desktop ? 'windows' : 'web')
  const [progress,setProgress] = useState(() => {
    try {
      const n = Number(localStorage.getItem(key))
      if (Number.isInteger(n) && n >= 0 && n <= steps.length) return n
    } catch { /* Keep the guide usable with storage disabled. */ }
    return 0
  })
  const [open,setOpen] = useState(false)
  const finished = progress === steps.length
  function move(n:number) {
    setProgress(n)
    try { localStorage.setItem(key,String(n)) } catch { /* session only */ }
    if (n === steps.length) setOpen(false)
  }
  function start() {
    prepare?.()
    if (finished) move(0)
    setOpen(true)
  }
  const label = finished ? 'Refazer tutorial' : 'Tutorial'
  const meter = <button className="tour-launch" type="button" title={label} aria-label={label}
    aria-description={progress+' de '+steps.length+' etapas concluídas'} onClick={start}>
    {finished ? <Check size={18}/> : <GraduationCap size={19}/>}
    <span>{label}</span><small>{progress}/{steps.length}</small>
    <progress aria-label="Progresso do tutorial" value={progress} max={steps.length}/>
  </button>
  const dialog = open && createPortal(<TourDialog steps={steps} index={progress} move={move} dismiss={()=>setOpen(false)}/>,document.body)
  return { meter, dialog, start, label, target: open ? steps[progress].target : undefined }
}

function TourDialog({steps,index,move,dismiss}:{steps:Stop[];index:number;move:(i:number)=>void;dismiss:()=>void}) {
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
    const target = document.querySelector<HTMLElement>('[data-tour="'+step.target+'"]')
    const panel = card.current!, focus = ring.current!
    function visible() {
      return target && target.getClientRects().length && getComputedStyle(target).visibility==='visible'
    }
    if (visible()) target!.scrollIntoView({block:'nearest', inline:'nearest', behavior:'instant'})
    panel.scrollTop = 0
    function position() {
      const {width:w,height:h} = panel.getBoundingClientRect()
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
        else { panel.style.left=x+'px'; panel.style.top=y+'px'; return }
        Object.assign(focus.style,{left:left-5+'px',top:top-5+'px',width:width+10+'px',height:height+10+'px'})
        focus.hidden = false
      }
      panel.style.left = Math.max(pad, Math.min(innerWidth-w-pad,x))+'px'
      panel.style.top = Math.max(pad, Math.min(innerHeight-h-pad,y))+'px'
    }
    position()
    const observer = new ResizeObserver(position)
    observer.observe(panel)
    if (target) observer.observe(target)
    window.addEventListener('resize',position)
    window.addEventListener('scroll',position,true)
    return ()=>{
      observer.disconnect()
      window.removeEventListener('resize',position)
      window.removeEventListener('scroll',position,true)
    }
  },[step])
  return <dialog className="tour-dialog" aria-label="Tutorial" ref={dialog} onCancel={e=>{e.preventDefault();dismiss()}}>
    <div className="tour-focus" ref={ring} aria-hidden="true"/>
    <div className="tour-card" ref={card}>
      <div className="tour-top"><GraduationCap size={18}/>Tutorial · {index+1} de {steps.length}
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
