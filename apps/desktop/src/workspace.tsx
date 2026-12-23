import { desktopGuides } from './desktop-tours'
import {
  Archive, ArrowDownToLine, ArrowLeft, ArrowRight, ArrowUp, BookOpen, Check, ChevronRight, Clock3,
  ExternalLink, FileText, History, List, LoaderCircle, MessageSquare, MoreHorizontal, PanelRight,
  ClipboardCheck, Network, Pencil, Pin, Plus, Search, Settings2, Sparkles, Star, StickyNote, Trash2, X,
} from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { call, errorText, openFirebaseWeb } from './api'
import { isTauri } from '@tauri-apps/api/core'
import { SessionPanel } from './session'
import { SpellingReview } from './spelling-review'
import { MindMap } from './map'
import type { Conversation, Revision, Segment, Skill, Source, Summary, Tab, Workspace } from './types'
import { dateLabel, Mark, Modal, originName, timestamp } from './ui'

const tabs = [
  ['assistant', 'Assistente', Sparkles], ['closing', 'Encerramento', ClipboardCheck], ['transcript', 'Transcrição', FileText], ['summary', 'Resumo', List],
  ['map', 'Mapa mental', Network], ['timeline', 'Linha do tempo', Clock3], ['notes', 'Anotações', StickyNote],
] as const
const summaryLabels: Record<string, string> = { breve: 'Resumido', detalhado: 'Detalhado', decisoes: 'Decisões e tarefas' }
const captureLabels = { active: 'Capturando', paused: 'Captura pausada', finished: 'Captura finalizada', gap: 'Captura com lacunas' }
type Props = {
  onTabChange: (tab: Tab) => void
  id: string; guest?: boolean; model: string; skills: Skill[]; segmentLink?: string; skillLink?: { tab: Tab; skill: string }; revision: number; onSettings: () => void; onBack: () => void
  onOpen: (id: string) => void; onChanged: () => void; onEdit: () => void; onDelete: () => void; onNotice: (text: string) => void
}

