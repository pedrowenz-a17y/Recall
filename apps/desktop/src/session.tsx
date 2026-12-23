import { desktopGuides } from './desktop-tours'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { ArrowRight, BookOpen, Bookmark, Check, CheckCheck, ChevronDown, ClipboardList, Clock3, Pencil, NotebookPen, Plus, Trash2 } from 'lucide-react'
import { call, errorText } from './api'
import { suggestSpelling } from './glossary'
import { dateLabel, Modal, timestamp } from './ui'
import type { Segment, Workspace } from './types'

type Term = { heard: string; preferred: string }
type Followup = { id: string; text: string; done: boolean; source_id: string; source_title: string }
type Care = {
  history: { id: string; title: string; created_at: number }[]
  tasks: Followup[]; terms: Term[]; moments: number[]
}

export function PatientField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [choices, setChoices] = useState<string[]>([])
  useEffect(() => {
    let active = true
    call<string[]>('patients').then(list => { if (active) setChoices(list) }).catch(() => {})
    return () => { active = false }
  }, [])
  return <label>Código ou apelido do paciente (opcional)
    <input autoComplete="off" list="patient-codes" maxLength={80} placeholder="Ex. P-014" value={value} onChange={e => onChange(e.target.value)} />
    <datalist id="patient-codes">{choices.map(code => <option value={code} key={code} />)}</datalist>
  </label>
}

type Props = {
  record: Workspace; notes: ReactNode
  onChanged: () => void; onJump: (id: string) => void; onOpen: (id: string) => void
}

