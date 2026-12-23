import { ArrowUpRight, CheckCheck, Download } from 'lucide-react'
import { lazy,Suspense,useMemo, useState } from 'react'

import { Report, Study } from './workbench'
import type { Task } from './plan'

import type { View } from './views'
import {highlights,passages,type Passage} from './passages'
export type {Passage} from './passages'
function branchName(part: Passage) {
  const words = part.body.replace(/[.!?]+$/, '').split(/\s+/)
  return words.slice(0, 9).join(' ').slice(0,90) + (words.length > 9 || part.body.length > 91 ? '…' : '')
}

// Draw plain text locally so exporting never interprets markup in a transcript.
function saveMap(title: string, parts: Passage[]) {
  const canvas = document.createElement('canvas')
  canvas.width = 2160
  canvas.height = 2 * (parts.length * 102 + 80)
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.scale(2,2)
  const mid = canvas.height / 4
  ctx.fillStyle = '#0c0c0d'
  ctx.fillRect(0,0,1080,mid * 2)
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--bright').trim() || '#ff9465'
  ctx.strokeStyle = accent
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(320,mid)
  ctx.lineTo(376,mid)
  ctx.moveTo(376,91)
  ctx.lineTo(376,2 * mid - 91)
  parts.forEach((_, i) => {
    ctx.moveTo(376,91 + 102*i)
    ctx.lineTo(432,91 + 102*i)
  })
  ctx.stroke()
  const box = (x: number, y: number, width: number, value: string) => {
    ctx.beginPath()
    ctx.roundRect(x,y - 40,width,80,14)
    ctx.fillStyle = '#19191a'
    ctx.fill()
    ctx.strokeStyle = x === 40 ? accent : '#39393b'
    ctx.stroke()
    ctx.fillStyle = '#f6f5f1'
    ctx.font = '500 19px "Inter Variable", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const lines = ['']
    for (const word of value.slice(0,160).match(/[^\s]{1,18}\s*/gu) ?? []) {
      if (ctx.measureText(lines[lines.length - 1] + word).width > width - 48) {
        if (lines.length === 2) { lines[1] += '…'; break }
        lines.push('')
      }
      lines[lines.length - 1] += word
    }
    lines.forEach((line,i) => ctx.fillText(line.trim(),x + width/2,y + (i - (lines.length - 1)/2) * 25))
  }
  box(40,mid,280,title.trim() || 'Conversa')
  parts.forEach((part,i) => box(432,91 + i*102,608,part.body))
  const link = document.createElement('a')
  link.href = canvas.toDataURL('image/png')
  link.download = 'Recall - Mapa mental.png'
  link.click()
}

const Graph=lazy(()=>import('./graph'))
function MindMap({ title, parts, reveal }: { title: string; parts: Passage[]; reveal: (part: Passage) => void }) {
  const [interactive,toggle]=useState(false)
  const [active, setActive] = useState(0)
  const selected = parts[active] ?? parts[0]
  return <>
    <button className="secondary" type="button" data-tour="map-toggle" aria-expanded={interactive} onClick={()=>toggle(!interactive)}>{interactive?'Voltar à lista':'Explorar mapa'}</button>
    {interactive?<Suspense fallback={<small>Montando mapa…</small>}><Graph editable title={title} branches={parts.map(p=>({label:branchName(p),detail:(p.time+' '+p.terms.slice(0,4).join(' · ')).trim(),open:()=>reveal(p)}))}/></Suspense>:<>
    <div className="mind-graph">
      <strong className="mind-root">{title.trim() || 'Conversa'}</strong>
      <div className="branches">
        {parts.map((part,index) => <button type="button" key={part.start} data-tour={index===0?"map-branch":undefined} className="secondary" aria-pressed={part === selected}
          onClick={() => setActive(index)}>{branchName(part)}</button>)}
      </div>
    </div>
    <button type="button" className="source-row" onClick={() => reveal(selected)}>
      <span>{selected.body}</span><ArrowUpRight size={18}/>
    </button></>}
  </>
}

export function Insights({ scope, view, title, text, reveal, download, plan, change }: {
  scope:string
  plan: Task[]
  change: (tasks:Task[]) => void
  view: Exclude<View,'text'>
  title: string
  text: string
  reveal: (start: number, end: number) => void
  download: (text: string) => void
}) {
  const [tasks, setTasks] = useState(false)
  const [count, setCount] = useState(40)
  const parts = useMemo(() => passages(text), [text])
  const keyParts = useMemo(() => {
    const total = view === 'summary' || view === 'report' ? Math.min(5, Math.ceil(parts.length / 2)) : 6
    return highlights(parts).slice(0,total).sort((a,b) => a.start - b.start)
  }, [parts,view])
  const showTasks = view === 'summary' && tasks
  const items = view === 'timeline' ? parts : showTasks ? parts.filter(p => p.action) : keyParts
  const source = (part: Passage) => reveal(part.start, part.start + part.body.length)

  if (!parts.length) return <p>Adicione a transcrição para começar.</p>
  if (view === 'study') return <Study scope={scope} parts={parts}/>
  if (view === 'report') return <Report title={title} tasks={plan} parts={parts} summary={keyParts}/>
  const list = items.slice(0,count)
  return <section className="insights">
    <div className="editor-tools">
      {view === 'summary' ? <button type="button" className="filter secondary" data-tour="summary-actions" aria-pressed={tasks} onClick={() => setTasks(!tasks)}>
        <CheckCheck size={16}/>Decisões e tarefas
      </button> : <span data-tour={view==="timeline"?"timeline-count":undefined}>{items.length} {items.length === 1 ? 'trecho' : 'trechos'}</span>}
      {view === 'map' ? <button type="button" className="text-button" data-tour="map-download" onClick={() => saveMap(title, keyParts)}>
        <Download size={16}/> Baixar PNG
      </button> : items.length > 0 && <button type="button" data-tour="insight-download" className="text-button" onClick={() => {
        download(items.map(p => (p.time ? '[' + p.time + '] ' : '') + p.body).join('\n\n'))
      }}><Download size={16}/> Baixar TXT</button>}
    </div>
    {view === 'map' ? <MindMap title={title} parts={keyParts} reveal={source}/> :
      list.map((part,index) => <button key={part.start} data-tour={index===0?"insight-source":undefined} type="button" className="source-row" onClick={() => source(part)}>
        {part.time && <time>{part.time}</time>}<span>{part.body}</span><ArrowUpRight size={17}/>
      </button>)}
    {!items.length && <p data-tour="insight-source">Nenhuma decisão ou tarefa identificada.</p>}
    {(view === 'timeline' || showTasks) && items.length > count &&
      <button type="button" className="secondary" onClick={() => setCount(n => n + 40)}>Mostrar mais</button>}
  </section>
}