export function ConversationWorkspace(props: Props) {
  const { id, model, skills, skillLink, segmentLink, revision, onSettings, onBack, onChanged, onEdit, onDelete, onNotice } = props
  const [record, setRecord] = useState<Workspace>()
  const [reviewSegment, setReviewSegment] = useState('')
  const [currentSkill, setCurrentSkill] = useState('conversation-assistant')
  const [tab, setTab] = useState<Tab>('assistant')
  const { onTabChange } = props
  useLayoutEffect(() => { onTabChange(tab) }, [tab, onTabChange])
  const [usedMap, setUsedMap] = useState(false)
  const [inspector, setInspector] = useState(() => window.innerWidth >= 1170)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<string>()
  const [edited, setEdited] = useState<Segment | 'new'>()
  const [summaryEditor, setSummaryEditor] = useState<Summary>()
  const [question, setQuestion] = useState('')
  const [job, setJob] = useState<string>()
  const [summaryKind, setSummaryKind] = useState('breve')
  const [notesDraft, setNotesDraft] = useState<string>()
  const [localRefresh, setLocalRefresh] = useState(0)
  const [filter, setFilter] = useState('')
  const [onlyMarked, setOnlyMarked] = useState(false)
  const [savingNotes, setSavingNotes] = useState(false)
  const menu = useRef<HTMLDetailsElement>(null)
  const recordAvailable = record !== undefined
  const canOpenCloud = isTauri() && !props.guest

  async function openCloudAssistant() {
    try { await openFirebaseWeb() }
    catch (reason) { setError(errorText(reason)) }
  }

  useEffect(() => {
    let current = true
    call<Workspace>('get', { id }).then(value => { if (current) setRecord(value) }).catch(error => { if (current) setError(errorText(error)) })
    return () => { current = false }
  }, [id, revision, localRefresh])
  useEffect(() => {
    if (tab !== 'transcript' || !selected || !recordAvailable) return
    const target = document.getElementById(`segment-${selected}`)
    target?.scrollIntoView({ block: 'nearest' })
    target?.focus({ preventScroll: true })
  }, [selected, tab, recordAvailable])
  useEffect(() => {
    if (skillLink) { setTab(skillLink.tab); if (skillLink.tab === 'assistant') setCurrentSkill(skillLink.skill) }
  }, [skillLink])
  useEffect(() => { if (segmentLink) { setSelected(segmentLink); setTab('transcript') } }, [segmentLink])
  useEffect(() => { if (tab === 'map') setUsedMap(true) }, [tab])
  function reload() { onChanged(); setLocalRefresh(value => value + 1) }

  if (!record) return <div className="workspace-loading">{error ? <div role="alert">{error} <button className="button secondary" onClick={onBack}>Voltar</button></div> : <><LoaderCircle className="spin" size={20} /> Carregando conversa…</>}</div>
  const conversation = record.conversation
  const participants = [...new Set(record.segments.map(segment => segment.speaker).filter(Boolean))]
  const sources = (entries: Source[]) => <div className="sources">{entries.map(source => {
    const segment = record.segments.find(segment => segment.id === source.segment_id)
    return <button type="button" className="source-chip" key={source.segment_id} disabled={!segment}
      title={segment?.revision !== source.revision ? 'Trecho revisado depois da geração' : 'Abrir na transcrição'}
      onClick={() => { setFilter(''); setOnlyMarked(false); setSelected(source.segment_id); setTab('transcript') }}>
      <BookOpen size={13} />{segment?.start_ms != null ? timestamp(segment.start_ms) : `Trecho ${source.position}`}
      {segment?.revision !== source.revision && ' · Revisado'}
    </button>
  })}</div>

  async function update(change: Partial<Conversation>) {
    if (menu.current) menu.current.open = false
    setError('')
    try { const { title, pinned, archived, folder, tags } = { ...conversation, ...change }; await call('update', { id, title, pinned, archived, folder, tags }); reload() }
    catch (error) { setError(errorText(error)) }
  }

  async function generate(kind?: string) {
    if (!model || job) return
    if (!kind && !question.trim()) return
    const requestId = crypto.randomUUID()
    setJob(requestId); setError('')
    try {
      await call(kind ? 'summarize' : 'ask', kind
        ? { id, request_id: requestId, kind } : { id, request_id: requestId, question, skill: currentSkill, segment_id: currentSkill === 'transcript-proofreader' && reviewSegment ? reviewSegment : undefined })
      if (!kind) setQuestion('')
      reload()
    } catch (error) { setError(errorText(error)) }
    finally { setJob(undefined) }
  }

  async function cancel() {
    if (!job) return
    try { await call('cancel', { request_id: job }) }
    catch (error) { setError(errorText(error)) }
  }

  function exportTranscript(json: boolean) {
    if (!record || !record.segments.length) return
    if (menu.current) menu.current.open = false
    const text = json
      ? JSON.stringify(record.segments.map(({ speaker, text, start_ms, end_ms }) => ({ speaker, text, start_ms, end_ms })), null, 2)
      : record.segments.map(({ speaker, text, start_ms }) => `${start_ms == null ? '' : `[${timestamp(start_ms)}] `}${speaker ? `${speaker}: ` : ''}${text}`).join('\n\n')
    const link = document.createElement('a')
    const url = URL.createObjectURL(new Blob([text], { type: json ? 'application/json' : 'text/plain;charset=utf-8' }))
    link.href = url
    link.download = `${conversation.title.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'transcricao'}.${json ? 'json' : 'txt'}`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 2000)
  }
  const segmentLabel = (segment: Segment) => segment.start_ms == null
    ? `Trecho ${record.segments.findIndex(item => item.id === segment.id) + 1}` : timestamp(segment.start_ms)

  const notesForm = <form className="stack" onSubmit={async event => {
            event.preventDefault(); setError(''); setSavingNotes(true)
            try { await call('notes', { id, text: notesDraft ?? record.notes }); reload(); onNotice('Anotações salvas.') }
            catch (error) { setError(errorText(error)) }
            finally { setSavingNotes(false) }
          }}><textarea className="notes-field" rows={tab === 'closing' ? 4 : 12} maxLength={48_000} aria-label="Anotações" placeholder="Escreva suas anotações…"
            value={notesDraft ?? record.notes} onChange={event => setNotesDraft(event.target.value)} />
            <div className="dialog-actions"><button data-tour="notes-save" className="button primary" disabled={savingNotes || notesDraft === undefined || notesDraft === record.notes}><Check size={16} /> Salvar anotações</button></div>
          </form>

  return <div className="workspace">
    <div className="conversation-head">
      <div className="conversation-top">
        <button className="icon-button back-button" aria-label="Voltar ao início" title="Voltar ao início" onClick={onBack}><ArrowLeft size={19} /></button>
        <div className="conversation-heading"><h1>{conversation.title}</h1>
          <div className="conversation-meta"><span>{dateLabel(conversation.created_at)}</span><i /><span>{originName[conversation.origin]}</span><i />
            <span>{record.segments.length} {record.segments.length === 1 ? 'trecho' : 'trechos'}</span>{participants.length > 0 && <><i /><span>{participants.length} {participants.length === 1 ? 'participante' : 'participantes'}</span></>}
            {conversation.patient && <button className="patient-chip" onClick={() => setTab('closing')} title="Abrir encerramento e histórico">{conversation.patient}{record.pending_followups > 0 && (' · ' + record.pending_followups + (record.pending_followups === 1 ? ' pendência' : ' pendências'))}</button>}
            {conversation.demo && <span className="quiet-pill">{props.guest ? "Sessão temporária" : "Dados fictícios"}</span>}
            {record.capture_state && <span className="quiet-pill">{captureLabels[record.capture_state]}</span>}
          </div>
        </div>
        <div className="conversation-actions">
          <button className="icon-button" aria-pressed={inspector} aria-label="Painel de contexto" title="Painel de contexto" onClick={() => setInspector(value => !value)}><PanelRight size={19} /></button>
          <details ref={menu} className="menu"><summary data-tour="conversation-menu" className="icon-button" aria-label="Ações da conversa"><MoreHorizontal size={21} /></summary>
            <div className="menu-items">
              <button onClick={() => { menu.current!.open = false; onEdit() }}><Pencil size={15} /> Renomear e organizar</button>
              <button onClick={() => void update({ pinned: !conversation.pinned })}><Pin size={15} /> {conversation.pinned ? 'Desafixar' : 'Fixar'}</button>
              <button onClick={() => void update({ archived: !conversation.archived })}><Archive size={15} /> {conversation.archived ? 'Desarquivar' : 'Arquivar'}</button>
              {record.segments.length > 0 && <>
                <button onClick={() => exportTranscript(false)}><ArrowDownToLine size={15} /> Exportar texto</button>
                <button onClick={() => exportTranscript(true)}><ArrowDownToLine size={15} /> Exportar JSON</button>
              </>}
              <button className="danger-text" onClick={() => { menu.current!.open = false; onDelete() }}><Trash2 size={15} /> Excluir conversa</button>
            </div>
          </details>
        </div>
      </div>
      <div data-tour="conversation-tabs" className="tabs" role="tablist" aria-label="Área de trabalho da conversa" onKeyDown={event => {
        const index = tabs.findIndex(([value]) => value === tab)
        let next: number
        if (event.key === 'ArrowRight') next = (index + 1) % tabs.length
        else if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length
        else if (event.key === 'Home') next = 0
        else if (event.key === 'End') next = tabs.length - 1
        else return
        event.preventDefault(); setTab(tabs[next][0]); document.getElementById(`tab-${tabs[next][0]}`)?.focus()
      }}>
        {tabs.map(([key, label, Icon]) => <button key={key} id={`tab-${key}`} role="tab" type="button" aria-selected={key === tab}
          aria-controls="conversation-panel" tabIndex={key === tab ? 0 : -1} onClick={() => setTab(key)}><Icon size={16} />{label}</button>)}
      </div>
    </div>
    {error && <div className="global-error" role="alert">{error}<button className="icon-button" aria-label="Dispensar" onClick={() => setError('')}><X size={18} /></button></div>}
    <div className={`work-grid ${inspector ? 'with-inspector' : ''}`}>
      <section className="work-panel" id="conversation-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === 'assistant' && <div className="assistant-panel">
          {!record.messages.length ? <div className="assistant-empty">
            <div className="assistant-mark"><Mark size={46} /></div>
            <h2>{currentSkill === 'transcript-proofreader' ? 'Revise a sua transcrição' : 'Converse com sua transcrição'}</h2>
            <p>{currentSkill === 'transcript-proofreader' ? 'Escolha um trecho abaixo. Confira as sugestões antes de editar o texto da conversa.' : 'Faça perguntas sobre esta conversa e consulte os trechos usados como referência.'}</p>
            <div className="suggestions">{(currentSkill === 'transcript-proofreader' ? ['Revise a pontuação.', 'Quais palavras precisam de conferência?'] : ['Quais foram as decisões?', 'Quais tarefas ficaram pendentes?', 'Quais foram os pontos principais?']).map(text =>
              <button type="button" key={text} onClick={() => setQuestion(text)}><MessageSquare size={15} />{text}<ArrowRight size={14} /></button>)}</div>
          </div> : <div className="chat-history">{record.messages.map(message =>
            <article className={`message ${message.role}`} key={message.id}>
              {message.role === 'assistant' && <Mark size={30} />}<div><strong>{message.role === 'user' ? 'Você' : 'Recall AI'}</strong>
              <p>{message.text}</p>{sources(message.sources)}</div>
            </article>)}</div>}
          <form className="composer" onSubmit={event => { event.preventDefault(); void generate() }}>
            {canOpenCloud && <p><ExternalLink size={16} /> <button className="text-button" type="button" onClick={() => void openCloudAssistant()}>Usar IA na nuvem</button></p>}
            {!model && <p><Sparkles size={16} /> Modelo neste dispositivo <button className="text-button" type="button" onClick={onSettings}>Configurar</button></p>}
            {!record.segments.length && <p><FileText size={16} /> Adicione trechos na aba Transcrição.</p>}
            {skills.filter(skill => skill.enabled && skill.action === 'assistant').length > 1 && <label className="skill-picker">
              <Sparkles size={14} /> Skill<select aria-label="Skill ativa" value={currentSkill} onChange={event => setCurrentSkill(event.target.value)}>
                {skills.filter(skill => skill.enabled && skill.action === 'assistant').map(skill => <option key={skill.id} value={skill.id}>{skill.name}</option>)}
              </select></label>}
            {currentSkill === 'transcript-proofreader' && <label className="review-scope">
              Revisar <select value={reviewSegment} onChange={event => setReviewSegment(event.target.value)}>
                <option value="">Seleção de trechos da conversa</option>
                {record.segments.map((segment, index) => <option key={segment.id} value={segment.id}>Trecho {index + 1} · {segment.text.slice(0, 46)}</option>)}
              </select>
            </label>}
            <div className="composer-field">
              <textarea data-tour="question" aria-label="Pergunta sobre a conversa" rows={2} maxLength={3000} placeholder="Pergunte sobre esta conversa…" value={question} onChange={event => setQuestion(event.target.value)}
                onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); if (record.segments.length) void generate() } }} />
              {job ? <button type="button" className="button secondary small" onClick={() => void cancel()}><LoaderCircle className="spin" size={15} /> Cancelar</button>
                : <button type="submit" className="send" aria-label="Enviar pergunta" disabled={!question.trim() || !model || !record.segments.length}><ArrowUp size={19} /></button>}
            </div>
          </form>
        </div>}
        {tab === 'transcript' && <div className="text-panel">
          <div className="panel-title"><div><h2>Transcrição</h2><p>Abra um trecho para editar o texto e revisar a grafia em português.</p></div>
            <button data-tour="segment-add" className="button primary" onClick={() => setEdited('new')}><Plus size={16} /> Adicionar trecho</button></div>
          <div className="transcript-tools"><label className="find"><Search size={16} /><input data-tour="segment-search" aria-label="Buscar na transcrição" value={filter}
            onChange={e => setFilter(e.target.value)} placeholder="Buscar texto ou participante" /></label>
            <button data-tour="segment-review" className="button secondary small" disabled={!record.segments.length || !!job} onClick={() => {
              setReviewSegment(selected || '')
              setCurrentSkill('transcript-proofreader')
              if (!question.trim()) setQuestion('Revise a pontuação e indique palavras que merecem conferência nos trechos consultados.')
              setTab('assistant')
            }}><Sparkles size={15} /> Revisar com IA</button>
            <button className="button secondary small" aria-pressed={onlyMarked} onClick={() => setOnlyMarked(value => !value)}><Star size={15} /> Marcados</button></div>
          <div className="segment-list">
            {record.segments.filter(segment => (!onlyMarked || segment.marked) && `${segment.speaker} ${segment.text}`.toLocaleLowerCase().includes(filter.toLocaleLowerCase())).map(segment =>
              <article id={`segment-${segment.id}`} tabIndex={-1} key={segment.id} className={`segment ${selected === segment.id ? 'target-segment' : ''}`}>
                <span className="timestamp">{segmentLabel(segment)}</span><div><strong>{segment.speaker || 'Participante não identificado'}</strong>
                {segment.marked && <Star size={13} className="marked-icon" fill="currentColor" />}<p>{segment.text}</p></div>
                <button className="icon-button" aria-label={`Editar ${segmentLabel(segment)}`} title="Editar trecho" onClick={() => setEdited(segment)}><Pencil size={17} /></button>
              </article>)}
            {!record.segments.length && <div className="panel-empty"><FileText size={25} /><p>A transcrição ainda está vazia.</p></div>}
            {!!record.segments.length && (filter || onlyMarked) && !record.segments.some(segment => (!onlyMarked || segment.marked)
              && `${segment.speaker} ${segment.text}`.toLocaleLowerCase().includes(filter.toLocaleLowerCase())) && <p className="muted">Nenhum trecho encontrado.</p>}
          </div>
        </div>}
        {tab === 'summary' && <div className="text-panel">
          <div className="panel-title"><div><h2>Resumos</h2><p>Gere e revise resumos de trechos desta conversa.</p></div></div>
          <div className="transcript-tools">
            <select data-tour="summary-kind" aria-label="Tipo de resumo" value={summaryKind} onChange={event => setSummaryKind(event.target.value)}>
              {Object.entries(summaryLabels).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
            </select>
            {job ? <button className="button secondary" onClick={() => void cancel()}><LoaderCircle className="spin" size={16} /> Cancelar</button> :
              <button data-tour="summary-run" className="button primary" disabled={!model || !record.segments.length} onClick={() => void generate(summaryKind)}><Sparkles size={16} /> Gerar resumo</button>}
          </div>
          {canOpenCloud && <p className="callout"><ExternalLink size={16} /> <button className="text-button" type="button" onClick={() => void openCloudAssistant()}>Gerar resumo no Recall web</button></p>}
          {!model && <p className="callout"><Settings2 size={16} /> <button className="text-button" onClick={onSettings}>Configurar modelo local</button></p>}
          <div className="summary-list">{record.summaries.map(summary => <article className="summary-card" key={summary.id}>
            <header><div><strong>{summaryLabels[summary.kind]}</strong><small>{dateLabel(summary.created_at)}</small></div><button className="icon-button"
              title="Editar resumo" aria-label="Editar resumo" onClick={() => setSummaryEditor(summary)}><Pencil size={17} /></button></header>
            <p>{summary.text}</p>{sources(summary.sources)}
          </article>)}</div>
          {!record.summaries.length && <div className="panel-empty"><List size={25} /><p>Os resumos criados aparecem aqui.</p></div>}
        </div>}
        {usedMap && <div hidden={tab !== 'map'}><MindMap id={id} title={conversation.title} segments={record.segments} model={model}
          onSource={source => { setSelected(source); setFilter(''); setOnlyMarked(false); setTab('transcript') }}
          onSaved={() => { reload(); onNotice('Mapa salvo.') }} /></div>}
        {tab === 'timeline' && <div className="text-panel">
          <div className="panel-title"><div><h2 data-tour="timeline-heading">Linha do tempo</h2><p>Navegue pelos trechos na ordem da conversa.</p></div></div>
          <ol className="timeline">{[...record.segments].sort((a,b) => (a.start_ms ?? Infinity) - (b.start_ms ?? Infinity)).map(segment =>
            <li key={segment.id}><button data-tour="timeline-entry" onClick={() => { setSelected(segment.id); setTab('transcript'); setFilter(''); setOnlyMarked(false) }}>
              <span className="timestamp">{segmentLabel(segment)}</span><strong>{segment.speaker || 'Trecho da transcrição'}</strong>
              <p>{segment.text}</p><ChevronRight size={17} />
            </button></li>)}</ol>
          {!record.segments.length && <div data-tour="timeline-entry" className="panel-empty"><Clock3 size={25} /><p>Adicione trechos para preencher a linha do tempo.</p></div>}
        </div>}
        {tab === 'closing' && <SessionPanel record={record} notes={notesForm} onOpen={props.onOpen} onChanged={reload}
          onJump={segment => { setFilter(''); setOnlyMarked(false); setSelected(segment); setTab('transcript') }} />}
        {tab === 'notes' && <div className="text-panel">
          <div className="panel-title"><div><h2 data-tour="notes-text">Anotações</h2><p>Registre observações sobre esta conversa.</p></div></div>
          {notesForm}
        </div>}
      </section>
      {inspector && <aside className="inspector" aria-label="Contexto da conversa">
        <header><div className="quick-icon manual"><BookOpen size={17} /></div><div><h2>Contexto</h2><p>Detalhes e fontes</p></div>
          <button className="icon-button" aria-label="Fechar painel de contexto" onClick={() => setInspector(false)}><X size={17} /></button></header>
        <dl><div><dt>Origem</dt><dd>{originName[conversation.origin]}</dd></div>
          <div><dt>Trechos</dt><dd>{record.segments.length}</dd></div>
          <div><dt>Armazenamento</dt><dd>{conversation.demo ? 'Em memória' : 'Cofre local'}</dd></div>
          {conversation.folder && <div><dt>Pasta</dt><dd>{conversation.folder}</dd></div>}</dl>
        {conversation.tags.length > 0 && <div className="sources">{conversation.tags.map(tag => <span key={tag} className="quiet-pill">{tag}</span>)}</div>}
        {!!participants.length && <><h3>Participantes</h3><ul className="participant-list">{participants.map(name => <li key={name}><span>{name.slice(0, 1).toUpperCase()}</span>{name}</li>)}</ul></>}
        <button className="button secondary full-width" onClick={() => setTab('transcript')}><FileText size={16} /> Abrir transcrição</button>
      </aside>}
    </div>
    {edited && <SegmentDialog id={id} segment={edited} onClose={() => setEdited(undefined)} onSaved={() => { setEdited(undefined); reload(); onNotice('Trecho salvo.') }} />}
    {summaryEditor && <SummaryDialog id={id} summary={summaryEditor} onClose={() => setSummaryEditor(undefined)}
      onSaved={() => { setSummaryEditor(undefined); reload(); onNotice('Nova versão do resumo salva.') }} />}
  </div>
}

