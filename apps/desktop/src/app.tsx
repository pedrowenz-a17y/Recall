import { useMotion } from './motion'
import { LaunchIntro } from './launch-intro'
import { SoundPrint } from './sound-print'
import {
  ArrowDownToLine, ArrowLeft, ArrowRight, ArrowUpRight, AudioLines, ChevronRight, CircleHelp, Command,
  Database, FileText, Folder, GitCompareArrows, HardDrive, House, LockKeyhole, MessageSquare, PanelLeft,
  Users, BookOpen, Pin, Plus, Search, Settings2, ShieldCheck, Sparkles, Video,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { call, errorText, openAudioPanel } from './api'
import { Clients } from './clients'
import { PatientHistory } from './session'
import { ComparisonDialog } from './comparison'
import { BackupDialog, ConversationDialog, CreateDialog, SettingsDialog, AccountScreen, type Theme } from './dialogs'
import { dateLabel, Mark, Modal, originName } from './ui'
import { ConversationWorkspace } from './workspace'
import { SkillLibrary } from './skills'
import type { Conversation, Settings, Skill, Status, Tab } from './types'

type Dialog = 'manual' | 'import' | 'settings' | 'models' | 'meet' | 'edit' | 'delete' | 'help' | 'backup' | 'restore' | 'skills' | 'compare' | 'patients' | 'clients'
type Pending = 'manual' | 'import' | 'meet'
const initialStatus: Status = { exists: false, unlocked: false, demo: false }

function storedTheme(): Theme {
  const theme = localStorage.getItem('recall-theme')
  return theme === 'light' || theme === 'system' ? theme : 'dark'
}

export function App() {
  const motion = useMotion()
  const [clientCode, setClientCode] = useState('')
  const [status, setStatus] = useState<Status>(initialStatus)
  const [initialized, setInitialized] = useState(false)
  const [dialog, setDialog] = useState<Dialog>()
  const [id, setId] = useState<string>()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('active')
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [skills, setSkills] = useState<Skill[]>([])
  const [segmentLink, setSegmentLink] = useState<string>()
  const [skillLink, setSkillLink] = useState<{ tab: Tab; skill: string }>()
  const [settings, setSettings] = useState<Settings>()
  const [sidebar, setSidebar] = useState(() => window.innerWidth > 760 && localStorage.getItem('recall-sidebar') !== 'collapsed')
  const [theme, setTheme] = useState<Theme>(storedTheme)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const searchRef = useRef<HTMLInputElement>(null)
  const active = conversations.find(c => c.id === id)

  const reload = useCallback(() => setRefresh(value => value + 1), [])
  const boot = useCallback(async () => {
    setLoading(true)
    try { setStatus(await call<Status>('status')); setInitialized(true); setError('') }
    catch (error) { setError(errorText(error)) }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { void boot() }, [boot])
  useEffect(() => {
    if (!status.unlocked) { setConversations([]); setSettings(undefined); setSkills([]); return }
    let current = true
    call<Conversation[]>('list').then(data => { if (current) setConversations(data) }).catch(error => { if (current) setError(errorText(error)) })
    call<Settings>('settings').then(data => { if (current) setSettings(data) }).catch(error => { if (current) setError(errorText(error)) })
    call<Skill[]>('skills').then(data => { if (current) setSkills(data) }).catch(error => { if (current) setError(errorText(error)) })
    return () => { current = false }
  }, [status.unlocked, refresh])
  useEffect(() => {
    if (!status.unlocked || status.demo) return
    const timer = window.setInterval(reload, 12_000)
    return () => window.clearInterval(timer)
  }, [status.unlocked, status.demo, reload])
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('recall-theme', theme)
  }, [theme])
  useEffect(() => { localStorage.setItem('recall-sidebar', sidebar ? 'expanded' : 'collapsed') }, [sidebar])
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 4000)
    return () => window.clearTimeout(timer)
  }, [notice])

  async function openAudio() {
    if (status.unlocked && settings?.paired) {
      try { if (await openAudioPanel()) return }
      catch { setError('Abra a extensão no Chrome e escolha Transcrever áudio de uma aba.') }
    }
    start('meet')
  }

  function start(next: Pending) {
    setClientCode('')
    setError('')
    if (!initialized) { void boot(); return }
    if (status.unlocked) setDialog(next)
  }

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return
      if (document.querySelector('dialog[open]') || !status.unlocked) return
      event.preventDefault()
      setSidebar(true)
      requestAnimationFrame(() => searchRef.current?.focus())
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [status.unlocked])

  const openConversation = (conversationId: string) => {
    setSegmentLink(undefined)
    setSkillLink(undefined)
    setId(conversationId)
    setQuery('')
    setError('')
    if (window.innerWidth <= 760) setSidebar(false)
  }
  function home() { setId(undefined); setQuery(''); setFilter('active'); setError('') }
  function opened(next: Status) { setStatus(next); setDialog(undefined); reload() }
  async function demo() {
    setLoading(true); setError('')
    try { setStatus(await call<Status>('demo')); setDialog(undefined); reload() }
    catch (error) { setError(errorText(error)) }
    finally { setLoading(false) }
  }
  async function lock() {
    try { const data = await call<Status>('lock'); home(); setStatus(data); setDialog(undefined) }
    catch (error) { setError(errorText(error)) }
  }

  const [results, setResults] = useState<Conversation[]>([])
  const [searching, setSearching] = useState(false)
  useEffect(() => {
    if (!query.trim() || !status.unlocked) { setResults([]); setSearching(false); return }
    let current = true
    setSearching(true)
    const timer = window.setTimeout(() => {
      call<Conversation[]>('list', { query }).then(data => { if (current) { setResults(data); setSearching(false) } })
        .catch(error => { if (current) { setError(errorText(error)); setSearching(false) } })
    }, 220)
    return () => { current = false; window.clearTimeout(timer) }
  }, [query, status.unlocked])
  const folders = [...new Set(conversations.map(c => c.folder).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
  const visible = (query.trim() ? results : conversations).filter(c => query.trim() || (filter === 'archive' ? c.archived : !c.archived && (filter === 'active' || c.folder === filter)))
  const pinned = query.trim() || filter === 'archive' ? [] : visible.filter(c => c.pinned)
  const list = pinned.length ? visible.filter(c => !c.pinned) : visible
  const recent = conversations.filter(c => !c.archived).sort((a, b) => b.updated_at - a.updated_at).slice(0, 5)

  return <div data-motion={motion.mode} data-transitions={motion.panels} className={`app-shell ${sidebar && status.unlocked ? 'sidebar-open' : ''}`}>
    <LaunchIntro />
    {!status.unlocked ? <div className="main">
      {error && <div className="global-error" role="alert">{error}<button className="button secondary small" onClick={() => void boot()}>Tentar novamente</button></div>}
      {initialized ? <AccountScreen key={String(status.exists)} status={status} onOpened={opened} onRestore={() => setDialog('restore')}
        onDemo={demo} onSettings={() => setDialog('settings')} /> : <p className="account-loading" role="status">Carregando Recall…</p>}
    </div> : <>
    <aside className="sidebar" aria-label="Navegação principal" inert={!sidebar}>
      <div className="sidebar-top">
        <button className="brand-button" aria-label="Recall AI, início" onClick={home}><Mark /><span>Recall<span className="word-ai"> AI</span></span></button>
        <button className="icon-button sidebar-toggle" aria-label="Recolher barra lateral" title="Recolher barra lateral" onClick={() => setSidebar(false)}><PanelLeft size={18} /></button>
      </div>
      <div className="sidebar-controls">
        <button className="button primary new-button" onClick={() => start('manual')}><Plus size={19} /> Nova conversa</button>
        <form className="find" role="search" onSubmit={event => {
          event.preventDefault()
        }}>
          <Search size={16} />
          <input ref={searchRef} type="search" aria-label="Buscar conversas" placeholder="Buscar conversas" value={query} onChange={e => setQuery(e.target.value)} />
          <kbd><Command size={10} /> K</kbd>
        </form>
      </div>
      <div className="sidebar-scroll">
        <button className={`nav-item ${!id && filter === 'active' && !query ? 'selected' : ''}`} onClick={home}><House size={17} /><span>Início</span></button>
        {status.demo && <p className="demo-sidebar">{status.guest ? 'SESSÃO TEMPORÁRIA' : 'DADOS FICTÍCIOS'}</p>}
        {status.unlocked && <>
          <button className="nav-item" onClick={() => setDialog('clients')}><Users size={17}/><span>Clientes particulares</span></button>
          <button className="nav-item" onClick={() => { setClientCode(''); setDialog('patients') }}><BookOpen size={17}/><span>Histórico por paciente</span></button>
          {pinned.length > 0 && <section className="nav-group"><h2>Fixadas</h2>{pinned.map(c => <button className={`nav-item ${id === c.id ? 'selected' : ''}`}
            key={c.id} title={c.title} onClick={() => openConversation(c.id)}><Pin size={15} /><span>{c.title}</span></button>)}</section>}
          <section className="nav-group"><h2>{query ? 'Resultados' : filter === 'archive' ? 'Arquivadas' : filter === 'active' ? 'Conversas' : filter}</h2>
            {list.map(c => <button className={`nav-item ${id === c.id ? 'selected' : ''}`} key={c.id} title={c.title} onClick={() => openConversation(c.id)}>
              <MessageSquare size={15} /><span>{c.title}</span></button>)}
            {!list.length && <p className="nav-empty">{searching ? 'Buscando…' : 'Nenhuma conversa.'}</p>}
          </section>
          {(folders.length > 0 || conversations.some(c => c.archived)) && <section className="nav-group"><h2>Organização</h2>
            {folders.map(folder => <button className={`nav-item ${filter === folder ? 'selected' : ''}`} key={folder} onClick={() => { setFilter(folder); setQuery('') }}>
              <Folder size={16} /><span>{folder}</span></button>)}
            {conversations.some(c => c.archived) && <button className={`nav-item ${filter === 'archive' ? 'selected' : ''}`} onClick={() => { setFilter('archive'); setQuery('') }}>
              <HardDrive size={16} /><span>Arquivadas</span></button>}
          </section>}
        </>}
      </div>
      <div className="sidebar-end">
        <button className="nav-item" onClick={() => setDialog('skills')}><Sparkles size={17} /><span>Biblioteca de Skills</span></button>
        <button className="nav-item" onClick={() => setDialog('models')}><Sparkles size={17} /><span>Modelos de IA</span></button>
        <button className="nav-item" onClick={() => setDialog('settings')}><Settings2 size={17} /><span>Configurações</span></button>
        <button className="nav-item" onClick={() => setDialog('help')}><CircleHelp size={17} /><span>Central de ajuda</span></button>
        <button className="storage-tile" onClick={() => void lock()}>
          <div className="storage-icon"><ShieldCheck size={18} /></div>
          <div><strong>{status.guest ? 'Visitante' : status.demo ? 'Demonstração' : 'Conta local'}</strong><small>{status.guest ? 'Encerrar sessão' : status.demo ? 'Sair da demonstração' : 'Sair da conta'}</small></div>
          <LockKeyhole size={14} className="storage-lock" />
        </button>
      </div>
    </aside>
    {sidebar && <button className="mobile-scrim" aria-label="Recolher navegação" onClick={() => setSidebar(false)} />}
    <main className="main">
      <header className="topbar">
        <div className="breadcrumbs">
          {!sidebar && <button className="icon-button" aria-label="Abrir barra lateral" title="Abrir barra lateral" onClick={() => setSidebar(true)}><PanelLeft size={18} /></button>}
          <button onClick={home} className="breadcrumb-home"><House size={16} /> <span>Espaço de trabalho</span></button>
          <ChevronRight size={14} className="muted" /><span>{id ? 'Conversa' : 'Início'}</span>
        </div>
        <button className="status-chip" onClick={() => start('meet')}><Video size={15}/>{settings?.paired && status.unlocked ? 'Extensão conectada' : 'Conectar extensão'}</button>
      </header>
      {error && <div className="global-error" role="alert">{error}<button className="button secondary small" onClick={() => initialized ? setError('') : void boot()}>{initialized ? 'Dispensar' : 'Tentar novamente'}</button></div>}
      {status.unlocked && id ? <ConversationWorkspace key={id} id={id} guest={status.guest}
        onBack={home} onOpen={openConversation} segmentLink={segmentLink} skillLink={skillLink} skills={skills} revision={refresh} onChanged={reload} onSettings={() => setDialog('models')} model={settings?.model ?? ''}
        onEdit={() => setDialog('edit')} onDelete={() => setDialog('delete')} onNotice={setNotice} />
        : <div className="home">
          {query.trim() && status.unlocked ? <>
            <h1 className="results-title">Resultados da busca</h1>
            <div className="recent-list">{results.map(c => <ConversationRow key={c.id} conversation={c} onOpen={() => openConversation(c.id)} />)}</div>
            {!results.length && <p className="muted">{searching ? 'Buscando nas conversas…' : 'Nenhuma conversa encontrada.'}</p>}
          </> : <>
            <section className="hero">
              <div className="hero-content">
                <h1>Suas conversas,<em>em palavras.</em></h1>
                <p>Transcreva o áudio da chamada, revise suas anotações e encontre cada conversa no seu cofre local.</p>
                <div className="hero-actions"><button className="button primary hero-button" onClick={() => void openAudio()}><AudioLines size={18} /> Transcrever áudio</button><button className="button secondary" onClick={() => start('manual')}><Plus size={16} /> Nova conversa</button></div>
              </div>
              <SoundPrint />
            </section>
            <section className="home-section" aria-labelledby="quick-label">
              <h2 id="quick-label">Acesso rápido</h2>
              <div className="quick-grid">
                <button className="quick-card" onClick={() => start('manual')}>
                  <div className="quick-icon manual"><FileText size={21} /></div><ArrowUpRight className="quick-arrow" size={17} />
                  <strong>Inserir texto</strong><small>Cole e organize uma conversa.</small>
                </button>
                <button className="quick-card" onClick={() => start('import')}>
                  <div className="quick-icon import"><ArrowDownToLine size={21} /></div><ArrowUpRight className="quick-arrow" size={17} />
                  <strong>Importar transcrição</strong><small>Abra um arquivo de transcrição.</small>
                </button>
                <button className="quick-card" onClick={() => start('meet')}>
                  <div className="quick-icon meet"><Video size={21} /></div><ArrowUpRight className="quick-arrow" size={17} />
                  <strong>Capturar no Google Meet</strong><small>Use as legendas da reunião.</small>
                </button>
              </div>
            </section>
            <section className="home-section recent-section" aria-labelledby="recent-label">
              <div className="section-header"><h2 id="recent-label">Conversas recentes</h2>
                {recent.length >= 2 && <button className="button secondary small" onClick={() => setDialog('compare')}><GitCompareArrows size={15} /> Comparar conversas</button>}
                {status.demo && <span className="quiet-pill">{status.guest ? "Sessão temporária" : "Dados fictícios"}</span>}</div>
              {recent.length ? <div className="recent-list">{recent.map(c => <ConversationRow key={c.id} conversation={c} onOpen={() => openConversation(c.id)} />)}</div>
                : <div className="recent-empty">
                  <div className="empty-icon"><MessageSquare size={22} /></div>
                  <div><strong>{status.unlocked ? 'Nenhuma conversa por aqui' : 'Suas conversas ficam aqui'}</strong>
                    <p>{status.unlocked ? 'Crie ou importe uma transcrição para começar.' : 'Abra seu cofre ou explore uma demonstração com dados fictícios.'}</p></div>
                  {!status.unlocked && <button className="button secondary" disabled={loading || !initialized} onClick={() => void demo()}>Explorar demonstração <ArrowRight size={15} /></button>}
                </div>}
            </section>
            <footer className="local-footer"><ShieldCheck size={15} /> Armazenamento local <span /> <button disabled={loading} onClick={() => setDialog('models')}>{settings?.model ? `Modelo selecionado: ${settings.model}` : 'Configurar IA local'}</button></footer>
          </>}
        </div>}
    </main>
    </>}
    {(dialog === 'manual' || dialog === 'import') && <CreateDialog initial={dialog} initialPatient={clientCode} onClose={() => setDialog(undefined)}
      onCreate={created => { setDialog(undefined); openConversation(created); reload(); setNotice('Conversa criada.') }} />}
    {(dialog === 'settings' || dialog === 'models' || dialog === 'meet') && <SettingsDialog
      tab={dialog === 'settings' ? 'general' : dialog} theme={theme} setTheme={setTheme} status={status} onChanged={reload} onBackup={() => setDialog('backup')} onClose={() => setDialog(undefined)} />}
    {(dialog === 'backup' || dialog === 'restore') && <BackupDialog restore={dialog === 'restore'} deviceKey={status.device_key} onClose={() => setDialog(undefined)}
      onRestored={data => { setStatus(data); setDialog(undefined); setNotice('Backup restaurado. Entre para continuar.') }}
      onExported={() => { setDialog(undefined); setNotice('Backup criptografado gerado.') }} />}
    {dialog === 'clients' && <Clients onClose={() => setDialog(undefined)} onSession={code => { setClientCode(code); setDialog('manual') }} onHistory={code => { setClientCode(code); setDialog('patients') }}/>}
    {dialog === 'patients' && <PatientHistory initialCode={clientCode} onClose={() => setDialog(undefined)} onOpen={session => { setDialog(undefined); openConversation(session); setSkillLink({ tab: 'closing', skill: '' }) }}/>}
    {dialog === 'compare' && <ComparisonDialog conversations={conversations} model={settings?.model ?? ''} onClose={() => setDialog(undefined)}
      onSource={(conversation, segment) => { openConversation(conversation); setSegmentLink(segment); setDialog(undefined) }} />}
    {dialog === 'skills' && <SkillLibrary skills={skills} onClose={() => setDialog(undefined)} onChanged={reload}
      onUse={id ? (tab, skill) => { setSkillLink({ tab, skill }); setDialog(undefined) } : undefined} />}
    {dialog === 'edit' && active && <ConversationDialog conversation={active} onClose={() => setDialog(undefined)}
      onSaved={() => { setDialog(undefined); reload(); setNotice('Conversa atualizada.') }} />}
    {dialog === 'delete' && active && <DeleteDialog conversation={active} onClose={() => setDialog(undefined)} onDeleted={() => {
      setDialog(undefined); home(); reload(); setNotice('Conversa excluída.')
    }} />}
    {dialog === 'help' && <Modal title="Central de ajuda" onClose={() => setDialog(undefined)}>
      <div className="dialog-body stack"><div className="help-item"><Database size={20} /><div><strong>Proteção local</strong>
        <p>Crie seu cofre e guarde a senha. Use a demonstração para explorar com informações fictícias.</p></div></div>
        <div className="help-item"><Video size={20} /><div><strong>Captura autorizada</strong>
          <p>Instale a extensão, faça o pareamento nas configurações e confirme a autorização na reunião.</p></div></div>
        <div className="help-item"><Sparkles size={20} /><div><strong>IA no dispositivo</strong>
          <p>Execute o Ollama, selecione um modelo local e faça perguntas em uma conversa com transcrição.</p></div></div>
        <button className="button secondary" onClick={() => setDialog(undefined)}><ArrowLeft size={15} /> Voltar</button></div>
    </Modal>}
    {notice && <div className="toast" role="status"><ShieldCheck size={18} />{notice}</div>}
  </div>
}

function ConversationRow({ conversation, onOpen }: { conversation: Conversation; onOpen: () => void }) {
  return <button className="recent-row" onClick={onOpen}>
    <span className="recent-icon"><MessageSquare size={18} /></span>
    <span className="recent-name"><strong>{conversation.title}</strong><small>{conversation.patient && conversation.patient + ' · '}{originName[conversation.origin]} · {conversation.segment_count} {conversation.segment_count === 1 ? 'trecho' : 'trechos'}</small></span>
    <span className="recent-date">{dateLabel(conversation.created_at)}</span><ChevronRight size={17} />
  </button>
}

function DeleteDialog({ conversation, onClose, onDeleted }: { conversation: Conversation; onClose: () => void; onDeleted: () => void }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  return <Modal title="Excluir conversa?" onClose={() => { if (!busy) onClose() }}>
    <div className="dialog-body stack"><p>Este cofre perderá <strong>{conversation.title}</strong>, sua transcrição, suas anotações e seu histórico.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dialog-actions">
        <button className="button secondary" disabled={busy} onClick={onClose}>Cancelar</button>
        <button className="button destructive" disabled={busy} onClick={async () => {
          setBusy(true)
          try { await call('delete', { id: conversation.id }); onDeleted() }
          catch (error) { setError(errorText(error)); setBusy(false) }
        }}>Excluir conversa</button>
      </div>
    </div>
  </Modal>
}
