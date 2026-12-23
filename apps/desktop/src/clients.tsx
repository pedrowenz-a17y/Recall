import { desktopGuides } from './desktop-tours'
import { ArrowRight, CalendarPlus, Pencil, Plus, Search, UserRound } from 'lucide-react'
import { useEffect, useState } from 'react'
import { call, errorText } from './api'
import { Modal } from './ui'
type Client = { code: string; name: string; phone: string; email: string; revision: number }
const blank: Client = { code: '', name: '', phone: '', email: '', revision: 0 }
type Props = { onClose: () => void; onSession: (code: string) => void; onHistory: (code: string) => void }

export function Clients({ onClose, onSession, onHistory }: Props) {
  const [rows, setRows] = useState<Client[]>()
  const [draft, setDraft] = useState<Client>()
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    call<Client[]>('clients').then(items => { if (active) setRows(items) }).catch(e => { if (active) setError(errorText(e)) })
    return () => { active = false }
  }, [])
  async function save() {
    if (!draft || busy) return
    setBusy(true); setError('')
    try {
      await call('save_client', { client: draft })
      setDraft(undefined); setQuery('')
      setRows(await call<Client[]>('clients'))
    } catch (e) { setError(errorText(e)) }
    finally { setBusy(false) }
  }
  const matches = rows?.filter(c => [c.name,c.code].some(v => v.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())))
  return <Modal guide={draft ? desktopGuides.clientEdit : desktopGuides.clients} title={draft ? draft.revision ? 'Editar ficha' : 'Cadastrar cliente' : 'Clientes particulares'} onClose={() => { if (!busy) onClose() }}>
    <div className="dialog-body stack">
      {error && <p className="form-error" role="alert">{error}</p>}
      {draft ? <form className="stack" onSubmit={e => { e.preventDefault(); void save() }}>
        <label>Nome ou apelido<input autoFocus required maxLength={120} value={draft.name} onChange={e => setDraft({ ...draft, name:e.target.value })}/></label>
        <label>Código do paciente<input data-tour="client-code" required disabled={draft.revision > 0} maxLength={80} placeholder="Ex. P-014" value={draft.code} onChange={e => setDraft({ ...draft, code:e.target.value })}/></label>
        {!draft.revision && <small className="muted">Se já houver atendimentos, use o código exato deles para reuni-los nesta ficha.</small>}
        <label>Telefone (opcional)<input type="tel" maxLength={32} value={draft.phone} onChange={e => setDraft({ ...draft, phone:e.target.value })}/></label>
        <label>E-mail (opcional)<input type="email" maxLength={254} value={draft.email} onChange={e => setDraft({ ...draft, email:e.target.value })}/></label>
        <div className="dialog-actions"><button type="button" className="button secondary" disabled={busy} onClick={() => { setDraft(undefined); setError('') }}>Cancelar</button>
          <button data-tour="client-save" className="button primary" disabled={busy || !draft.name.trim() || !draft.code.trim()}>Salvar ficha</button></div>
      </form> : <>
        <div className="client-toolbar"><label><Search size={16}/><input data-tour="client-find" aria-label="Buscar cliente" type="search" placeholder="Buscar por nome ou código" value={query} onChange={e => setQuery(e.target.value)}/></label>
          <button data-tour="client-add" className="button primary" onClick={() => { setError(''); setDraft(blank) }}><Plus size={16}/>Cadastrar cliente</button></div>
        {matches?.length === 0 && <p className="muted">{rows?.length ? 'Nenhum cliente encontrado.' : 'Cadastre o primeiro cliente para organizar seus atendimentos particulares.'}</p>}
        {matches?.map(c => <article className="client-card" key={c.code}><header><UserRound size={20}/><div><strong>{c.name}</strong><small>{c.code}</small></div>
          <button className="icon-button" aria-label={'Editar ficha de ' + c.name} onClick={() => { setError(''); setDraft(c) }}><Pencil size={16}/></button></header>
          {(c.phone || c.email) && <p>{[c.phone,c.email].filter(Boolean).join(' · ')}</p>}
          <footer><button className="button secondary small" onClick={() => onSession(c.code)}><CalendarPlus size={15}/>Nova sessão</button>
            <button className="button secondary small" onClick={() => onHistory(c.code)}>Ver histórico<ArrowRight size={14}/></button></footer></article>)}
      </>}
    </div>
  </Modal>
}
