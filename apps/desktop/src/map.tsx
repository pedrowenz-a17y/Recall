import { Background, Controls, ReactFlow, applyNodeChanges, type Connection, type Edge, type Node } from '@xyflow/react'
import { BookOpen, Download, LoaderCircle, Network, Plus, Save, Sparkles, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { call, errorText } from './api'
import type { Segment } from './types'
import '@xyflow/react/dist/style.css'

type Topic = { id: string; label: string; x: number; y: number; segment_id: string | null }
type Link = { source: string; target: string }
type Graph = { nodes: Topic[]; edges: Link[] }
type Saved = { revision: number; graph: Graph }
const blank: Graph = { nodes: [], edges: [] }

export function MindMap({ id, title, segments, model, onSource, onSaved }: {
  id: string; title: string; segments: Segment[]; model: string; onSource: (id: string) => void; onSaved: () => void
}) {
  const [graph, setGraph] = useState<Graph>(blank)
  const [revision, setRevision] = useState(0)
  const [selected, setSelected] = useState('')
  const [target, setTarget] = useState('')
  const [busy, setBusy] = useState<'save' | 'generate'>()
  const [error, setError] = useState('')
  const [ready, setReady] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [selectedEdge, setSelectedEdge] = useState<string>()
  const topic = graph.nodes.find(node => node.id === selected)
  const nodes: Node[] = useMemo(() => graph.nodes.map(node => ({
    id: node.id, position: { x: node.x, y: node.y }, selected: node.id === selected, data: { label: node.label },
    ariaLabel: node.label, type: 'default', deletable: false,
  })), [graph.nodes, selected])
  const edges: Edge[] = graph.edges.map(edge => ({
    ...edge, id: `${edge.source}:${edge.target}`, selected: selectedEdge === `${edge.source}:${edge.target}`,
  }))

  useEffect(() => {
    let current = true
    call<Saved>('get_map', { id }).then(saved => { if (current) { setGraph(saved.graph); setRevision(saved.revision); setReady(true) } })
      .catch(error => { if (current) setError(errorText(error)) })
    return () => { current = false }
  }, [id])

  function update(next: Graph) { setGraph(next); setDirty(true) }
  function add() {
    const nodeId = crypto.randomUUID()
    update({ ...graph, nodes: [...graph.nodes, { id: nodeId, label: graph.nodes.length ? 'Novo tópico' : title,
      x: graph.nodes.length ? 260 : 40, y: 40 + graph.nodes.length * 55, segment_id: null }] })
    setSelected(nodeId); setTarget('')
  }
  function connect({ source, target }: Pick<Connection, 'source' | 'target'>) {
    if (source !== target && !graph.edges.some(edge => edge.source === source && edge.target === target)) {
      update({ ...graph, edges: [...graph.edges, { source, target }] })
    }
  }
  function updateTopic(changes: Partial<Topic>) {
    update({ ...graph, nodes: graph.nodes.map(node => node.id === selected ? { ...node, ...changes } : node) })
  }
  function removeTopic() {
    update({ nodes: graph.nodes.filter(node => node.id !== selected),
      edges: graph.edges.filter(edge => edge.source !== selected && edge.target !== selected) })
    setSelected(''); setTarget('')
  }
  async function save() {
    setBusy('save'); setError('')
    try {
      const data = await call<Saved>('save_map', { id, revision, graph })
      setRevision(data.revision); setDirty(false); onSaved()
    } catch (error) { setError(errorText(error)) }
    finally { setBusy(undefined) }
  }
  async function generate() {
    setBusy('generate'); setError('')
    try { update(await call<Graph>('generate_map', { id })); setSelected(''); setTarget('') }
    catch (error) { setError(errorText(error)) }
    finally { setBusy(undefined) }
  }
  function download() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(graph, null, 2)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url; link.download = 'recall-mapa-mental.json'; link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 3000)
  }

  return <div className="text-panel">
    <div className="panel-title"><div><h2>Mapa mental</h2><p>Organize temas e vincule os nós à transcrição.</p></div></div>
    <div className="transcript-tools map-tools">
      <button data-tour="topic-add" className="button secondary small" disabled={!ready || !!busy || graph.nodes.length >= 80} onClick={add}><Plus size={15} /> Adicionar nó</button>
      {graph.nodes.length === 0 && <button className="button secondary small" disabled={!ready || !!busy || !model || !segments.length} onClick={() => void generate()}>
        {busy === 'generate' ? <LoaderCircle className="spin" size={15} /> : <Sparkles size={15} />} Gerar com IA</button>}
      <button data-tour="topic-save" className="button primary small" disabled={!ready || !!busy || !dirty} onClick={() => void save()}><Save size={15} /> Salvar mapa</button>
      {graph.nodes.length > 0 && <button className="icon-button" aria-label="Exportar mapa JSON" onClick={download}><Download size={17} /></button>}
    </div>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="map-canvas">
      {!!graph.nodes.length ? <ReactFlow nodes={nodes} edges={edges} fitView minZoom={0.15}
        nodesDraggable={!busy} nodesConnectable={!busy} onConnect={connect} onNodeClick={(_, node) => { setSelected(node.id); setTarget(''); setSelectedEdge(undefined) }}
        onEdgeClick={(_, edge) => { setSelectedEdge(edge.id); setSelected('') }} onPaneClick={() => { setSelected(''); setSelectedEdge(undefined) }}
        onNodesChange={changes => {
          if (!changes.some(change => change.type === 'position')) return
          const changed = applyNodeChanges(changes, nodes)
          update({ ...graph, nodes: graph.nodes.map(node => {
            const position = changed.find(item => item.id === node.id)?.position
            return position ? { ...node, x: position.x, y: position.y } : node
          }) })
        }}><Background gap={18} /><Controls showInteractive={false} /></ReactFlow>
        : <div className="map-empty"><Network size={28} /><p>Adicione o primeiro nó para começar.</p></div>}
    </div>
    {graph.nodes.length > 0 && <div className="map-editor stack">
      <label>Nó selecionado<select value={selected} onChange={event => { setSelected(event.target.value); setTarget('') }}>
        <option value="">Selecione um nó</option>{graph.nodes.map(node => <option key={node.id} value={node.id}>{node.label}</option>)}
      </select></label>
      {topic && <>
        <label>Título do nó<input maxLength={100} value={topic.label} onChange={event => updateTopic({ label: event.target.value })} /></label>
        <label>Referência na conversa<select value={topic.segment_id ?? ''} onChange={event => updateTopic({ segment_id: event.target.value || null })}>
          <option value="">Sem referência</option>
          {segments.map((segment, index) => <option key={segment.id} value={segment.id}>{index + 1}. {segment.text.slice(0, 65)}</option>)}
        </select></label>
        <div className="transcript-tools">
          <select aria-label="Conectar a outro nó" value={target} onChange={event => setTarget(event.target.value)}>
            <option value="">Escolha uma conexão</option>
            {graph.nodes.filter(node => node.id !== topic.id).map(node => <option key={node.id} value={node.id}>{node.label}</option>)}
          </select>
          <button className="button secondary small" disabled={!target} onClick={() => { connect({ source: topic.id, target }); setTarget('') }}>Conectar</button>
        </div>
        <div className="dialog-actions">
          {topic.segment_id && <button className="button secondary small" onClick={() => onSource(topic.segment_id!)}><BookOpen size={15} /> Abrir referência</button>}
          <button className="button secondary small danger-text" onClick={removeTopic}><Trash2 size={15} /> Remover nó</button>
        </div>
      </>}
      {selectedEdge && <button className="button secondary small danger-text" onClick={() => {
        update({ ...graph, edges: graph.edges.filter(edge => `${edge.source}:${edge.target}` !== selectedEdge) })
        setSelectedEdge(undefined)
      }}><Trash2 size={15} /> Remover conexão</button>}
    </div>}
  </div>
}
