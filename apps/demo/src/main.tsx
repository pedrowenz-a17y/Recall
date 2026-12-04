import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowLeft, ArrowRight, AudioLines, BookOpen, ChevronRight, Clock3, FileText,
  House, MessageSquare, PanelLeft, Search, Sparkles, StickyNote,
} from 'lucide-react'
import '@fontsource-variable/inter'
import '../../desktop/src/styles.css'
import logo from '../../desktop/public/recall.svg?inline'
import { examples } from './examples'
import './styles.css'

const tabs = [
  ['Transcrição', FileText],
  ['Linha do tempo', Clock3],
  ['Anotações', StickyNote],
] as const
type Tab = typeof tabs[number][0]
type Conversation = typeof examples[number]

function normalize(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR')
}

function matches(text: string, query: string): boolean {
  return normalize(text).includes(normalize(query.trim()))
}

function App() {
  const [selected, setSelected] = useState<Conversation>()
  const [sidebar, setSidebar] = useState(window.innerWidth > 760)
  const [query, setQuery] = useState('')

  function goHome() {
    setSelected(undefined)
    setQuery('')
  }

  function open(conversation: Conversation) {
    setSelected(conversation)
    if (window.innerWidth <= 760) setSidebar(false)
  }

  const results = examples.filter(item => matches(item.title, query)
    || item.segments.some(segment => matches(`${segment.speaker} ${segment.text}`, query)))

  return <div className={`app-shell ${sidebar ? 'sidebar-open' : ''}`}>
    <aside className="sidebar" aria-label="Navegação principal" inert={!sidebar}>
      <div className="sidebar-top">
        <button className="brand-button" aria-label="Recall AI, início" onClick={goHome}>
          <img className="brand-mark" src={logo} width="34" height="34" alt="" />
          <span>Recall<span className="word-ai"> AI</span></span>
        </button>
        <button className="icon-button" aria-label="Recolher barra lateral" onClick={() => setSidebar(false)}><PanelLeft size={18} /></button>
      </div>
      <div className="sidebar-controls">
        <label className="find"><Search size={16} /><input type="search" aria-label="Buscar conversas" placeholder="Buscar conversas" value={query} onChange={event => setQuery(event.target.value)} /></label>
      </div>
      <div className="sidebar-scroll">
        <button className={`nav-item ${!selected ? 'selected' : ''}`} onClick={goHome}><House size={17} /><span>Início</span></button>
        <section className="nav-group"><h2>Conversas de exemplo</h2>
          {results.map(item => <button className={`nav-item ${selected?.id === item.id ? 'selected' : ''}`} key={item.id} title={item.title} onClick={() => open(item)}>
            <MessageSquare size={16} /><span>{item.title}</span>
          </button>)}
          {!results.length && <p className="nav-empty">Nenhuma conversa encontrada.</p>}
        </section>
      </div>
      <div className="sidebar-end demo-footer"><BookOpen size={16} /><span>Demonstração com dados fictícios</span></div>
    </aside>
    {sidebar && <button className="mobile-scrim" aria-label="Recolher navegação" onClick={() => setSidebar(false)} />}
    <main className="main">
      <header className="topbar">
        <div className="breadcrumbs">
          {!sidebar && <button className="icon-button" aria-label="Abrir barra lateral" onClick={() => setSidebar(true)}><PanelLeft size={18} /></button>}
          <button onClick={goHome} className="breadcrumb-home"><House size={16} /> <span>Espaço de trabalho</span></button>
          <ChevronRight size={14} className="muted" /><span>{selected ? 'Conversa' : 'Início'}</span>
        </div>
        <span className="status-chip"><span />Demonstração</span>
      </header>
      {selected ? <ConversationView key={selected.id} conversation={selected} onBack={goHome} /> : <div className="home">
        <section className="hero">
          <div className="hero-content">
            <h1>O que você deseja<br className="hero-break" /> recuperar hoje?</h1>
            <p>Explore conversas fictícias e encontre o trecho exato usando a busca ou a linha do tempo.</p>
            <button className="button primary hero-button" onClick={() => open(examples[0])}><BookOpen size={18} /> Explorar demonstração <ArrowRight size={16} /></button>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="art-ring ring-a" /><div className="art-ring ring-b" /><div className="art-ring ring-c" />
            <div className="art-spark art-spark-one"><Sparkles size={25} strokeWidth={1.5} /></div>
            <div className="art-spark art-spark-two"><Sparkles size={15} strokeWidth={1.5} /></div>
            <div className="art-dot one" /><div className="art-dot two" /><div className="art-dot three" />
            <div className="art-paper"><div /><div /><div /></div>
            <div className="art-bubble"><AudioLines size={57} strokeWidth={1.35} /></div>
          </div>
        </section>
        <section className="home-section">
          <div className="section-header"><h2>Conversas de exemplo</h2><span className="quiet-pill">Dados fictícios</span></div>
          <div className="recent-list">{results.map(item => <button className="recent-row" key={item.id} onClick={() => open(item)}>
            <span className="recent-icon"><MessageSquare size={18} /></span>
            <span className="recent-name"><strong>{item.title}</strong><small>{item.folder} · {item.segments.length} trechos</small></span><ChevronRight size={17} />
          </button>)}</div>
          {!results.length && <p className="muted">Nenhuma conversa encontrada.</p>}
        </section>
      </div>}
    </main>
  </div>
}