export function SessionPanel({ record, notes, onChanged, onJump, onOpen }: Props) {
  const { id, patient } = record.conversation
  const [data, setData] = useState<Care>()
  const [revision, setRevision] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [code, setCode] = useState(patient)
  const [task, setTask] = useState('')
  const [editing, setEditing] = useState<string>()
  const [heard, setHeard] = useState('')
  const [preferred, setPreferred] = useState('')
  useEffect(() => {
    let active = true
    call<Care>('session_care', { id }).then(result => { if (active) setData(result) })
      .catch(e => { if (active) setError(errorText(e)) })
    return () => { active = false }
  }, [id, patient, revision])
  async function save(op: string, args: Record<string, unknown>, success?: () => void) {
    if (busy) return false
    setBusy(true); setError('')
    try {
      await call(op, args)
      success?.()
      setRevision(v => v + 1)
      if (op === 'add_followup' || op === 'check_followup') onChanged()
      return true
    } catch (e) { setError(errorText(e)); return false }
    finally { setBusy(false) }
  }

  async function toggleTask(item: Followup, done: boolean) {
    if (busy) return
    const update = (checked: boolean) => setData(previous => previous && ({
      ...previous, tasks: previous.tasks.map(t => t.id === item.id ? { ...t, done: checked } : t),
    }))
    update(done)
    if (!await save('check_followup', { id, task_id: item.id, done })) update(item.done)
  }

  const marked = record.segments.filter(s => s.marked)
  const markers = (data?.moments ?? []).flatMap<{ ms: number; segment?: Segment }>(ms => {
    const hits = record.segments.filter(s => s.start_ms != null && s.end_ms != null && s.start_ms <= ms && ms < s.end_ms)
    return hits.length ? hits.map(segment => ({ ms, segment })) : [{ ms, segment: undefined }]
  })
  const timedSegments = new Set(markers.map(m => m.segment?.id))
  const onlyManual = marked.filter(s => !timedSegments.has(s.id))
  const openTasks = data?.tasks.filter(t => !t.done).length ?? 0
  const suggestions = useMemo(() => data?.terms.flatMap(term => record.segments.flatMap(segment => {
    const text = suggestSpelling(segment.text, term.heard, term.preferred)
    return text === undefined ? [] : [{ term, segment, text }]
  })) ?? [], [data?.terms, record.segments])
  function excerpt(segment: Segment | undefined, label: string, key: string) {
    return <li key={key}><span className="session-time">{label}</span>{segment
      ? <button className="excerpt-link" onClick={() => onJump(segment.id)}><span>{segment.text}</span><ArrowRight size={15} /></button>
      : <span className="muted">Sem fala transcrita neste instante.</span>}</li>
  }
  return <div className="session-page">
    <header className="session-cover"><div><span className="session-date"><Clock3 size={14}/>{dateLabel(record.conversation.created_at)}</span>
      <h2>Encerramento da sessão</h2><p>{patient ? 'Histórico de ' + patient : 'Sessão sem paciente vinculado'}</p></div>
      <div className="session-emblem" aria-hidden="true"><NotebookPen size={41} strokeWidth={1.25}/></div>
    </header>
    {error && <p className="form-error" role="alert">{error}</p>}
    {!data ? <p role="status">{error ? <button className="button secondary" onClick={() => setRevision(v => v + 1)}>Tentar novamente</button> : 'Carregando sessão…'}</p> : <>
      <section className="session-card"><h3><ClipboardList/>Para a próxima sessão <span className="session-count">{openTasks} em aberto</span></h3>
        {!data.tasks.length && <p className="muted">Registre algo que queira retomar no próximo encontro.</p>}
        <ul className="session-tasks">{data.tasks.map(item => <li key={item.id}>
          <div className="task-row"><label><input type="checkbox" disabled={busy} checked={item.done} onChange={e => void toggleTask(item, e.target.checked)}/>
            <span className={item.done ? 'task-done' : ''}>{item.text}</span></label><button className="icon-button" aria-label={'Editar pendência ' + item.text} disabled={busy} onClick={() => { setEditing(item.id); setTask(item.text) }}><Pencil size={14}/></button></div>
          {item.source_id !== id && <small>De {item.source_title}</small>}</li>)}</ul>
        <form data-tour="followup" className="session-inline" onSubmit={e => { e.preventDefault(); void save(editing ? 'edit_followup' : 'add_followup', { id, task_id: editing, text: task }, () => { setTask(''); setEditing(undefined) }) }}>
          <input aria-label={editing ? "Editar pendência" : "Nova pendência"} maxLength={1000} placeholder="O que retomar?" value={task} onChange={e => setTask(e.target.value)}/>
          <button className="button secondary" disabled={busy || !task.trim()}>{editing ? <Check size={16}/> : <Plus size={16}/>} {editing ? 'Salvar' : 'Adicionar'}</button>
          {editing && <button type="button" className="button secondary" onClick={() => { setTask(''); setEditing(undefined) }}>Cancelar</button>}
        </form>
      </section>
      <section className="session-card"><h3><Bookmark/>Momentos marcados</h3>
        {markers.length + onlyManual.length === 0 ? <p className="muted">Use “Marcar momento” durante a captura ou marque um trecho ao revisar a transcrição.</p> :
          <ul className="moment-list">{markers.map(m => excerpt(m.segment, [timestamp(m.ms), m.segment?.speaker].filter(Boolean).join(' · '), m.ms + ':' + (m.segment?.id ?? '')))}
          {onlyManual.map(s => excerpt(s, s.start_ms == null ? 'Trecho ' + (record.segments.indexOf(s) + 1) : timestamp(s.start_ms), s.id))}</ul>}
      </section>
      <section className="session-card"><h3><NotebookPen/>Anotações da sessão</h3>{notes}</section>
      <details className="session-card session-disclosure"><summary data-tour="session-link"><BookOpen/>Histórico do paciente <ChevronDown/></summary>
        <form className="stack" onSubmit={e => { e.preventDefault(); void save('set_patient', { id, patient: code }, () => { setCode(code.trim()); onChanged() }) }}>
          <PatientField value={code} onChange={setCode}/><button className="button secondary" disabled={busy || code.trim() === patient}><Check size={15}/>Salvar vínculo</button>
        </form>
        {patient && <ol className="session-history">{data.history.map(s => <li key={s.id}><time>{dateLabel(s.created_at)}</time>
          {s.id === id ? <strong>{s.title} · Sessão atual</strong> : <button onClick={() => onOpen(s.id)}>{s.title}<ArrowRight size={15}/></button>}</li>)}</ol>}
      </details>
      <details className="session-card session-disclosure"><summary data-tour="glossary"><CheckCheck/>Glossário pessoal <span className="session-count">{suggestions.length} sugestões</span><ChevronDown/></summary>
        <p className="muted">Cadastre grafias para usar nas suas sessões. Confira cada sugestão antes de aplicar ao trecho.</p>
        <form className="stack glossary-form" onSubmit={e => { e.preventDefault(); void save('save_term', { heard, preferred }, () => { setHeard(''); setPreferred('') }) }}>
          <label>Como foi transcrito<input value={heard} maxLength={60} onChange={e => setHeard(e.target.value)}/></label>
          <label>Grafia preferida<input value={preferred} maxLength={60} onChange={e => setPreferred(e.target.value)}/></label>
          <button className="button secondary" disabled={busy || !heard.trim() || !preferred.trim() || heard.trim() === preferred.trim()}>Salvar termo</button>
        </form>
        <ul className="glossary-terms">{data.terms.map(t => <li key={t.heard}>{t.heard}<ArrowRight size={13}/><strong>{t.preferred}</strong>
          <button className="icon-button" aria-label={'Excluir termo ' + t.heard} disabled={busy} onClick={() => void save('delete_term', { heard: t.heard })}><Trash2 size={14}/></button></li>)}</ul>
        {suggestions.map(({ term, segment, text }) => <article className="glossary-review" key={segment.id + ':' + term.heard}>
          <h4>Trecho {record.segments.indexOf(segment) + 1} · {term.heard} → {term.preferred}</h4><p>{text}</p>
          <button className="button secondary small" disabled={busy} onClick={() => void save('edit_segment', { id, segment_id: segment.id, revision: segment.revision,
            speaker: segment.speaker, marked: segment.marked, text }, onChanged)}><Check size={14}/>Aplicar neste trecho</button></article>)}
      </details>
    </>}
  </div>
}

