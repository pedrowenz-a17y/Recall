import {useBook} from './notebook'
import {useState} from 'react'
import {Position,ReactFlow,ReactFlowProvider,useNodesState,useReactFlow,Background,Controls,type Node} from '@xyflow/react'
import '@xyflow/react/dist/style.css'

export type Branch={label:string;open:()=>void;detail?:string}
export default function Graph(props:{editable?:boolean;title:string;branches:Branch[]}){
  return <ReactFlowProvider><Diagram {...props}/></ReactFlowProvider>
}
function Diagram({title,branches,editable}:{editable?:boolean;title:string;branches:Branch[]}){
  const [expanded,expand]=useState(false)
  const [selected,select]=useState('root')
  const {fitView}=useReactFlow()
  const start:Node[]=[{id:'root',position:{x:0,y:(branches.length-1)*60},data:{label:title||'Transcrição'}}]
  branches.forEach((b,i)=>{
    start.push({id:'b'+i,data:{label:b.label},position:{x:310,y:i*120}})
    if(b.detail)start.push({id:'d'+i,data:{label:b.detail},position:{x:620,y:i*120}})
  })
  const {book,patch}=useBook()
  const signature=JSON.stringify(branches.map(b=>[b.label,b.detail]))
  const [origin,setOrigin]=useState(editable?(book.mapSource??signature):signature)
  const saved=editable&&book.map?.[0]?.id==='root'?book.map:undefined
  const [nodes,set,onChange]=useNodesState<Node>(saved?.map(({id,label,x,y,parent})=>({id,data:{label,parent},position:{x,y}}))??start)
  const parent=(n:Node)=>String(n.data.parent??(n.id==='root'?'':n.id.startsWith('d')?'b'+n.id.slice(1):'root'))
  function save(list:Node[],source=origin){
    set(list)
    if(editable)patch({mapSource:source,map:list.map(n=>({id:n.id,label:String(n.data.label),x:n.position.x,y:n.position.y,parent:parent(n)}))})
  }
  const target=nodes.find(n=>n.id===selected)??nodes[0]
  function add(){
    const id='m'+crypto.randomUUID()
    const y=Math.max(target.position.y-112,...nodes.filter(n=>n.position.x===target.position.x+310).map(n=>n.position.y))+112
    save([...nodes,{id,data:{label:'Novo tópico',parent:target.id},position:{x:target.position.x+310,y}}])
    select(id);expand(true);fit()
  }
  function layout(){
    const level=new Map<string,number>(),counts=new Map<number,number>()
    save(nodes.map(n=>{
      const col=n.id==='root'?0:(level.get(parent(n))??0)+1
      const row=counts.get(col)??0
      level.set(n.id,col);counts.set(col,row+1)
      return {...n,position:{x:310*col,y:n.id==='root'?Math.max(0,(nodes.filter(t=>parent(t)==='root').length-1)*60):120*row}}
    }));fit()
  }
  const visible=new Set<string>()
  const shown=nodes.filter(n=>{
    if(!expanded&&(n.id.startsWith('d')||n.id!=='root'&&!visible.has(parent(n))))return false
    visible.add(n.id);return true
  })
  const edges=shown.slice(1).map(n=>({source:parent(n),target:n.id,id:'edge'+n.id}))
  const sourceNode=(id:string)=>origin===signature&&/^[bd]\d+$/.test(id)?branches[+id.slice(1)]:undefined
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
      <button type="button" className="secondary" onClick={layout}>Organizar mapa</button>
      <button type="button" className="secondary" onClick={()=>void download(false)}>Imagem do mapa</button>
      <button type="button" className="secondary" onClick={()=>void download(true)}>PDF do mapa</button>
    </div>
    {editable&&origin!==signature&&<p>As fontes mudaram. Este é o mapa anterior. <button className="secondary" type="button" onClick={()=>{if(confirm('Substituir as edições pelo mapa atualizado?')){setOrigin(signature);save(start,signature);select('root');fit()}}}>Refazer mapa</button></p>}
    <div className="diagram">
      <ReactFlow nodes={shown.map(n=>({...n,targetPosition:Position.Left,sourcePosition:Position.Right}))} edges={edges} onNodesChange={onChange} fitView minZoom={.07}
        onNodeDragStop={(_,node,moved)=>{const positions=new Map([...moved,node].map(n=>[n.id,n.position]));save(nodes.map(n=>({...n,position:positions.get(n.id)??n.position})))}}
        nodesConnectable={false} deleteKeyCode={null} onNodeClick={(_,n)=>select(n.id)} onNodeDoubleClick={(_,n)=>{sourceNode(n.id)?.open()}}>
        <Background/><Controls showInteractive={false}/>
      </ReactFlow>
    </div>
    <div className="row-tools"><input data-tour={editable?"map-branch":undefined} aria-label="Texto do nó selecionado" maxLength={110} value={String(nodes.find(n=>n.id===selected)?.data.label??'')} onChange={e=>save(nodes.map(n=>n.id===selected?{...n,data:{...n.data,label:e.target.value}}:n))}/>
    {sourceNode(selected)&&<button type="button" className="secondary" onClick={()=>sourceNode(selected)?.open()}>Abrir origem</button>}
    {editable&&<>
      <button type="button" className="secondary" onClick={add}>Adicionar nó</button>
      {selected!=='root'&&<button type="button" className="secondary" disabled={nodes.some(n=>parent(n)===selected)} onClick={()=>{save(nodes.filter(n=>n.id!==selected));select('root');fit()}}>Excluir folha</button>}
    </>}</div>
    <small>{editable?'Arraste ou edite os tópicos. O mapa fica neste dispositivo ao salvar a conversa.':'O layout de conexões é temporário. Exporte para guardar.'}</small>
  </section>
}