function ConversationView({ conversation, onBack }: { conversation: Conversation; onBack: () => void }) {
  const [tab, setTab] = useState<Tab>('Transcrição')
  const [filter, setFilter] = useState('')
  const [position, setPosition] = useState<string>()

  function selectTab(next: Tab) {
    setTab(next)
    setPosition(undefined)
  }

  return <div className="workspace">
    <div className="conversation-head">
      <div className="conversation-top">
        <button className="icon-button back-button" aria-label="Voltar ao início" onClick={onBack}><ArrowLeft size={19} /></button>
        <div className="conversation-heading"><h1>{conversation.title}</h1>
          <div className="conversation-meta"><span>{conversation.folder}</span><i /><span>{conversation.segments.length} trechos</span><span className="quiet-pill">Dados fictícios</span></div>
        </div>
      </div>
      <div className="tabs" role="tablist" aria-label="Área de trabalho da conversa" onKeyDown={event => {
        const current = tabs.findIndex(([label]) => label === tab)
        let next: number
        if (event.key === 'ArrowRight') next = (current + 1) % tabs.length
        else if (event.key === 'ArrowLeft') next = (current + tabs.length - 1) % tabs.length
        else if (event.key === 'Home') next = 0
        else if (event.key === 'End') next = tabs.length - 1
        else return
        event.preventDefault()
        selectTab(tabs[next][0])
        document.getElementById(`demo-tab-${next}`)?.focus()
      }}>
        {tabs.map(([label, Icon], index) => <button key={label} id={`demo-tab-${index}`} type="button" role="tab" aria-selected={tab === label}
          aria-controls="demo-conversation" tabIndex={tab === label ? 0 : -1} onClick={() => selectTab(label)}><Icon size={16} /> {label}</button>)}
      </div>
    </div>
    <section id="demo-conversation" role="tabpanel" aria-labelledby={`demo-tab-${tabs.findIndex(([label]) => label === tab)}`} className="text-panel">
      <div className="panel-title"><h2>{tab}</h2></div>
      {tab === 'Transcrição' && <>
        <div className="transcript-tools"><label className="find"><Search size={16} /><input aria-label="Buscar na transcrição" value={filter}
          onChange={event => { setFilter(event.target.value); setPosition(undefined) }} placeholder="Buscar texto ou participante" /></label></div>
        <div className="segment-list">
          {conversation.segments.filter(item => matches(`${item.speaker} ${item.text}`, filter)).map(item =>
            <article className={`segment ${position === item.time ? 'target-segment' : ''}`} key={item.time} tabIndex={-1} ref={element => {
              if (!element || position !== item.time) return
              element.focus({ preventScroll: true })
              element.scrollIntoView({ block: 'nearest' })
            }}>
              <span className="timestamp">{item.time}</span><div><strong>{item.speaker}</strong><p>{item.text}</p></div>
            </article>)}
          {!conversation.segments.some(item => matches(`${item.speaker} ${item.text}`, filter)) && <p className="muted">Nenhum trecho encontrado.</p>}
        </div>
      </>}
      {tab === 'Linha do tempo' && <ol className="timeline">{conversation.segments.map(item =>
        <li key={item.time}><button onClick={() => { setFilter(''); setTab('Transcrição'); setPosition(item.time) }}>
          <span className="timestamp">{item.time}</span><strong>{item.speaker}</strong><p>{item.text}</p><ChevronRight size={17} />
        </button></li>)}</ol>}
      {tab === 'Anotações' && <article className="summary-card"><p>{conversation.notes}</p></article>}
    </section>
  </div>
}

const icon = document.createElement('link')
icon.rel = 'icon'
icon.href = logo
document.head.append(icon)
createRoot(document.getElementById('root')!).render(<App />)
