import { SpellCheck } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { SpellingSuggestion } from './spelling'

export function SpellingReview({ text, onChange }: { text: string; onChange: (value: string) => void }) {
  const worker = useRef<Worker | null>(null)
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)
  const [review, setReview] = useState<{ text: string; suggestions: SpellingSuggestion[] }>()
  useEffect(() => {
    setPending(false)
    setFailed(false)
    return () => { worker.current?.terminate(); worker.current = null }
  }, [text])

  function check() {
    setPending(true)
    setFailed(false)
    setReview(undefined)
    function finish() {
      worker.current?.terminate()
      worker.current = null
      setPending(false)
    }
    try {
      const job = new Worker(new URL('./spelling.worker.ts', import.meta.url), { type: 'module' })
      worker.current = job
      job.onmessage = ({ data }) => {
        if (worker.current !== job) return
        finish()
        if (data.error) setFailed(true)
        else setReview({ text, suggestions: data.suggestions })
      }
      job.onerror = () => { if (worker.current === job) { finish(); setFailed(true) } }
      job.postMessage(text)
    } catch { finish(); setFailed(true) }
  }

  const current = review?.text === text ? review.suggestions : undefined
  function resolve(item: SpellingSuggestion, replacement?: string) {
    if (!current || text.slice(item.start, item.start + item.word.length) !== item.word) return
    const next = replacement === undefined ? text : text.slice(0, item.start) + replacement + text.slice(item.start + item.word.length)
    const shift = next.length - text.length
    const remaining = current.filter(s => s !== item).map(s => s.start > item.start ? { ...s, start: s.start + shift } : s)
    setReview({ text: next, suggestions: remaining })
    if (next !== text) onChange(next)
  }

  return <section className="spelling-review" aria-label="Revisão de grafia">
    <button type="button" className="button secondary small" onClick={check} disabled={pending || !text.trim()}>
      <SpellCheck size={16} />{pending ? 'Verificando grafia…' : 'Revisar grafia'}
    </button>
    <span className="muted">Português do Brasil · offline</span>
    <div role="status">{failed ? 'O dicionário local não abriu. Tente novamente.' : current && (current.length ? 'Escolha uma sugestão ou mantenha a palavra.' : 'Nenhuma sugestão pendente.')}</div>
    {!!current?.length && <ul>{current.map(item => <li key={item.start}>
      <span className="spelling-context">{item.start > 30 && '…'}{text.slice(Math.max(0, item.start - 30), item.start)}<strong>{item.word}</strong>{text.slice(item.start + item.word.length, item.start + item.word.length + 30)}{text.length > item.start + item.word.length + 30 && '…'}</span>
      <span className="spelling-options">{item.alternatives.map(option => <button type="button" className="button secondary small" key={option}
        onClick={() => resolve(item, option)}>{option}</button>)}
        <button type="button" className="button secondary small" aria-label={'Manter ' + item.word} onClick={() => resolve(item)}>Manter</button></span>
    </li>)}</ul>}
  </section>
}
