import { useState, useRef } from 'react'
import { ArrowLeft, ArrowRight, AudioLines, Check, FileText, FolderCheck, GraduationCap, Mic, MonitorPlay, X } from 'lucide-react'
import { webLessons, windowsLessons } from './lessons'
import './tutorial.css'

export function Tutorial({desktop=false, done}:{desktop?:boolean; done?:()=>void}) {
  const lessons = desktop ? windowsLessons : webLessons
  const [step, setStep] = useState(0)
  const current = lessons[step]
  const Icon = [MonitorPlay, Mic, AudioLines, FolderCheck, FileText][step]
  return <div className="lesson">
    <nav aria-label="Etapas do tutorial">
      {lessons.map(({label},i)=><button type="button" key={label} onClick={()=>setStep(i)} aria-current={step===i?'step':undefined}>
        <span>0{i+1}</span>{label}
      </button>)}
    </nav>
    <div aria-live="polite" aria-atomic="true">
      <div className="lesson-demo" key={step} aria-hidden="true">
        <svg viewBox="0 0 480 126" preserveAspectRatio="none">
          {Array.from({length:97},(_,i)=>{
            const h=3+Math.pow(Math.sin((i+step*8)/10),2)*Math.pow(Math.sin(i*0.69),2)*52
            return <path key={i} d={`M${i*5} ${63-h}v${h*2}`}/>
          })}
        </svg>
        <b><Icon size={18}/>{current.action}</b>
      </div>
      <h2>{current.title}</h2>
      <p>{current.body}</p>
      <p className="lesson-tip">{current.tip}</p>
    </div>
    <div className="lesson-actions">
      <button type="button" disabled={!step} onClick={()=>setStep(step-1)}><ArrowLeft size={16}/>Anterior</button>
      {step<lessons.length-1 ? <button type="button" onClick={()=>setStep(step+1)}>Próximo <ArrowRight size={16}/></button>
        : done ? <button type="button" onClick={done}>Concluir <Check size={16}/></button> : <a href="/app">Abrir o Recall <ArrowRight size={16}/></a>}
    </div>
  </div>
}

export function TutorialDialog() {
  const dialog = useRef<HTMLDialogElement>(null)
  const [open,setOpen] = useState(false)
  return <>
    <button className="lesson-launch" type="button" onClick={()=>{setOpen(true);dialog.current?.showModal()}}>
      <GraduationCap size={19}/>Tutorial
    </button>
    <dialog ref={dialog} className="lesson-dialog" aria-label="Tutorial" onClose={()=>setOpen(false)}>
      <div className="lesson-head"><strong>Tutorial</strong><button className="secondary" aria-label="Fechar tutorial" onClick={()=>dialog.current?.close()}><X size={18}/></button></div>
      {open&&<Tutorial done={()=>dialog.current?.close()}/>}
    </dialog>
  </>
}

export function TutorialPage() {
  return <main className="lesson-page">
    <header><a href="/"><AudioLines size={28}/>Recall</a><a href="/app">Abrir o Recall <ArrowRight size={16}/></a></header>
    <div><p>Tutorial do Recall</p><h1>Sua primeira transcrição</h1></div>
    <Tutorial/>
  </main>
}
