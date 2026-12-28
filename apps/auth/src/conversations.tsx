import { LocalOriginals } from './local-originals'
import {shortcutsEnabled} from './device-preferences'
import { Notebook,storeBook,type Book } from './notebook'
import {displayTime} from './segments'
import {Library,useShelf} from './library'
import './precision.css'
import './focus.css'
import { CopyText, ReviewWarnings } from './quick-review'
import { searchKey, snippet } from './search'
import { CommandSearch } from './organizer'
import './premium.css'
import { useReading } from './settings'
import { storage,read,Organize, useMarks, useRecovery } from './personal'
import { ChevronDown,ChevronRight, Download, FileText, FileUp, MessageSquare, Plus, Search, Save, Trash2 } from 'lucide-react'
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Sidebar, type Navigation } from './sidebar'
import { tools, type View } from './views'
import { downloadFile, separatePlan, withPlan, validTask, type Task } from './plan'
import { Examples } from './examples'
import { WebCapture } from './web-capture'
import { readTranscript } from '../../desktop/src/import'

const Assistant=lazy(()=>import('./cloud-assistant').then(m=>({default:m.CloudAssistant})))
const Studio=lazy(()=>import('./studio-tools'))
const Playback=lazy(()=>import('./playback').then(m=>({default:m.Playback})))
const Insights=lazy(()=>import('./insights').then(m=>({default:m.Insights})))
const maxTitle = 140
const maxText = 100_000
const noTasks:Task[]=[]
export type Transcript = { title: string; text: string }
export type Conversation<Version> = Transcript & { id: string; version: Version; updated?: number }
export type ConversationSource<Version> = {
  subscribe: (onData: (items: Conversation<Version>[]) => void, onError: (message: string) => void) => () => void
  write: (previous: Conversation<Version | null> | undefined, value: Transcript | null) => Promise<void|string>
}
type Draft<Version> = Transcript & { live?:boolean;original?:string; media?:import('./media').Media;retain?:boolean;conversation?: Conversation<Version>; tasks?:Task[]; example?:Transcript }

function exportText({title,text}:Transcript) {
  downloadFile(title,text,'txt')
}

const dateLabel = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