export function PatientHistory({ initialCode, onClose, onOpen }: { initialCode: string; onClose: () => void; onOpen: (id: string) => void }) {
  const [codes, setCodes] = useState<string[]>()
  const [code, setCode] = useState('')
  const [sessions, setSessions] = useState<Care['history']>()
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    call<string[]>('patients').then(list => { if (active) { setCodes(list); setCode(list.includes(initialCode) ? initialCode : list[0] ?? '') } })
      .catch(e => { if (active) setError(errorText(e)) })
    return () => { active = false }
  }, [initialCode])
  useEffect(() => {
    if (!code) return
    let active = true
    call<Care['history']>('patient_history', { patient: code }).then(list => { if (active) setSessions(list) })
      .catch(e => { if (active) setError(errorText(e)) })
    return () => { active = false }
  }, [code])
  return <Modal guide={desktopGuides.patients} title="Histórico por paciente" onClose={onClose}><div className="dialog-body stack">
    {error && <p role="alert" className="form-error">{error}</p>}
    {codes?.length === 0 ? <p>Informe um código ou apelido ao criar uma sessão. Para vincular uma conversa existente, abra Encerramento e escolha Histórico do paciente.</p> :
      codes && <><label>Paciente<select data-tour="patient-filter" value={code} onChange={e => { setError(''); setSessions(undefined); setCode(e.target.value) }}>
        {codes.map(c => <option key={c}>{c}</option>)}</select></label>
        {sessions?.length === 0 && <p data-tour="patient-list" className="muted">Este cliente ainda não tem atendimentos registrados.</p>}
        <ol className="session-history">{sessions?.map(s => <li key={s.id}><time>{dateLabel(s.created_at)}</time>
          <button data-tour="patient-list" onClick={() => onOpen(s.id)}>{s.title}<ArrowRight size={15}/></button></li>)}</ol></>}
  </div></Modal>
}
