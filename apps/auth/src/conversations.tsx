import { FileText, FileUp, Plus, Search } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { WebCapture } from './web-capture'
import { readTranscript } from '../../desktop/src/import'

const maxTitle = 140
const maxText = 100_000
export type Transcript = { title: string; text: string }
export type Conversation<Version> = Transcript & { id: string; version: Version }
export type ConversationSource<Version> = {
  subscribe: (onData: (items: Conversation<Version>[]) => void, onError: (message: string) => void) => () => void
  write: (previous: Conversation<Version | null> | undefined, value: Transcript | null) => Promise<void>
}
type Draft<Version> = Transcript & { conversation?: Conversation<Version> }

export function Conversations<Version>({ source, renderAssistant, onLocalCopy, requireConsent, classicHome }: {
  classicHome?: boolean
  requireConsent?: boolean
  onLocalCopy?: (value: Transcript) => Promise<void>
  source?: ConversationSource<Version>
  renderAssistant?: (text: string) => ReactNode
}) {
  const [consent, setConsent] = useState(false)
  const importInput = useRef<HTMLInputElement>(null)
  const guest = !source
  const [conversations, setConversations] = useState<Conversation<Version | null>[]>([])
  const [draft, setDraft] = useState<Draft<Version | null>>()
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(!guest)
  const [retry, setRetry] = useState(0)
  const [connectionError, setConnectionError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (!source) return
    setLoading(true)
    setConnectionError('')
    return source.subscribe(items => {
      setConversations(items)
      setLoading(false)
      setConnectionError('')
    }, message => {
      setLoading(false)
      setConnectionError(message)
    })
  }, [source, retry])

  function open(conversation?: Conversation<Version | null>) {
    setConsent(false)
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
      setConsent(false)
      setDraft({ title: file.name.replace(/\.[^.]+$/, '').slice(0, maxTitle), text })
      setConfirmDelete(false)
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Falha ao abrir o arquivo.') }
    finally { setBusy(false) }
  }

  async function write(draft: Draft<Version | null>, remove = false) {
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
      if (!source) {
        const id = previous?.id ?? crypto.randomUUID()
        setConversations(items => {
          const rest = items.filter(item => item.id !== id)
          return remove ? rest : [{ id, title, text, version: null }, ...rest]
        })
      } else {
        await source.write(previous, remove ? null : { title, text })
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

  const Container = onLocalCopy ? 'section' : 'main'
  return <Container className="workspace" aria-busy={busy} aria-label={onLocalCopy ? 'Conversas da conta' : undefined}>
    {classicHome && !draft && <>
      <section className="classic-hero">
        <div><h1>Suas conversas, <em>em palavras.</em></h1>
        <p>Revise suas transcrições e encontre cada conversa no seu espaço de trabalho.</p>
        <button className="button primary" onClick={() => open()}><Plus size={18}/> Nova conversa</button></div>
      </section>
      <section className="classic-quick"><h2>Acesso rápido</h2>
        <div><button className="secondary" onClick={() => open()}><FileText/><strong>Inserir texto</strong><small>Cole e organize uma conversa.</small></button>
        <button className="secondary" disabled={busy} onClick={() => importInput.current?.click()}><FileUp/><strong>Importar transcrição</strong><small>Abra um arquivo de transcrição.</small></button></div>
      </section>
      <WebCapture onImport={() => importInput.current?.click()} onTranscript={(title, text) => {
        setConsent(false); setConfirmDelete(false); setError(''); setDraft({ title, text })
      }}/>
    </>}
    <header className="workspace-heading">
      <div>{onLocalCopy ? <h2>Conversas da conta</h2> : classicHome ? <h2>{draft ? 'Espaço de trabalho' : 'Conversas recentes'}</h2> : <h1>Suas conversas</h1>}<p>{guest ? 'Sessão de visitante. As conversas são descartadas ao sair.' : 'Acesse suas transcrições em qualquer dispositivo com a sua conta.'}</p></div>
      <div className="workspace-actions" style={classicHome ? {display: 'none'} : undefined}>
        <label className="button secondary import-file"><FileUp size={17} /> Importar texto
          <input ref={importInput} type="file" accept=".txt,.md,.srt,.vtt,.json" disabled={busy || !!draft}
            onChange={event => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) void importTranscript(file)
            }} />
        </label>
        <button className="button primary" disabled={busy || !!draft} onClick={() => open()}><Plus size={18} /> Nova conversa</button>
      </div>
    </header>
    {error && <p role="alert">{error}</p>}
    {connectionError && <div className="workspace-message">
      <p role="alert">{connectionError}</p>
      <button className="button secondary" onClick={() => setRetry(value => value + 1)}>Tentar novamente</button>
    </div>}
    {draft ? <>
      <form className="conversation-editor" onSubmit={save}>
        <h2>{draft.conversation ? 'Editar conversa' : 'Nova conversa'}</h2>
        <label>Título<input required value={draft.title} maxLength={maxTitle} disabled={busy}
          onChange={event => setDraft({ ...draft, title: event.target.value })} /></label>
        <label>Transcrição<textarea required value={draft.text} maxLength={maxText} rows={12} disabled={busy}
          onChange={event => setDraft({ ...draft, text: event.target.value })} /></label>
        {requireConsent && !confirmDelete && <label className="check"><input type="checkbox" required checked={consent} onChange={event => setConsent(event.target.checked)}/>Tenho autorização para salvar esta transcrição na nuvem.</label>}
        {confirmDelete ? <div className="workspace-message" role="group" aria-label="Confirmação de exclusão">
          <p>Excluir esta conversa permanentemente?</p>
          <button type="button" className="button secondary" disabled={busy} onClick={() => void write(draft, true)}>Confirmar exclusão</button>
          <button type="button" className="button secondary" disabled={busy} onClick={() => setConfirmDelete(false)}>Voltar à edição</button>
        </div> : <div className="workspace-actions">
          <button className="button primary" disabled={busy}>{busy ? 'Salvando…' : 'Salvar conversa'}</button>
          <button type="button" className="button secondary" disabled={busy} onClick={() => { setDraft(undefined); setError('') }}>Fechar edição</button>
          {onLocalCopy && draft.conversation && <button type="button" className="button secondary" disabled={busy || !draft.title.trim() || !draft.text.trim()} onClick={async () => {
            setBusy(true)
            setError('')
            try { await onLocalCopy({ title: draft.title.trim(), text: draft.text.trim() }) }
            catch (reason) { setError(reason instanceof Error ? reason.message : 'Não foi possível copiar a conversa para o cofre.') }
            finally { setBusy(false) }
          }}>Abrir cópia no cofre local</button>}
          {draft.conversation && <button type="button" className="text-button" disabled={busy} onClick={() => setConfirmDelete(true)}>Excluir conversa</button>}
        </div>}
      </form>
      {!confirmDelete && renderAssistant?.(draft.text)}
    </> : <>
      <label className="workspace-search"><Search size={17} aria-hidden="true" />
        <input type="search" placeholder="Buscar conversas" aria-label="Buscar conversas" value={search} onChange={event => setSearch(event.target.value)} />
      </label>
      {loading ? <p role="status">Carregando conversas…</p> : visible.length ? <ul className="conversation-list">
        {visible.map(conversation => <li key={conversation.id}>
          <button className="button secondary" onClick={() => open(conversation)} disabled={busy}>
            <strong>{conversation.title}</strong><span>{conversation.text.slice(0, 150)}</span>
          </button>
        </li>)}
      </ul> : !connectionError && <p>{term ? 'Nenhuma conversa encontrada.' : 'Nenhuma conversa salva ainda.'}</p>}
    </>}
  </Container>
}