export function Conversations<Version>({ source, aiApp, onLocalCopy, requireConsent, navigation, hidden, loadMore, paging }: {
  loadMore?:()=>void
  paging?:boolean
  navigation?: Navigation
  hidden?: boolean
  requireConsent?: boolean
  onLocalCopy?: (value: Transcript) => Promise<void>
  source?: ConversationSource<Version>
  aiApp?:import('firebase/app').FirebaseApp
}) {
  const [assistant,showAssistant]=useState(false)
  const [instruction,instruct]=useState('')
  const [moreTools,expandTools]=useState(false)
  const holder=useRef<Book|undefined>(undefined)
  const [view, setView] = useState<View>('text')
  const editor = useRef<HTMLTextAreaElement>(null)
  const classicHome = navigation?.route === '/app' && view === 'text'
  const [consent, setConsent] = useState(false)
  const importInput = useRef<HTMLInputElement>(null)
  const guest = !source
  const [conversations, setConversations] = useState<Conversation<Version | null>[]>([])
  const [draft, setDraft] = useState<Draft<Version | null>>()
  const [receipt,setReceipt]=useState<(Transcript & {id:string})>()
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(!guest)
  const [retry, setRetry] = useState(0)
  const [connectionError, setConnectionError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(()=>{if(!draft){showAssistant(false);instruct('')}},[!!draft])
  const initial = draft?.conversation ?? draft?.example
  const edited = !!draft && (draft.live || draft.title !== (initial?.title ?? '') || withPlan(draft.text,draft.tasks ?? []) !== (initial?.text ?? ''))
  const scope = !navigation ? '' : navigation.user.isAnonymous ? 'guest' : 'user:'+navigation.user.uid
  const recoverable = edited && draft && !(guest && draft.live)
  const recovery = useRecovery(scope,recoverable ? {
    title:draft.title,text:draft.text,original:holder.current?.original??draft.original??draft.text,tasks:draft.tasks??noTasks,
  } : undefined,draft?.live)
  const marks = useMarks(scope)
  const shelf=useShelf(scope)
  const active=useMemo(()=>conversations.filter(i=>!['trash','archive'].includes(shelf.state[i.id])),[conversations,shelf.state])
  function libraryOpen(item:Conversation<Version|null>,action='open'){
    if (busy || (edited&&!confirm('Descartar a edição em andamento?')))return
    open(item,'');setView('text');navigation?.navigate('/conversas')
    if(action==='delete')setConfirmDelete(true)
    if(action==='rename')requestAnimationFrame(()=>document.querySelector<HTMLInputElement>('.title-input input')?.select())
    if(action==='duplicate')setDraft(prev=>prev && {...prev,conversation:undefined,title:('Cópia de '+item.title).slice(0,140)})
  }
  // A successful write and the live query arrive independently. Keep a
  // download available until the user sees the matching revision in the list.
  const saved=receipt && conversations.find(item=>item.id===receipt.id &&
    item.title===receipt.title && item.text===receipt.text && item.version!=null)
  useEffect(()=>{
    if(draft) setReceipt(undefined)
  },[!!draft])
  useEffect(()=>{
    if(!saved) return
    const timer=setTimeout(()=>setReceipt(undefined),15000)
    return ()=>clearTimeout(timer)
  },[saved?.id])
  const [panel,setPanel] = useState<boolean>(false)
  const [restoreVersion,setRestoreVersion]=useState(0)
  useEffect(()=>{
    const refresh=()=>setRestoreVersion(n=>n+1)
    window.addEventListener('recall-restored',refresh)
    return ()=>window.removeEventListener('recall-restored',refresh)
  },[])
  const [queue,enqueue]=useState<import('./audio-dialog').BatchResult[]>([])
  const [quick,setQuick]=useState(false)

  const searchInput = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLUListElement>(null)
  useEffect(() => {
    if (!navigation || busy || hidden) return
    function shortcut(event: KeyboardEvent) {
      if(document.querySelector('dialog[open]')||event.isComposing||event.repeat||!shortcutsEnabled())return
      const key=event.key.toLowerCase()
      if(key==='escape'&&assistant){showAssistant(false);return}
      if(event.altKey&&!event.ctrlKey&&!event.metaKey&&draft&&!(event.target as HTMLElement)?.closest?.('input,textarea,select,[contenteditable]')){
        if(key==='a'){event.preventDefault();showAssistant(v=>!v)}
        if(key==='p'){
          const player=document.querySelector<HTMLAudioElement>('.conversation-editor audio')
          if(player){event.preventDefault();if(player.paused)void player.play().catch(()=>setError('Áudio indisponível.'));else player.pause()}
        }
      }
      if ((event.metaKey || event.ctrlKey) && key === 'k') {
        event.preventDefault()
        setPanel(true)
      }
    }
    document.addEventListener('keydown',shortcut)
    return () => document.removeEventListener('keydown',shortcut)
  },[!!navigation,busy,assistant,!!draft,hidden])
  useEffect(() => { if (draft && navigation) window.scrollTo(0,0) },[!!draft])
  const unsaved = !onLocalCopy && (queue.length>0 || edited || (guest && conversations.length > 0))
  useEffect(() => {
    if (!unsaved) return
    function warn(event: BeforeUnloadEvent) { event.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [unsaved])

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

  function select(next: View, path: string) {
    if (!navigation || busy || document.querySelector('.recorder[open]')) return false
    expandTools(false)
    if (next === 'text' && draft) {
      if (edited && !window.confirm('Descartar as alterações desta conversa?')) return false
      setDraft(undefined)
      setError('')
    }
    setView(next)
    setSearch('')
    navigation.navigate(path)
    return true
  }

  const cue=useRef<number|undefined>(undefined)
  function reveal(start: number, end: number) {
    cue.current=start
    setView('text')
    requestAnimationFrame(() => {
      const area = editor.current
      if (!area) return
      window.dispatchEvent(new CustomEvent('recall-seek',{detail:start}))
      area.focus()
      area.setSelectionRange(end,end)
      area.setSelectionRange(start,end)
      area.scrollIntoView({ block: 'center' })
    })
  }

  function open(conversation?: Conversation<Version | null>, match=view==='text'?term:'') {
    cue.current=undefined;instruct('')
    expandTools(false)
    if (!conversation) setView('text')
    setConsent(false)
    const raw = conversation?.text ?? ''
    const body = navigation ? separatePlan(raw) : {text:raw,tasks:[]}
    setDraft({ conversation, title: conversation?.title ?? '', ...body })
    if (navigation && match) {
      const at = searchKey(body.text).indexOf(match)
      if (at !== -1) reveal(at,at + match.length)

    }
    setConfirmDelete(false)
    setError('')
  }

  async function importTranscript(file: File) {
    setBusy(true)
    setError('')
    try {
      const segments = await readTranscript(file)
      const text = segments.map(({ text, speaker, start_ms,end_ms }) => {
        const body = speaker ? `${speaker}: ${text}` : text
        if (!navigation || start_ms == null) return body
        if(end_ms!=null||start_ms%1000)return '['+displayTime(start_ms)+(end_ms==null?'':'–'+displayTime(end_ms))+'] '+body
        const seconds = Math.floor(start_ms / 1000)
        const time = [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2,'0')).join(':')
        return `[${time}] ${body}`
      }).join('\n\n')
      if (!text || text.length > maxText) throw new Error('O texto está vazio ou excede 100 mil caracteres.')
      setConsent(false)
      setDraft({ title: file.name.replace(/\.[^.]+$/, '').slice(0, maxTitle), text })
      setConfirmDelete(false)
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Falha ao abrir o arquivo.') }
    finally { setBusy(false) }
  }

  function showSaved(id:string, value:Transcript) {
    setSearch('')
    marks.resetFilters()
    setReceipt({id,...value})
    navigation?.navigate('/conversas')
  }

  // A temporary review must never enter the draft or notebook recovery paths.
  const saveReview = source && navigation && !navigation.user.isAnonymous ? async (value:Transcript) => {
    const id = await source.write(undefined,value)
    if (!id) throw new Error('Salvamento sem confirmação.')
    showSaved(id,value)
  } : undefined

  async function write(draft: Draft<Version | null>, remove = false) {
    const title = draft.title.trim()
    if (!remove && draft.tasks?.some(t => !validTask(t))) {
      setView('report')
      setError('Preencha ou remova as tarefas em branco e confira os prazos.')
      return
    }
    const text = withPlan(draft.text.trim(),draft.tasks ?? [])
    if (!remove && (!title || !draft.text.trim() || title.length > maxTitle || text.length > maxText)) {
      setError(text.length > maxText ? 'O texto e as tarefas juntos excedem 100 mil caracteres.' : 'Preencha o título e a transcrição.')
      if (!draft.text.trim()) setView('text')
      return
    }
    setBusy(true)
    setError('')
    const previous = draft.conversation
    try {
      let savedId=previous?.id
      if (!source) {
        const id = previous?.id ?? crypto.randomUUID()
        savedId=id
        setConversations(items => {
          const rest = items.filter(item => item.id !== id)
          return remove ? rest : [{ id, title, text, version: null, updated: Date.now() }, ...rest]
        })
      } else {
        const created=await source.write(previous, remove ? null : { title, text })
        if(created)savedId=created
        if(savedId&&scope.startsWith('user:')&&(remove||(draft.retain&&draft.media))){
          try{await (await import('./media')).deviceMedia(scope,savedId,remove?null:draft.media)}
          catch{alert(remove?'Texto excluído. Limpe os dados do site para remover o áudio local.':'Texto salvo, mas o navegador não guardou a cópia de áudio.')}
        }
      }
      if(scope&&!remove&&savedId&&holder.current){
        try{storeBook(scope,savedId,{...holder.current,original:holder.current.original||draft.text})}
        catch{
          if(confirm('Texto salvo. Não foi possível gravar o histórico local. Baixar agora um arquivo com o original, notas, mapas, relatórios e chats desta conversa?'))
            exportText({title:'Recall - histórico',text:JSON.stringify(holder.current)})
        }
      }
      if (scope && remove && previous) {
        marks.update(previous.id)
        try{
          storage(scope).removeItem('recall:'+scope+':studio-v1:'+previous.id)
          const folders=read(scope,'organizer-v1')
          if(folders?.assignments){delete folders.assignments[previous.id];storage(scope).setItem('recall:'+scope+':organizer-v1',JSON.stringify(folders))}
          const links=read(scope,'links')
          if(Array.isArray(links))storage(scope).setItem('recall:'+scope+':links',JSON.stringify(links.filter(l=>l.a!==previous.id&&l.b!==previous.id)))
          storage(scope).removeItem('recall:'+scope+':history:'+previous.id)
        }catch{alert('Limpe os dados do site para remover vínculos locais restantes.')}
      }
      setDraft(undefined)
      setView('text')
      if (navigation && source && !remove && savedId) {
        showSaved(savedId,{title,text})
      } else if (!previous) setSearch('')
    } catch (reason) {
      const firebaseError = reason && typeof reason === 'object' && 'code' in reason
      setError(firebaseError && reason.code==='permission-denied'
        ? 'O Firebase recusou a gravação. Confira a conta e a permissão de acesso. Baixe o TXT antes de sair.'
        : !firebaseError && reason instanceof Error ? reason.message : 'Não foi possível gravar a alteração. Mantenha esta aba aberta e tente novamente.')
    } finally { setBusy(false) }
  }

  function save(event: FormEvent) {
    event.preventDefault()
    if (draft) void write(draft)
  }

  const reading = useReading()
  const term = searchKey(search.trim())
  const visible = classicHome ? active.slice(0,3) : active.filter(item => marks.matches(item.id) && (!term || (item.updated && new Date(item.updated).toLocaleDateString('pt-BR').includes(term)) || searchKey(item.title).includes(term) || searchKey(item.text).includes(term)))

  if (!classicHome && navigation && reading.alphabetical) visible.sort((a,b)=>a.title.localeCompare(b.title,'pt-BR',{numeric:true}))

  const searchBox = <label data-tour="search-list" className="workspace-search">
    <Search size={17} aria-hidden="true" />
    <input type="search" ref={searchInput} onKeyDown={event=>{
      if (busy || !visible.length || event.nativeEvent.isComposing) return
      if (event.key==='Enter') {event.preventDefault();open(visible[0])}
      if (event.key==='ArrowDown' || event.key==='ArrowUp') {
        event.preventDefault()
        list.current?.querySelectorAll('button')[event.key==='ArrowDown'?0:visible.length-1]?.focus()
      }
    }} aria-keyshortcuts="Control+k Meta+k" placeholder="Buscar conversas" aria-label="Buscar conversas" value={search} onChange={event => setSearch(event.target.value)} />
  </label>

  const home=classicHome&&!draft
  const mainTools=['summary','map','reports','skills']
  const editTitle = draft?.conversation ? 'Editar conversa' : 'Nova conversa'
  const Container = onLocalCopy ? 'section' : 'main'
  const selectedTool = tools.find(tool => tool.key === view)
  return <>
    {navigation && <Sidebar editing={!!draft} hasText={!!draft?.text.trim()} stored={!!draft?.conversation?.id} navigation={navigation} view={view} select={select} search={()=>setPanel(true)}>
      <Library scope={scope} current={draft?.conversation?.id} favorite={id=>marks.update(id,{tags:marks.items[id]?.tags??[],star:!marks.items[id]?.star})} items={conversations} stars={id=>!!marks.items[id]?.star} shelf={shelf} visit={libraryOpen}
        edit={(i,duplicate)=>libraryOpen(i,duplicate?'duplicate':'rename')} remove={i=>libraryOpen(i,'delete')}/>
    </Sidebar>}
    {navigation && panel && <CommandSearch scope={scope} items={active} marks={marks.items} hide={reading.hide}
      close={()=>setPanel(false)} loadMore={loadMore} paging={paging} loading={loading} error={connectionError}
      visit={(item,term,next)=>{
        if(busy || (edited&&!confirm('Descartar alterações e abrir a conversa?')))return
        setPanel(false);setSearch('');open(item,term);setView(next);navigation.navigate('/conversas')
      }}
      command={(next,target)=>{
        setPanel(false)
        if(target==='.visuals-button'){document.querySelector<HTMLButtonElement>(target)?.click();return}
        if(select(next,next==='text'?'/app':'/conversas')&&target)requestAnimationFrame(()=>document.querySelector<HTMLButtonElement>(target)?.click())
      }}/>}
    <Container hidden={hidden} className="workspace" data-home={home} data-unsaved={unsaved || undefined} aria-busy={busy} aria-label={onLocalCopy ? 'Conversas da conta' : undefined}>
    {!draft && receipt && <div className="save-receipt">
      <p role="status"><strong>Conversa salva na conta.</strong> {receipt.title}
        {!saved && <small> A lista ainda não confirmou esta versão. Você pode baixar o texto agora.</small>}
        {saved && shelf.state[saved.id]==='archive' && <small> No Arquivo.</small>}
        {saved && shelf.state[saved.id]==='trash' && <small> Na Lixeira.</small>}
      </p>
      {saved ? <button className="secondary" onClick={()=>libraryOpen(saved)}>Abrir conversa</button> :
        <button className="secondary" disabled={loading} onClick={()=>setRetry(n=>n+1)}>Atualizar lista</button>}
      <button className="text-button" onClick={()=>exportText(receipt)}>Baixar TXT</button>
      <button className="text-button" aria-label="Fechar confirmação" onClick={()=>setReceipt(undefined)}>×</button>
    </div>}
    {!draft && recovery.backups.map(item=><div key={item.id} className="organize restore">
      <strong>{item.live?'Transcrição interrompida':'Rascunho'} · {item.copy.title || 'Sem título'}
        {item.live && <small> · {dateLabel.format(item.updated)} · Só texto neste navegador</small>}
      </strong>
      {item.copy.text.length>maxText ? <button onClick={()=>exportText(item.copy)}>Baixar TXT completo</button> :
        <button disabled={busy} onClick={()=>void recovery.dismiss(item,copy=>{
          setDraft({...copy,live:item.live});setConsent(false);setConfirmDelete(false);setView('text');setError('')
        })}>Recuperar cópia</button>}
      <button className="secondary" onClick={()=>{if(confirm('Descartar este rascunho?')) void recovery.dismiss(item)}}>Descartar</button>
    </div>)}
    {!draft&&queue.length>0&&<section className="batch" aria-label="Transcrições do lote">
      <h2>Prontas para revisar</h2><small>Abra e salve cada texto antes de sair. A fila fica só nesta janela.</small>
      {queue.map(item=><div key={item.key}><button className="secondary" disabled={busy} onClick={()=>{
        setView('text');setDraft(item);setConsent(false);setConfirmDelete(false);setError('')
        enqueue(q=>q.filter(v=>v.key!==item.key))
      }}>{item.title}</button><button className="text-button" onClick={()=>exportText(item)}>TXT</button></div>)}
    </section>}
    {classicHome && !draft && <WebCapture guest={guest} recording={guest?undefined:recovery.recording} onSaveReview={saveReview} onBatch={result=>enqueue(q=>[...q,result])} reviewNow={()=>setQuick(true)} quick={quick} finishQuick={()=>setQuick(false)} busy={busy} onCreate={() => open()} onImport={() => importInput.current?.click()} onTranscript={(title, text, media, live) => {
      setConsent(false)
      setConfirmDelete(false)
      setError('')
      setDraft({ title, text,media,live })
    }}/>}

    <header className="workspace-heading" hidden={(!!draft && !!navigation)||(home&&!active.length)}>
      <div>
        {onLocalCopy ? <h2>Conversas da conta</h2> : home ? <h2>Recentes</h2> :
          <h1>{draft ? editTitle : selectedTool?.label ?? 'Suas conversas'}</h1>}
        {guest && !home && <p>Sessão temporária</p>}
        {selectedTool && !draft && <p>Escolha uma conversa</p>}
        {onLocalCopy && !draft && <p>Acesse suas transcrições em qualquer dispositivo com a sua conta.</p>}
      </div>
      <div className="workspace-actions" hidden={classicHome || (!!draft && !onLocalCopy)}>
        <label data-tour="import-text" className="button secondary import-file"><FileUp size={17} /> Importar texto
          <input ref={importInput} type="file" accept=".txt,.md,.srt,.vtt,.json" disabled={busy || !!draft}
            onChange={event => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) void importTranscript(file)
            }} />
        </label>
        <button data-tour="new-text" className="button primary" disabled={busy || !!draft} onClick={() => open()}><Plus size={18} /> Nova conversa</button>
      </div>
      {home && <button type="button" className="text-button see-all" onClick={()=>select('text','/conversas')}>Ver todas <ChevronRight size={16}/></button>}
    </header>
    {error && !draft && <p role="alert">{error}</p>}
    {connectionError && <div className="workspace-message">
      <p role="alert">{connectionError}</p>
      <button className="button secondary" onClick={() => setRetry(value => value + 1)}>Tentar novamente</button>
    </div>}
    {draft ? <Notebook key={draft.conversation?.id??'draft'} scope={scope} id={draft.conversation?.id} text={draft.text} initial={draft.original} holder={holder} change={text=>setDraft({...draft,text})}>
      <div className="edit-layout" data-chat={assistant&&!confirmDelete}>
      <form className="conversation-editor"  onSubmit={save} onKeyDown={e=>{
          if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'&&shortcutsEnabled()){e.preventDefault();if(!busy&&!confirmDelete)e.currentTarget.requestSubmit()}
        }} data-web={!!navigation}>
        {navigation && <div className="editor-tools">
          <button type="button" className="text-button" onClick={() => select('text','/conversas')}>‹ Conversas</button>
          <button type="button" data-tour="edit-assistant" className="secondary ask-recall" aria-expanded={assistant} onClick={()=>{instruct('');showAssistant(!assistant)}}>Recall Assistant</button>
          <span>{draft.example ? 'Exemplo' : guest ? 'Sessão temporária' : editTitle}{recoverable ? recovery.failed?' · Falha ao guardar rascunho':draft.live?' · Rascunho neste navegador':' · Rascunho nesta aba' : ''}</span>
        </div>}

        {navigation && <ReviewWarnings area={editor} text={draft.text} reveal={reveal}/>}
        {navigation && draft.conversation && <Organize mark={marks.items[draft.conversation.id]} save={m=>marks.update(draft.conversation!.id,m)}/>}
        {onLocalCopy && <h2>{editTitle}</h2>}
        <label data-tour="edit-title" className="title-input"><span>Título</span><input placeholder="Título da conversa" required value={draft.title} maxLength={maxTitle} disabled={busy}
          onChange={event => setDraft({ ...draft, title: event.target.value })} /></label>
        {navigation&&<Suspense fallback={null}><div className="precision">
          <Playback cue={cue} key={draft.conversation?.id??'draft'} reading={view==='text'} scope={scope} id={draft.conversation?.id} media={draft.media} retain={!!draft.retain} onRetain={retain=>setDraft({...draft,retain})} text={draft.text} change={text=>setDraft({...draft,text})}/>
        </div></Suspense>}
        {navigation && <div className="reading-tabs" role="group" aria-label="Visualização">
          <button type="button" data-tour="text-tab" className="secondary" aria-pressed={view === 'text'} onClick={() => setView('text')}><FileText size={16}/> Transcrição</button>
          {tools.filter(t=>mainTools.includes(t.key)||(!moreTools&&t.key===view)).map(({key,label,Icon}) => <button type="button" key={key} className="secondary" aria-pressed={view === key} onClick={() => {setView(key);expandTools(false)}}><Icon size={16}/>{label}</button>)}
          <button type="button" className="secondary" data-tour="edit-tools" aria-expanded={moreTools} onClick={()=>expandTools(!moreTools)}>Mais <ChevronDown size={15}/></button>
          {moreTools&&<div className="extra-tabs">{tools.filter(t=>!mainTools.includes(t.key)).map(({key,label,Icon})=><button type="button" key={key} className="secondary" aria-pressed={view===key} onClick={()=>{setView(key);expandTools(false)}}><Icon size={16}/>{label}</button>)}</div>}
        </div>}
        {view==='reports'||view==='skills'||view==='links'?<fieldset disabled={busy}><Suspense fallback={<small role="status">Carregando…</small>}>
          <Studio key={draft.conversation?.id??'draft'} scope={scope} id={draft.conversation?.id} current={{title:draft.title,text:draft.text,updated:draft.conversation?.updated}} view={view}
            others={active.filter(s=>s.id!==draft.conversation?.id).map(s=>({...s,text:separatePlan(s.text).text}))}
            app={aiApp} ask={prompt=>{instruct(prompt);showAssistant(true)}}
            visit={id=>{const item=active.find(s=>s.id===id);if(item)libraryOpen(item)}} reveal={reveal} navigate={setView}/>
        </Suspense></fieldset>:view !== 'text' && <fieldset disabled={busy}><Suspense fallback={<p role="status">Carregando…</p>}><Insights scope={scope} key={view==='study'?view+restoreVersion:view} view={view} title={draft.title} text={draft.text} reveal={reveal} plan={draft.tasks ?? []} change={tasks => setDraft({...draft,tasks})}
          download={text => exportText({title: draft.title + ' - ' + selectedTool?.label, text})}/></Suspense></fieldset>}
        {!onLocalCopy && view === 'text' && <div className="editor-tools text-actions">
          <span>{draft.text.trim() ? draft.text.trim().split(/\s+/).length : 0} palavras</span>
          <CopyText area={editor} text={draft.text}/>
          <button type="button" className="text-button" disabled={!draft.text.trim()} onClick={() => exportText({title:draft.title,text:withPlan(draft.text,draft.tasks ?? [])})}><Download size={16}/> Baixar TXT</button>
        </div>}
        <label hidden={view !== 'text'}>{!navigation && 'Transcrição'}<textarea className={navigation && reading.large ? "large-transcript" : undefined} ref={editor} data-tour="edit-text" aria-label="Transcrição" required={view === 'text'} value={draft.text} maxLength={maxText} rows={12} disabled={busy}
          onChange={event => setDraft({ ...draft, text: event.target.value })} /></label>
        {navigation&&<small className="storage-note">{guest?'Visitante · Histórico só nesta sessão.':'Original, notas, mapas, relatórios e chats ficam neste navegador, sem criptografia própria.'}</small>}
        {navigation&&draft.conversation&&conversations.some(c=>c.id===draft.conversation?.id&&c.text!==draft.conversation.text)&&<div className="conflict">
          <strong>A versão da conta mudou</strong>
          <details><summary>Comparar com a conta</summary><pre>{conversations.find(c=>c.id===draft.conversation?.id)?.text}</pre></details>
          <button type="button" className="secondary" onClick={()=>{setDraft({...draft,conversation:undefined,title:('Cópia de '+draft.title).slice(0,maxTitle)});setConsent(false)}}>Manter edição como cópia</button>
          <button type="button" className="secondary" onClick={()=>{if(confirm('Descartar a edição e abrir a versão da conta?'))open(conversations.find(c=>c.id===draft.conversation?.id))}}>Usar versão da conta</button>
        </div>}
        {requireConsent && !confirmDelete && <label className="check"><input type="checkbox" required checked={consent} onChange={event => setConsent(event.target.checked)}/>Tenho autorização para salvar esta conversa na nuvem.</label>}
        {error && <p role="alert">{error}</p>}
        {busy && navigation && source && !confirmDelete && <p role="status">Aguardando confirmação do Firebase. Mantenha esta aba aberta.</p>}
        {confirmDelete ? <div className="workspace-message" role="group" aria-label="Confirmação de exclusão">
          <p>Excluir esta conversa permanentemente?</p>
          <button type="button" className="button secondary" disabled={busy} onClick={() => void write(draft, true)}>Confirmar exclusão</button>
          <button type="button" className="button secondary" disabled={busy} onClick={() => setConfirmDelete(false)}>Voltar à edição</button>
        </div> : <div className="workspace-actions">
          <button data-tour="save-text" className="button primary" disabled={busy}>{!onLocalCopy && <Save size={16}/>}{busy ? 'Salvando…' : 'Salvar conversa'}</button>
          <button type="button" className="button secondary" disabled={busy} onClick={() => {
            if (!onLocalCopy && edited && !window.confirm('Fechar e descartar as alterações desta conversa?')) return false
            setDraft(undefined)
            setView('text')
            setError('')
          }}>Fechar edição</button>
          {onLocalCopy && draft.conversation && <button type="button" className="button secondary" disabled={busy || !draft.title.trim() || !draft.text.trim()} onClick={async () => {
            setBusy(true)
            setError('')
            try { await onLocalCopy({ title: draft.title.trim(), text: draft.text.trim() }) }
            catch (reason) { setError(reason instanceof Error ? reason.message : 'Não foi possível copiar a conversa para o cofre.') }
            finally { setBusy(false) }
          }}>Abrir cópia no cofre local</button>}
          {draft.conversation && <button type="button" className="text-button" disabled={busy} onClick={() => setConfirmDelete(true)}>{!onLocalCopy && <Trash2 size={16}/>}Excluir conversa</button>}
        </div>}
      </form>
      {navigation&&!confirmDelete&&assistant&&<Suspense fallback={<small>Carregando consulta…</small>}><Assistant
        scope={scope} prompt={instruction} app={aiApp} current={{id:'current',title:draft.title,text:draft.text}}
        others={active.filter(i=>i.id!==draft.conversation?.id).map(c=>({id:c.id,title:c.title,text:separatePlan(c.text).text}))}
        close={()=>showAssistant(false)} skills={()=>{setView('skills');showAssistant(false)}}
        visit={r=>{
          if(r.id!=='current'){
            const item=active.find(c=>c.id===r.id)
            if(!item||busy||edited&&!confirm('Descartar a edição e abrir outra fonte?'))return
            open(item,'')
          }
          if(window.innerWidth<1100||r.id!=='current')showAssistant(false)
          reveal(r.start,r.start+r.body.length)
        }}/></Suspense>}
      </div>
    </Notebook> : <>
      {!classicHome && searchBox}
      {source && navigation?.route==='/conversas' && <LocalOriginals scope={scope} known={conversations}
        recover={(title,text)=>{open();setDraft({title,text})}}/>}
      {!home && navigation && (term || marks.filtered) && <button className="text-button" type="button"
        onClick={()=>{setSearch('');marks.resetFilters()}}>Limpar busca e filtros</button>}
      {navigation && !home && (!!conversations.length || marks.filtered) && marks.filters}
      {loading ? <p role="status">Carregando conversas…</p> : visible.length ? <ul className="conversation-list" ref={list} onKeyDown={event=>{
        if (!['ArrowDown','ArrowUp','Escape'].includes(event.key)) return
        event.preventDefault()
        const buttons=Array.from(event.currentTarget.querySelectorAll('button'))
        const next=buttons.indexOf(event.target as HTMLButtonElement)+(event.key==='ArrowDown'?1:-1)
        if (event.key==='Escape' || !buttons[next]) searchInput.current?.focus()
        else buttons[next].focus()
      }}>
        {visible.map(conversation => <li key={conversation.id}>
          <button className="button secondary" onClick={() => open(conversation)} disabled={busy}>
            {!onLocalCopy && <MessageSquare size={18}/>}
            <strong>{marks.items[conversation.id]?.star && '★ '}{conversation.title}
              {!home && marks.items[conversation.id]?.tags.map(t=><small key={t}> #{t}</small>)}</strong>{!home && (!navigation || !reading.hide) && <span>{snippet(conversation.text,term)}</span>}
            {!onLocalCopy && conversation.updated && <time dateTime={new Date(conversation.updated).toISOString()}>{dateLabel.format(conversation.updated)}</time>}
            {!onLocalCopy && <ChevronRight size={16}/>}
          </button>
        </li>)}
      </ul> : navigation && (home || !marks.filtered) && !term && !connectionError ? <Examples open={(title,text,initialView) => {
        setDraft({title,text,example:{title,text}})
        setConsent(false)
        setConfirmDelete(false)
        setError('')
        setView(view === 'text' ? initialView : view)
      }}/> : !connectionError && <div className="empty-list">
        {!onLocalCopy && <MessageSquare size={20}/>}
        <p>{term || marks.filtered ? 'Nenhuma conversa encontrada.' : 'Nenhuma conversa salva ainda.'}</p>
      </div>}
    </>}
  </Container>
  </>
}
