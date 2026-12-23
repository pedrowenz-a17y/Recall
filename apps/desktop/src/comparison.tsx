import { desktopGuides } from './desktop-tours'
import { BookOpen, GitCompareArrows, LoaderCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { call, errorText } from './api'
import type { Conversation } from './types'
import { Modal } from './ui'

type Comparison = { id: string; question: string; answer: string
  sources: { conversation_id: string; title: string; segment_id: string; position: number }[]
}
export function ComparisonDialog({ conversations, model, onClose, onSource }: {
  conversations: Conversation[]; model: string; onClose: () => void
  onSource: (conversation: string, segment: string) => void
}) {
  const [selected, setSelected] = useState<string[]>([])
  const [question, setQuestion] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<Comparison>()
  const [history, setHistory] = useState<Comparison[]>([])
  useEffect(() => {
    let current = true
    call<Comparison[]>('comparisons').then(data => { if (current) setHistory(data) }).catch(error => { if (current) setError(errorText(error)) })
    return () => { current = false }
  }, [])
  const candidates = conversations.filter(item => item.segment_count > 0 && !item.archived)
  return <Modal guide={desktopGuides.compare} title="Comparar conversas" subtitle="Cada nova comparação precisa de uma seleção explícita." onClose={() => { if (!busy) onClose() }}>
    <form className="dialog-body stack" onSubmit={async event => {
      event.preventDefault(); setError(''); setBusy(true)
      try {
        const response = await call<Comparison>('compare', { ids: selected, question, confirmed })
        setResult(response); setHistory(items => [response, ...items]); setConfirmed(false)
      } catch (error) { setError(errorText(error)) }
      finally { setBusy(false) }
    }}>
      <fieldset className="comparison-list"><legend data-tour="compare-pick">Selecione de 2 a 5 conversas</legend>
        {candidates.map(item => <label key={item.id} className="check-label">
          <input type="checkbox" checked={selected.includes(item.id)} disabled={busy || (selected.length >= 5 && !selected.includes(item.id))}
            onChange={event => {
              setSelected(event.target.checked ? [...selected, item.id] : selected.filter(value => value !== item.id))
              setConfirmed(false)
            }} />{item.title}
        </label>)}
        {candidates.length < 2 && <p className="muted">É necessário ter duas conversas com transcrição.</p>}
      </fieldset>
      <label>Pergunta<textarea data-tour="compare-question" value={question} required maxLength={3000} rows={3} onChange={event => setQuestion(event.target.value)} placeholder="Em que os planos das conversas convergem?" /></label>
      <label className="check-label"><input type="checkbox" checked={confirmed} disabled={busy || selected.length < 2}
        onChange={event => setConfirmed(event.target.checked)} /> Autorizo o uso conjunto dessas conversas no modelo local.</label>
      {!model && <p className="muted">Selecione um modelo antes de gerar uma comparação.</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="button primary" disabled={busy || !model || !confirmed || !question.trim() || selected.length < 2}>
        {busy ? <LoaderCircle className="spin" size={16} /> : <GitCompareArrows size={16} />}{busy ? 'Comparando…' : 'Gerar comparação'}</button>
      {history.length > 0 && <label>Histórico<select value={result?.id || ''} onChange={event => setResult(history.find(item => item.id === event.target.value))}>
        <option value="">Selecione uma comparação</option>{history.map(item => <option key={item.id} value={item.id}>{item.question}</option>)}</select></label>}
      {result && <article className="summary-card"><strong>{result.question}</strong><p>{result.answer}</p>
        <div className="sources">{result.sources.map(source => <button type="button" className="source-chip"
          key={`${source.conversation_id}:${source.segment_id}`} onClick={() => onSource(source.conversation_id, source.segment_id)}>
          <BookOpen size={14} /> {source.title} · trecho {source.position}</button>)}</div>
        <button type="button" className="button secondary small danger-text" onClick={async () => {
          if (!window.confirm('Excluir esta comparação?')) return
          try { await call('delete_comparison', { id: result.id }); setHistory(history.filter(item => item.id !== result.id)); setResult(undefined) }
          catch (error) { setError(errorText(error)) }
        }}>Excluir comparação</button>
      </article>}
    </form>
  </Modal>
}
