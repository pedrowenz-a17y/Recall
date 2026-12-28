import { FileClock, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { call, errorText } from './api'
import { Modal } from './ui'

type Draft = { id: string; title: string; updated_at: number; segment_count: number; revision: number }
type Selection = { draft: Draft; discard: boolean }
const savedAt = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

export function AudioDrafts({ refresh, onChanged, onRecovered }: {
  refresh: number; onChanged: () => void; onRecovered: (id: string) => void
}) {
  const [drafts, setDrafts] = useState<Draft[]>([])
  const [selection, setSelection] = useState<Selection>()
  const [busy, setBusy] = useState(false)
  const [loadFailed, setLoadFailed] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let current = true
    call<Draft[]>('audio_drafts').then(rows => {
      if (current) { setDrafts(rows); setLoadFailed(false) }
    }).catch(() => { if (current) setLoadFailed(true) })
    return () => { current = false }
  }, [refresh])

  useEffect(() => {
    window.addEventListener('focus', onChanged)
    return () => window.removeEventListener('focus', onChanged)
  }, [onChanged])

  if (!drafts.length && !selection && !loadFailed) return null
  const stale = selection && !drafts.some(d => d.id === selection.draft.id && d.revision === selection.draft.revision)
  function close() { if (!busy) { setSelection(undefined); setError('') } }
  async function confirm() {
    if (!selection || busy || stale) return
    const { id, revision } = selection.draft
    setBusy(true)
    setError('')
    try {
      if (selection.discard) await call('discard_audio_draft', { id, revision })
      else onRecovered(await call<string>('recover_audio_draft', { id, revision }))
      setSelection(undefined)
    } catch (reason) { setError(errorText(reason)) }
    finally { setBusy(false); onChanged() }
  }

  return <section className="home-section" aria-labelledby="drafts-label">
    <h2 id="drafts-label">Rascunhos de consulta</h2>
    {loadFailed && <p className="form-error" role="alert">Não foi possível consultar os rascunhos. <button className="button secondary small" onClick={onChanged}>Tentar novamente</button></p>}
    {drafts.length > 0 && <div className="recent-list">
      {drafts.map(draft => <div className="recent-row draft-row" key={draft.id}>
        <span className="recent-icon"><FileClock size={18} /></span>
        <div className="recent-name"><strong title={draft.title}>{draft.title}</strong>
          <small>{savedAt.format(draft.updated_at * 1000)} · {draft.segment_count} {draft.segment_count === 1 ? 'trecho' : 'trechos'}</small>
        </div>
        <button className="button secondary small" onClick={() => setSelection({ draft, discard: false })}>Recuperar</button>
        <button className="icon-button" aria-label={'Descartar ' + draft.title} title="Descartar rascunho" onClick={() => setSelection({ draft, discard: true })}><Trash2 size={16} /></button>
      </div>)}
    </div>}
    {selection && <Modal title={selection.discard ? 'Descartar rascunho?' : 'Recuperar transcrição?'} onClose={close}>
      <div className="dialog-body stack">
        <strong className="draft-title">{selection.draft.title}</strong>
        {stale ? <p className="form-error" role="alert">O rascunho mudou ou já foi finalizado. Confira a lista atualizada.</p> : <>
          <p>Se a transcrição ainda estiver aberta na extensão, conclua por lá para preservar os próximos trechos.</p>
          <p>{selection.discard ? 'O texto deste rascunho será excluído permanentemente.' : 'O texto salvo neste computador vai virar uma conversa. O áudio que ainda estava na fila não faz parte do rascunho.'}</p>
          {error && <p className="form-error" role="alert">{error}</p>}
        </>}
        <div className="dialog-actions">
          <button className="button secondary" disabled={busy} onClick={close}>{stale ? 'Voltar à lista' : 'Cancelar'}</button>
          {!stale && <button className={selection.discard ? 'button destructive' : 'button primary'} disabled={busy} onClick={confirm}>
            {selection.discard ? 'Descartar rascunho' : 'Salvar como conversa'}
          </button>}
        </div>
      </div>
    </Modal>}
  </section>
}
