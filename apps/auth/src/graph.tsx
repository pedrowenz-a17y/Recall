import {useState} from 'react'
import {Position,ReactFlow,ReactFlowProvider,useNodesState,useReactFlow,Background,Controls,type Node} from '@xyflow/react'
import '@xyflow/react/dist/style.css'

export type Branch={label:string;open:()=>void;detail?:string}
export default function Graph(props:{title:string;branches:Branch[]}){
  return <ReactFlowProvider><Diagram {...props}/></ReactFlowProvider>
}
function Diagram({title,branches}:{title:string;branches:Branch[]}){
  const [expanded,expand]=useState(false)
  const [selected,select]=useState('root')
  const {fitView}=useReactFlow()
  const start:Node[]=[{id:'root',position:{x:0,y:(branches.length-1)*60},data:{label:title||'Transcrição'}}]
  branches.forEach((b,i)=>{
    start.push({id:'b'+i,data:{label:b.label},position:{x:310,y:i*120}})
    if(b.detail)start.push({id:'d'+i,data:{label:b.detail},position:{x:620,y:i*120}})
  })
  const [nodes,set,onChange]=useNodesState(start)
  const shown=nodes.filter(n=>expanded||!n.id.startsWith('d'))
  const edges=shown.slice(1).map(n=>({source:n.id.startsWith('d')?'b'+n.id.slice(1):'root',target:n.id,id:'edge'+n.id}))
  const fit=()=>requestAnimationFrame(()=>void fitView({padding:.18}))
  async function download(pdf:boolean){
    const bounds={x:Math.min(...shown.map(n=>n.position.x)),y:Math.min(...shown.map(n=>n.position.y))}
    const width=Math.max(...shown.map(n=>n.position.x))-bounds.x+292
    const height=Math.max(...shown.map(n=>n.position.y))-bounds.y+146
    const zoom=Math.min(2,8000/Math.max(width,height),Math.sqrt(12000000/(width*height)))
    const canvas=document.createElement('canvas')
    canvas.width=width*zoom;canvas.height=height*zoom
    const context=canvas.getContext('2d')!
    context.scale(zoom,zoom);context.fillStyle='white';context.fillRect(0,0,width,height)
    context.translate(32-bounds.x,32-bounds.y);context.strokeStyle='#75757d';context.lineWidth=2
    for(const e of edges){
      const a=shown.find(n=>n.id===e.source)!.position,b=shown.find(n=>n.id===e.target)!.position
      context.beginPath();context.moveTo(a.x+110,a.y+40);context.lineTo(b.x+110,b.y+40);context.stroke()
    }
    for(const {id,data,position:{x,y}} of shown){
      context.fillStyle=id==='root'?'#19191d':'#eeeef2'
      context.beginPath();context.roundRect(x,y,220,82,10);context.fill()
      context.fillStyle=id==='root'?'#fff':'#17171b';context.font='14px sans-serif'
      const label=String(data.label)
      for(let j=0;j<4;j++)context.fillText(label.slice(j*28,j*28+28),x+12,y+20+17*j,196)
    }
    if(pdf){
      const {jsPDF}=await import('jspdf')
      const doc=new jsPDF({unit:'pt',orientation:width>height?'landscape':'portrait',format:[width,height]})
      doc.addImage(canvas,'PNG',0,0,width,height);doc.save('Mapa Recall.pdf')
    }else{
      const a=document.createElement('a');a.href=canvas.toDataURL();a.download='Mapa Recall.png';a.click()
    }
  }
  return <section className="precision">
    <div className="row-tools">
      <button type="button" className="secondary" onClick={()=>{expand(!expanded);select('root');fit()}}>{expanded?'Recolher nós':'Expandir nós'}</button>
      <button type="button" className="secondary" onClick={()=>{set(ns=>ns.map(n=>({...n,position:start.find(b=>b.id===n.id)!.position})));fit()}}>Organizar mapa</button>
      <button type="button" className="secondary" onClick={()=>void download(false)}>Imagem do mapa</button>
      <button type="button" className="secondary" onClick={()=>void download(true)}>PDF do mapa</button>
    </div>
    <div className="diagram">
      <ReactFlow nodes={shown.map(n=>({...n,targetPosition:Position.Left,sourcePosition:Position.Right}))} edges={edges} onNodesChange={onChange} fitView minZoom={.07}
        nodesConnectable={false} deleteKeyCode={null} onNodeClick={(_,n)=>select(n.id)} onNodeDoubleClick={(_,n)=>{if(n.id!=='root')branches[+n.id.slice(1)]?.open()}}>
        <Background/><Controls showInteractive={false}/>
      </ReactFlow>
    </div>
    <div className="row-tools"><input aria-label="Texto do nó selecionado" maxLength={110} value={String(nodes.find(n=>n.id===selected)?.data.label??'')} onChange={e=>set(ns=>ns.map(n=>n.id===selected?{...n,data:{label:e.target.value}}:n))}/>
    {selected!=='root'&&<button type="button" className="secondary" onClick={()=>branches[+selected.slice(1)]?.open()}>Abrir origem</button>}</div>
    <small>Selecione para editar. Exporte antes de sair para guardar o mapa.</small>
  </section>
}