function SegmentDialog({ id, segment, onClose, onSaved }: { id: string; segment: Segment | 'new'; onClose: () => void; onSaved: () => void }) {
  const [speaker, setSpeaker] = useState(segment === 'new' ? '' : segment.speaker)
  const [text, setText] = useState(segment === 'new' ? '' : segment.text)
  const [marked, setMarked] = useState(segment !== 'new' && segment.marked)
  const [revisions, setRevisions] = useState<Revision[]>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return <Modal guide={desktopGuides.segment} title={segment === 'new' ? 'Adicionar trecho' : 'Editar trecho'} onClose={() => { if (!busy) onClose() }}>
    <form className="dialog-body stack" onSubmit={async event => {
      event.preventDefault(); setBusy(true); setError('')
      try {
        if (segment === 'new') await call('add_segment', { id, segment: { speaker, text } })
        else await call('edit_segment', { id, segment_id: segment.id, revision: segment.revision, speaker, text, marked })
        onSaved()
      } catch (error) { setError(errorText(error)); setBusy(false) }
    }}>
      <label>Participante<input value={speaker} maxLength={80} onChange={e => setSpeaker(e.target.value)} placeholder="Nome, se conhecido" /></label>
      <label>Texto do trecho<textarea data-tour="segment-text" rows={5} required autoFocus value={text} maxLength={6000} onChange={e => setText(e.target.value)} /></label>
      <SpellingReview text={text} onChange={setText} />
      {segment !== 'new' && <>
        <label className="check-label"><input type="checkbox" checked={marked} onChange={e => setMarked(e.target.checked)} /> Marcar como importante</label>
        <details className="review-details" onToggle={async event => {
          if (!event.currentTarget.open || revisions) return
          try { setRevisions(await call<Revision[]>('revisions', { id, segment_id: segment.id })) }
          catch (error) { setError(errorText(error)) }
        }}><summary><History size={15} /> Original e revisões</summary>
          <p><strong>Original {segment.original_speaker ? `· ${segment.original_speaker}` : ''}</strong><br />{segment.original_text}</p>
          {revisions?.map(revision => <p key={revision.version}><strong>Versão {revision.version + 1} · {dateLabel(revision.created_at)}</strong><br />{revision.text}</p>)}
        </details>
      </>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dialog-actions"><button type="button" className="button secondary" disabled={busy} onClick={onClose}>Cancelar</button>
        <button data-tour="segment-save" className="button primary" disabled={busy}>Salvar trecho</button></div>
    </form>
  </Modal>
}

function SummaryDialog({ id, summary, onClose, onSaved }: { id: string; summary: Summary; onClose: () => void; onSaved: () => void }) {
  const [text, setText] = useState(summary.text)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  return <Modal guide={desktopGuides.summaryEdit} title="Editar resumo" subtitle="Sua edição será salva como uma nova versão." onClose={() => { if (!busy) onClose() }}>
    <form className="dialog-body stack" onSubmit={async event => {
      event.preventDefault(); setBusy(true); setError('')
      try { await call('edit_summary', { id, summary_id: summary.id, text }); onSaved() }
      catch (error) { setError(errorText(error)); setBusy(false) }
    }}>
      <label>Resumo<textarea data-tour="summary-text" rows={8} autoFocus required maxLength={24_000} value={text} onChange={e => setText(e.target.value)} /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dialog-actions"><button data-tour="summary-save" className="button primary" disabled={busy}>Salvar nova versão</button></div>
    </form>
  </Modal>
}
