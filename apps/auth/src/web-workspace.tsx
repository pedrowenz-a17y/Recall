import type { FirebaseApp } from 'firebase/app'
import type { User } from 'firebase/auth'
import {
  addDoc, collection, doc, getFirestore, onSnapshot, orderBy, query, runTransaction, serverTimestamp,
  type Timestamp,
} from 'firebase/firestore'
import { FileUp, Plus, Search } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { readTranscript } from '../../desktop/src/import'
import { CloudAssistant } from './cloud-assistant'

const maxTitle = 140
const maxText = 100_000
type Transcript = { title: string; text: string }
type Conversation = Transcript & { id: string; updatedAt: Timestamp | null }
type Draft = { conversation?: Conversation; title: string; text: string }

export default function Workspace({ app, user }: { app: FirebaseApp; user: User }) {
  const guest = user.isAnonymous
  const uid = user.uid
  const [db] = useState(() => guest ? null : getFirestore(app))
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [draft, setDraft] = useState<Draft>()
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(!guest)
  const [retry, setRetry] = useState(0)
  const [connectionError, setConnectionError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (!db) return
    setLoading(true)
    setConnectionError('')
    const transcripts = collection(db, 'accounts', uid, 'transcripts')
    return onSnapshot(query(transcripts, orderBy('updatedAt', 'desc')), snapshot => {
      setConversations(snapshot.docs.map(snapshot => ({ id: snapshot.id, ...snapshot.data() }) as Conversation))
      setLoading(false)
    }, () => {
      setLoading(false)
      setConnectionError('Não foi possível carregar suas conversas. Verifique a conexão com o Recall e tente novamente.')
    })
  }, [db, uid, retry])

  function open(conversation?: Conversation) {
    setDraft({ conversation, title: conversation?.title ?? '', text: conversation?.text ?? '' })
    setConfirmDelete(false)
    setError('')
  }

  async function importTranscript(file: File) {
    setBusy(true)
    setError('')
    try {
      const segments = await readTranscript(file)
      const text = segments.map(({ text, speaker }) => speaker ? `${speaker}: ${text}` : text).join('\n\n')
      if (!text || text.length > maxText) throw new Error('O texto está vazio ou excede 100 mil caracteres.')
      setDraft({ title: file.name.replace(/\.[^.]+$/, '').slice(0, maxTitle), text })
      setConfirmDelete(false)
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Falha ao abrir o arquivo.') }
    finally { setBusy(false) }
  }

  async function write(draft: Draft, remove = false) {
    const title = draft.title.trim()
    const text = draft.text.trim()
    if (!remove && (!title || !text || title.length > maxTitle || text.length > maxText)) {
      setError('Preencha o título e o texto dentro dos limites.')
      return
    }
    setBusy(true)
    setError('')
    const previous = draft.conversation
    try {
      if (!db) {
        const id = previous?.id ?? crypto.randomUUID()
        setConversations(items => {
          const rest = items.filter(item => item.id !== id)
          return remove ? rest : [{ id, title, text, updatedAt: null }, ...rest]
        })
      } else {
        const transcripts = collection(db, 'accounts', uid, 'transcripts')
        if (previous) {
          const reference = doc(transcripts, previous.id)
          await runTransaction(db, async transaction => {
            const current = await transaction.get(reference)
            if (!previous.updatedAt || !current.data()?.updatedAt?.isEqual(previous.updatedAt)) {
              throw new Error('A conversa mudou em outro dispositivo. Feche a edição e abra a versão atual.')
            }
            if (remove) transaction.delete(reference)
            else transaction.update(reference, { title, text, updatedAt: serverTimestamp() })
          })
        } else {
          await addDoc(transcripts, { title, text, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
        }
      }
      setDraft(undefined)
    } catch (reason) {
      const firebaseError = reason && typeof reason === 'object' && 'code' in reason
      setError(!firebaseError && reason instanceof Error ? reason.message : 'Não foi possível gravar a alteração. Tente novamente.')
    } finally { setBusy(false) }
  }

  function save(event: FormEvent) {
    event.preventDefault()
    if (draft) void write(draft)
  }

  const term = search.trim().toLocaleLowerCase('pt-BR')
  const visible = conversations.filter(item => !term || `${item.title}\n${item.text}`.toLocaleLowerCase('pt-BR').includes(term))

  return <main className="workspace">
    <header className="workspace-heading">
      <div><h1>Suas conversas</h1><p>{guest ? 'Sessão de visitante. As conversas são descartadas ao sair.' : 'Acesse suas transcrições em qualquer dispositivo com a sua conta.'}</p></div>
      <div className="workspace-actions">
        <label className="secondary import-file"><FileUp size={17} /> Importar texto
          <input type="file" accept=".txt,.md,.srt,.vtt,.json" disabled={busy || !!draft}
            onChange={event => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) void importTranscript(file)
            }} />
        </label>
        <button disabled={busy || !!draft} onClick={() => open()}><Plus size={18} /> Nova conversa</button>
      </div>
    </header>
    {error && <p role="alert">{error}</p>}
    {connectionError && <div className="workspace-message">
      <p role="alert">{connectionError}</p>
      <button className="secondary" onClick={() => setRetry(value => value + 1)}>Tentar novamente</button>
    </div>}
    {draft ? <>
      <form className="conversation-editor" onSubmit={save}>
        <h2>{draft.conversation ? 'Editar conversa' : 'Nova conversa'}</h2>
        <label>Título<input required value={draft.title} maxLength={maxTitle} disabled={busy}
          onChange={event => setDraft({ ...draft, title: event.target.value })} /></label>
        <label>Transcrição<textarea required value={draft.text} maxLength={maxText} rows={12} disabled={busy}
          onChange={event => setDraft({ ...draft, text: event.target.value })} /></label>
        {confirmDelete ? <div className="workspace-message" role="group" aria-label="Confirmação de exclusão">
          <p>Excluir esta conversa permanentemente?</p>
          <button type="button" className="secondary" disabled={busy} onClick={() => void write(draft, true)}>Confirmar exclusão</button>
          <button type="button" className="secondary" disabled={busy} onClick={() => setConfirmDelete(false)}>Voltar à edição</button>
        </div> : <div className="workspace-actions">
          <button disabled={busy}>{busy ? 'Salvando…' : 'Salvar conversa'}</button>
          <button type="button" className="secondary" disabled={busy} onClick={() => { setDraft(undefined); setError('') }}>Fechar edição</button>
          {draft.conversation && <button type="button" className="text-button" disabled={busy} onClick={() => setConfirmDelete(true)}>Excluir conversa</button>}
        </div>}
      </form>
      {!guest && !confirmDelete && <CloudAssistant app={app} transcript={draft.text} />}
    </> : <>
      <label className="workspace-search"><Search size={17} aria-hidden="true" />
        <input type="search" placeholder="Buscar conversas" aria-label="Buscar conversas" value={search} onChange={event => setSearch(event.target.value)} />
      </label>
      {loading ? <p role="status">Carregando conversas…</p> : visible.length ? <ul className="conversation-list">
        {visible.map(conversation => <li key={conversation.id}>
          <button className="secondary" onClick={() => open(conversation)} disabled={busy}>
            <strong>{conversation.title}</strong><span>{conversation.text.slice(0, 150)}</span>
          </button>
        </li>)}
      </ul> : !connectionError && <p>{term ? 'Nenhuma conversa encontrada.' : 'Nenhuma conversa salva ainda.'}</p>}
    </>}
  </main>
}
