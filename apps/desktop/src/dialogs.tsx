import { GuideSettings } from '../../shared/tour'
import { desktopGuides } from './desktop-tours'
import { invoke, isTauri } from '@tauri-apps/api/core'
import { MotionControls } from './motion'
import { Check, Database, Download, ExternalLink, FileText, Settings as SettingsIcon, FolderOpen, KeyRound, LoaderCircle, Monitor, Moon, Plus, ShieldCheck, Sun, Video } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { bundledChromeExtension, openExtensionsPage, call, errorText, firebaseEnabled, openWithFirebase, recoverFirebasePassword, type FirebaseMethod } from './api'
import { parseTranscript, readTranscript } from './import'
import type { Conversation, SegmentInput, Settings, Status } from './types'
import { PatientField } from './session'
import { Mark, Modal } from './ui'
import { ProviderIcon } from './provider-icon'
import { LoginSoundPrint } from './sound-print'

export type Theme = 'light' | 'dark' | 'system'

type OllamaCheck =
  | { state: 'idle' | 'checking' }
  | { state: 'ready'; models: string[] }
  | { state: 'failed'; message: string }

const downloadableModels = [
  { id: 'qwen2.5:1.5b', name: 'Qwen 2.5 1.5B', size: '1 GB' },
  { id: 'granite3.3:2b', name: 'IBM Granite 3.3 2B', size: '1,55 GB' },
] as const
type DownloadableModel = typeof downloadableModels[number]['id']

const accountProviders = [
  ['google', 'Continuar com Google'],
  ['apple', 'Continuar com Apple'],
  ['email', 'Entrar com e-mail e senha'],
] as const
const deviceProviders = [...accountProviders, ['anonymous', 'Continuar como visitante']] as const

export function AccountScreen({ status, onOpened, onRestore, onSettings }: {
  status: Status; onOpened: (status: Status) => void; onRestore: () => void
  onSettings: () => void
}) {
  const [device, setDevice] = useState(false)
  const [mode, setMode] = useState<'login' | 'register' | 'legacy'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [firebase, setFirebase] = useState<FirebaseMethod>()
  const [availability, setAvailability] = useState({ enabled: false, needsPassword: true })
  const [firebaseError, setFirebaseError] = useState('')
  useEffect(() => {
    let active = true
    firebaseEnabled().then(result => { if (active) setAvailability(result) })
      .catch(reason => { if (active) setFirebaseError(errorText(reason)) })
    return () => { active = false }
  }, [])
  const webEntry = availability.enabled && !device && !firebase && mode === 'login'
  const providerPicker = availability.enabled && device && mode === 'login' && !firebase
  const create = firebase ? !status.exists : mode === 'register'
  function changeMode(next: typeof mode) {
    setMode(next)
    setFirebase(undefined)
    setPassword('')
    setConfirmation('')
    setError('')
  }
  async function runFirebase(method: FirebaseMethod, vaultPassword: string | null) {
    setBusy(true)
    setError('')
    try { onOpened(await openWithFirebase(method, vaultPassword, !status.exists)) }
    catch (reason) { setError(errorText(reason)) }
    finally { setBusy(false) }
  }
  function choose(method: FirebaseMethod) {
    setError('')
    if (method !== 'anonymous' && availability.needsPassword) setFirebase(method)
    else void runFirebase(method, null)
  }
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (create && password !== confirmation) {
      setError('As senhas precisam coincidir.')
      return
    }
    if (firebase) { await runFirebase(firebase, password); return }
    setBusy(true)
    setError('')
    try { onOpened(await call<Status>('open', { password, create, email: mode === 'legacy' ? null : email.trim() })) }
    catch (reason) { setError(errorText(reason)) }
    finally { setBusy(false) }
  }
  async function recover() {
    setError('')
    try { await recoverFirebasePassword() }
    catch (reason) { setError(errorText(reason)) }
  }
  return <main className="account-screen">
    <div className="account-art" aria-hidden="true"><LoginSoundPrint /></div>
    <header className="account-header"><div><Mark size={28} /><strong>Recall</strong></div>
      <button type="button" className="account-settings" disabled={busy} onClick={onSettings} aria-label="Configurações" title="Configurações">
        <SettingsIcon size={19} aria-hidden="true" />
      </button></header>
    <section className="account-card" aria-labelledby="account-title">
      <div className="account-heading">
        <h1 id="account-title">{firebase ? (create ? 'Proteja seu cofre' : 'Vincule seu cofre') : create ? 'Crie sua conta' : mode === 'legacy' ? 'Abra seu cofre antigo' : 'Entre no Recall'}</h1>
        {webEntry && <p>Confirme sua conta no navegador. Volte ao app para acessar seu cofre e as conversas da conta.</p>}
        {!providerPicker && !webEntry && <p>{firebase ? (create ? 'Escolha uma senha para proteger o cofre deste dispositivo.' : 'Informe a senha atual do cofre para concluir a primeira entrada neste dispositivo.')
          : create ? 'Crie uma conta local para este dispositivo.'
          : mode === 'legacy' ? 'Use a senha que você já usava no Recall.'
          : 'Entre com seu e-mail e a senha da conta local.'}</p>}
      </div>
      {webEntry ? <div className="account-providers" aria-label="Métodos de entrada online">
        {accountProviders.map(([method, label]) =>
          <button key={method} className="button secondary account-provider" type="button" disabled={busy} onClick={() => choose(method)}>
            <ProviderIcon provider={method}/>{label}
          </button>)}
        <div className="account-links">
          <button type="button" className="text-button" disabled={busy} onClick={() => choose('register')}>Criar conta</button>
          <button type="button" className="text-button" disabled={busy} onClick={() => void recover()}>Esqueci a senha</button>
        </div>
        <button className="text-button" type="button" disabled={busy} onClick={() => { setError(''); setDevice(true) }}>Acessar dados deste dispositivo</button>
        {busy && <p role="status">Conclua a entrada no navegador.</p>}
      </div> : providerPicker ? <div className="account-providers" aria-label="Métodos de entrada">
        {deviceProviders.map(([method, label]) => <button key={method} className="button secondary account-provider" type="button" disabled={busy}
          onClick={() => choose(method)}><ProviderIcon provider={method}/>{label}</button>)}
        <div className="account-links">
          <button type="button" className="text-button" disabled={busy} onClick={() => choose('register')}>Criar conta</button>
          <button type="button" className="text-button" disabled={busy} onClick={() => void recover()}>Esqueci a senha</button>
        </div>
        {busy && <p role="status">Conclua a entrada no navegador e volte ao Recall.</p>}
      </div> : <form className="stack" onSubmit={submit}>
        {!firebase && mode !== 'legacy' && <label>E-mail<input type="email" autoComplete="username" required maxLength={254}
          placeholder="voce@exemplo.com" value={email} disabled={busy} onChange={event => setEmail(event.target.value)} /></label>}
        <label>{firebase ? (create ? 'Senha do cofre' : 'Senha atual do cofre') : 'Senha'}<input type="password" required autoComplete={create ? 'new-password' : 'current-password'}
          value={password} disabled={busy} onChange={event => setPassword(event.target.value)} minLength={create ? 12 : 1} maxLength={128} /></label>
        {create && <label>Confirme a senha<input type="password" required autoComplete="new-password" value={confirmation}
          disabled={busy} maxLength={128} onChange={event => setConfirmation(event.target.value)} /></label>}
        <button className="button primary" disabled={busy}>{firebase ? <ExternalLink size={16}/> : <KeyRound size={16}/>}
          {busy ? 'Aguarde…' : firebase ? 'Continuar no navegador' : create ? 'Criar conta' : 'Entrar'}</button>
      </form>}
      {(error || firebaseError) && <p className="form-error" role="alert">{error || firebaseError}</p>}
      {!webEntry && <div className="account-actions">
        {providerPicker && <button type="button" className="text-button" disabled={busy} onClick={() => { setError(''); setDevice(false) }}>Voltar para a conta online</button>}
        {(mode !== 'login' || firebase) && <button type="button" className="text-button" disabled={busy} onClick={() => changeMode('login')}>Voltar para entrar</button>}
        {mode === 'login' && !firebase && !status.exists && !availability.enabled && <button type="button" className="text-button" disabled={busy} onClick={() => changeMode('register')}>Criar conta</button>}
        {mode === 'login' && !firebase && status.exists && (!availability.enabled || availability.needsPassword) && <button type="button" className="text-button" disabled={busy} onClick={() => changeMode('legacy')}>Usar senha de um cofre antigo</button>}
        {!status.exists && <button type="button" className="text-button" disabled={busy} onClick={onRestore}>Restaurar backup existente</button>}
      </div>}
    </section>
  </main>
}

export function CreateDialog({ initial, initialPatient, onClose, onCreate }: {
  initialPatient: string; initial: 'manual' | 'empty' | 'import'; onClose: () => void; onCreate: (id: string) => void
}) {
  const [origin, setOrigin] = useState(initial)
  const [patient, setPatient] = useState(initialPatient)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [segments, setSegments] = useState<SegmentInput[]>([])
  const [filename, setFilename] = useState('')
  const [error, setError] = useState('')
  const [reading, setReading] = useState(false)
  const [busy, setBusy] = useState(false)
  async function upload(file?: File) {
    if (!file) return
    setReading(true); setError(''); setSegments([]); setFilename('')
    try {
      const parsed = await readTranscript(file)
      if (!parsed.length) throw new Error('O arquivo não contém trechos.')
      setSegments(parsed); setFilename(file.name)
      if (!title.trim()) setTitle(file.name.replace(/\.[^.]+$/, '').slice(0, 120))
    } catch (error) { setError(errorText(error)) }
    finally { setReading(false) }
  }
  async function submit(event: FormEvent) {
    event.preventDefault()
    setError(''); setBusy(true)
    try {
      const data = origin === 'import' ? segments : origin === 'manual' ? parseTranscript(content) : []
      if (origin !== 'empty' && !data.length) throw new Error('Adicione conteúdo ou selecione Conversa vazia.')
      onCreate(await call<string>('create', { title, origin, patient, segments: data }))
    } catch (error) { setError(errorText(error)) }
    finally { setBusy(false) }
  }
  return <Modal guide={desktopGuides.create} title={origin === 'import' ? 'Importar transcrição' : 'Nova conversa'} subtitle="Cada conversa tem seu próprio espaço e histórico." onClose={() => { if (!busy) onClose() }}>
    <form className="dialog-body stack" onSubmit={submit}>
      <div data-tour="create-origin" className="segmented" aria-label="Origem da conversa">{([
        ['manual', 'Colar texto', FileText], ['import', 'Arquivo', FolderOpen], ['empty', 'Vazia', Plus],
      ] as const).map(([key, label, Icon]) => <button key={key} type="button" aria-pressed={origin === key} disabled={busy || reading}
        onClick={() => { setOrigin(key); setError('') }}><Icon size={15} />{label}</button>)}</div>
      <label>Título<input data-tour="create-title" value={title} onChange={event => setTitle(event.target.value)} autoFocus required maxLength={120} placeholder="Ex. Alinhamento do projeto" /></label>
      <PatientField value={patient} onChange={setPatient} />
      {origin === 'manual' && <label>Transcrição<textarea rows={6} value={content} onChange={event => setContent(event.target.value)}
        placeholder="Cole ou digite a conversa. Separe os trechos com uma linha em branco." /></label>}
      {origin === 'import' && <>
        <label>Arquivo de transcrição<input type="file" accept=".txt,.md,.vtt,.srt,.json" onChange={event => void upload(event.target.files?.[0])} /></label>
        <small className="muted">TXT, Markdown, SRT, VTT ou JSON. Até 4 MB.</small>
        {filename && <div className="callout import-preview"><FileText size={17} /><div><strong>{filename} · {segments.length} trechos</strong>
          <p>{segments[0]?.text.slice(0, 260)}</p></div></div>}
      </>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dialog-actions"><button type="button" className="button secondary" disabled={busy} onClick={onClose}>Cancelar</button>
        <button data-tour="create-confirm" className="button primary" disabled={busy || reading}><Plus size={16} /> {busy || reading ? 'Preparando…' : 'Criar conversa'}</button></div>
    </form>
  </Modal>
}

export function ConversationDialog({ conversation, onClose, onSaved }: {
  conversation: Conversation; onClose: () => void; onSaved: () => void
}) {
  const [title, setTitle] = useState(conversation.title)
  const [folder, setFolder] = useState(conversation.folder)
  const [tags, setTags] = useState(conversation.tags.join(', '))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  return <Modal guide={desktopGuides.organize} title="Editar conversa" onClose={() => { if (!busy) onClose() }}>
    <form className="dialog-body stack" onSubmit={async event => {
      event.preventDefault(); setBusy(true); setError('')
      const { id, pinned, archived } = conversation
      try { await call('update', { id, pinned, archived, title, folder, tags: [...new Set(tags.split(',').map(tag => tag.trim()).filter(Boolean))] }); onSaved() }
      catch (error) { setError(errorText(error)); setBusy(false) }
    }}>
      <label>Título<input autoFocus value={title} required maxLength={120} onChange={event => setTitle(event.target.value)} /></label>
      <label>Pasta<input data-tour="conversation-folder" value={folder} maxLength={80} onChange={event => setFolder(event.target.value)} placeholder="Ex. Projetos" /></label>
      <label>Tags<input data-tour="conversation-tags" value={tags} onChange={event => setTags(event.target.value)} placeholder="Separe as tags com vírgula" /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dialog-actions"><button className="button primary" disabled={busy}>Salvar alterações</button></div>
    </form>
  </Modal>
}

export function SettingsDialog({ tab, theme, setTheme, status, onClose, onChanged, onBackup, onReplay }: {
  onReplay?: () => void
  tab: 'general' | 'models' | 'meet'; theme: Theme; setTheme: (theme: Theme) => void
  status: Status; onClose: () => void; onChanged: () => void; onBackup: () => void
}) {
  const [view, setView] = useState(tab)
  const [settings, setSettings] = useState<Settings>()
  const integrated = isTauri() && navigator.userAgent.includes('Windows')
  const [downloadId, setDownloadId] = useState<DownloadableModel>()
  const downloading = downloadId !== undefined
  const [ollama, setOllama] = useState<OllamaCheck>({ state: 'idle' })
  const [model, setModel] = useState('')
  const [embedding, setEmbedding] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [savingModels, setSavingModels] = useState(false)
  const [pairBusy, setPairBusy] = useState(false)
  const [expires, setExpires] = useState(0)
  const [extensionFolder, setExtensionFolder] = useState<string>()
  const [token, setToken] = useState('')
  useEffect(() => {
    if (!status.unlocked) return
    let live = true
    call<Settings>('settings').then(data => { if (live) { setSettings(data); setModel(data.model); setEmbedding(data.embedding) } })
      .catch(error => { if (live) setError(errorText(error)) })
    return () => { live = false }
  }, [status.unlocked])
  useEffect(() => {
    if (view !== 'meet') return
    let active = true
    bundledChromeExtension().then(folder => { if (active) setExtensionFolder(folder ?? undefined) })
      .catch(error => { if (active) setError(errorText(error)) })
    return () => { active = false }
  }, [view])
  useEffect(() => {
    if (!token || !status.unlocked || view !== 'meet') return
    let active = true
    const timer = window.setInterval(async () => {
      try {
        const next = await call<Settings>('settings')
        if (!active) return
        if (next.paired) {
          setSettings(next); setToken(''); setNotice('Extensão conectada. A captura está disponível.'); onChanged()
        } else if (Date.now() >= expires) {
          setToken(''); setNotice('O código expirou. Gere outro para conectar.')
        }
      } catch (e) { if (active) { setToken(''); setError(errorText(e)) } }
    }, 1200)
    return () => { active = false; window.clearInterval(timer) }
  }, [token, expires, view, status.unlocked, onChanged])

  useEffect(() => {
    if (integrated && view === 'models' && ollama.state === 'idle') void refreshModels()
  }, [integrated, view, ollama.state])

  async function downloadModel(id: DownloadableModel) {
    if (downloading || savingModels) return
    setError(''); setNotice(''); setDownloadId(id)
    try {
      const name = await invoke<string>('install_local_model', { model: id })
      setModel(name)
      setNotice('Modelo baixado. Clique em Salvar modelos para usar.')
      await refreshModels()
    } catch (reason) { setError(errorText(reason)) }
    finally { setDownloadId(undefined) }
  }

  async function refreshModels() {
    if (ollama.state === 'checking') return
    setOllama({ state: 'checking' })
    try {
      const result = await call<{ models: string[] }>('models')
      setOllama({ state: 'ready', models: result.models })
    } catch (error) { setOllama({ state: 'failed', message: errorText(error) }) }
  }
  async function saveModels(event: FormEvent) {
    event.preventDefault()
    if (!settings || savingModels || downloading) return
    setSavingModels(true); setError(''); setNotice('')
    try {
      await call('set_models', { model, embedding })
      setNotice('Modelos salvos.')
      onChanged()
    } catch (error) { setError(errorText(error)) }
    finally { setSavingModels(false) }
  }
  return <Modal guide={status.unlocked ? desktopGuides[view] : undefined} title="Configurações" onClose={onClose}>
    <div className="dialog-body stack">
      <div data-tour="settings-tabs" className="segmented" aria-label="Seções de configurações">
        {([['general', 'Geral', Monitor], ['models', 'Modelos', Database], ['meet', 'Chamadas', Video]] as const).map(([key, label, Icon]) =>
          <button key={key} type="button" aria-pressed={view === key} onClick={() => { setView(key); setError(''); setNotice('') }}><Icon size={15} />{label}</button>)}
      </div>
      {view === 'general' && <>
        {status.unlocked && onReplay && <button type="button" className="button secondary" onClick={()=>{onClose();onReplay()}}>Refazer tutorial</button>}
        {status.unlocked && <GuideSettings desktop/>}
        <div className="settings-row"><div><strong>Aparência</strong><p>Escolha como o Recall é exibido neste dispositivo.</p></div></div>
        <div data-tour="appearance" className="segmented">{([['light', 'Claro', Sun], ['dark', 'Escuro', Moon], ['system', 'Sistema', Monitor]] as const).map(([key, label, Icon]) =>
          <button key={key} type="button" aria-pressed={theme === key} onClick={() => setTheme(key)}><Icon size={16} />{label}</button>)}</div>
        <MotionControls />
        {status.unlocked && !status.demo && <button className="button secondary" onClick={onBackup}><Download size={16} /> Baixar backup criptografado</button>}
        <div className="callout"><Mark size={24} /><p>{status.guest ? 'Sessão de visitante em memória. As alterações são descartadas ao sair.' : status.demo ? 'Demonstração em memória com dados fictícios.' : status.unlocked ? 'Seu cofre SQLCipher está desbloqueado.' : 'Seu cofre local está fechado.'}</p></div>
      </>}
      {view === 'models' && <>
        {integrated && <div className="settings-row"><div>
          <strong>Whisper Large v3 Turbo</strong>
          <p>Transcrição padrão em português · incluído no Recall</p>
        </div></div>}
        <section className="ollama-card" aria-labelledby="ollama-title">
          <div className="ollama-header">
            <span className="ollama-icon"><Database size={19} aria-hidden="true" /></span>
            <div>
              <h3 id="ollama-title">Ollama neste dispositivo</h3>
              <p className="ollama-address">{integrated ? 'Incluído no Recall · CPU' : <code>127.0.0.1:11434</code>}</p>
            </div>
          </div>
          <p className="ollama-status" role="status">
            {ollama.state === 'idle' && 'Conexão ainda não verificada'}
            {ollama.state === 'checking' && 'Verificando conexão…'}
            {ollama.state === 'ready' && (ollama.models.length === 0 ? 'Conectado · nenhum modelo instalado'
              : ollama.models.length === 1 ? 'Conectado · 1 modelo instalado' : `Conectado · ${ollama.models.length} modelos instalados`)}
          </p>
          {ollama.state === 'failed' && <div className="form-error ollama-error" role="alert">
            <strong>{ollama.message}</strong>
            {!integrated && <p>Abra o Ollama neste computador e tente novamente. Para instalar, acesse <code>ollama.com/download</code>.</p>}
          </div>}
          {integrated && settings && ollama.state === 'ready' && downloadableModels
            .filter(({ id }) => !ollama.models.includes(id))
            .map(({ id, name, size }) => (
              <button key={id} className="button primary" type="button" disabled={downloading || savingModels} onClick={() => void downloadModel(id)}>
                {downloadId === id ? <LoaderCircle className="spin" size={16} /> : <Download size={16} />}
                {downloadId === id ? `Baixando ${name}…` : `Baixar ${name} · ${size}`}
              </button>
            ))}
          {!integrated && ollama.state === 'ready' && ollama.models.length === 0 && <p className="callout ollama-command">
            Para instalar um modelo, execute no terminal e atualize a lista.
            <code>ollama pull qwen2.5:3b</code>
          </p>}
          <button data-tour="models-refresh" type="button" className="button secondary" disabled={downloading} aria-disabled={ollama.state === 'checking'} onClick={() => void refreshModels()}>
            {ollama.state === 'checking' ? <LoaderCircle className="spin" size={16} aria-hidden="true" /> : <Database size={16} aria-hidden="true" />}
            {ollama.state === 'checking' ? 'Verificando…' : ollama.state === 'failed' ? 'Tentar novamente'
              : ollama.state === 'ready' ? 'Atualizar lista de modelos' : 'Verificar modelos instalados'}
          </button>
        </section>
        {status.unlocked ? <form className="stack model-settings" onSubmit={saveModels}>
          <label>Modelo de linguagem<input data-tour="models-name" list="ollama-models" value={model} maxLength={120} disabled={!settings || savingModels || downloading}
            onChange={event => setModel(event.target.value)} placeholder="Ex. qwen2.5:1.5b" /></label>
          <div className="model-field">
            <label>Modelo de embeddings (opcional)<input list="ollama-models" value={embedding} maxLength={120} disabled={!settings || savingModels || downloading}
              aria-describedby="embedding-help" onChange={event => setEmbedding(event.target.value)} /></label>
            <small id="embedding-help" className="muted">Deixe em branco para usar a busca textual.</small>
          </div>
          <datalist id="ollama-models">{ollama.state === 'ready' && ollama.models.map(name => <option key={name} value={name} />)}</datalist>
          <button data-tour="models-save" className="button primary" disabled={!settings || savingModels || downloading}>{savingModels ? 'Salvando…' : 'Salvar modelos'}</button>
        </form> : <p className="muted">Abra o cofre para salvar os modelos.</p>}
      </>}
      {view === 'meet' && <>
        <section className="link-console"><Video size={24}/><h3 data-tour="extension-link">{settings?.paired ? 'Extensão conectada' : 'Conectar extensão'}</h3>
          <p>{settings?.paired ? 'Abra a extensão no Chrome para transcrever sua chamada.' : 'Gere um código e digite os oito números no painel do Recall AI no Chrome.'}</p>
          {token && <div className="pin-display"><output aria-label="Código de pareamento">{token}</output>
            <button className="button secondary small" onClick={async () => {
              try { await navigator.clipboard.writeText(token); setNotice('Código copiado.') }
              catch { setNotice('Selecione o código e copie com Ctrl+C.') }
            }}>Copiar código</button><small>Válido por 2 minutos · Uso único</small></div>}
          {status.unlocked && settings?.capture_ready ? <button className="button primary" disabled={pairBusy} onClick={async () => {
            setPairBusy(true); setError(''); setNotice('')
            try {
              if (settings.paired) {
                await call('revoke_pairing'); setSettings({ ...settings, paired:false }); setToken(''); onChanged()
              } else {
                const result = await call<{pin:string}>('begin_pairing')
                setToken(result.pin); setExpires(Date.now() + 120000)
              }
            } catch (e) { setError(errorText(e)) } finally { setPairBusy(false) }
          }}>{settings.paired ? 'Desconectar extensão' : token ? 'Gerar outro código' : 'Gerar código'}</button> :
            <p>{status.unlocked ? 'Aguardando a ponte local do Recall.' : 'Abra o cofre para conectar a extensão.'}</p>}
        </section>
        <details className="extension-install"><summary data-tour="extension-install">Instalar a extensão no Chrome</summary>
          <p>Abra <code>chrome://extensions</code>, ative o <b>Modo do desenvolvedor</b> e escolha <b>Carregar sem compactação</b>.</p>
          {extensionFolder ? <><label>Pasta da extensão instalada<input value={extensionFolder} readOnly onFocus={event => event.target.select()}/></label>
            <div className="extension-tools"><button className="button secondary" onClick={async () => {
              try { await navigator.clipboard.writeText(extensionFolder); setNotice('Caminho da pasta copiado.') } catch { setNotice('Selecione o caminho e copie com Ctrl+C.') }
            }}>Copiar caminho</button><button className="button secondary" onClick={async () => {
              try { await openExtensionsPage() } catch { setError('Abra chrome://extensions no Chrome para continuar.') }
            }}>Abrir extensões no Chrome</button></div></> : <p>Selecione a pasta da extensão do Recall AI.</p>}
        </details>
      </>}
      {notice && <p className="callout" role="status"><Check size={17} />{notice}</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
    </div>
  </Modal>
}

export function BackupDialog({ restore, deviceKey, onClose, onRestored, onExported }: {
  restore: boolean; deviceKey?: boolean; onClose: () => void; onRestored: (status: Status) => void; onExported: () => void
}) {
  const [password, setPassword] = useState('')
  const [file, setFile] = useState<File>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return <Modal title={restore ? 'Restaurar backup' : 'Backup criptografado'} onClose={() => { if (!busy) onClose() }}>
    <form className="dialog-body stack" onSubmit={async event => {
      event.preventDefault(); setError(''); setBusy(true)
      try {
        if (restore) {
          if (!file || file.size > 12_000_000) throw new Error('Selecione um backup criptografado de até 12 MB.')
          const bytes = new Uint8Array(await file.arrayBuffer())
          const chunks = []
          for (let i = 0; i < bytes.length; i += 24_576) chunks.push(String.fromCharCode(...bytes.subarray(i, i + 24_576)))
          const data = await call<Status>('restore', { password, backup: btoa(chunks.join('')) })
          setPassword(''); onRestored(data)
        } else {
          const encoded = await call<string>('backup', { password })
          const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0))
          const url = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }))
          const link = document.createElement('a')
          link.href = url
          link.download = `recall-backup-${new Date().toISOString().slice(0, 10)}.sqlite`
          link.click()
          window.setTimeout(() => URL.revokeObjectURL(url), 5000)
          setPassword(''); onExported()
        }
      } catch (error) { setError(errorText(error)) }
      finally { setBusy(false) }
    }}>
      <div className="callout"><ShieldCheck size={17} /><p>{restore
        ? 'A restauração é feita em um novo cofre. Use a senha do cofre de origem.'
        : deviceKey ? 'Escolha uma senha para criptografar esta cópia. Você precisará dela ao restaurar. O limite é de 12 MB.'
        : 'A cópia mantém a criptografia e a senha do cofre. O limite para download é de 12 MB.'}</p></div>
      {restore && <label>Arquivo de backup<input required type="file" accept=".sqlite,.db" onChange={e => setFile(e.target.files?.[0])} /></label>}
      <label>{deviceKey && !restore ? 'Senha do backup' : 'Senha do cofre'}<input required minLength={deviceKey && !restore ? 12 : 1} maxLength={128} type="password" autoComplete={deviceKey && !restore ? 'new-password' : 'current-password'} value={password}
        onChange={event => setPassword(event.target.value)} /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dialog-actions"><button type="button" className="button secondary" disabled={busy} onClick={onClose}>Cancelar</button>
        <button className="button primary" disabled={busy}>{restore ? 'Restaurar cofre' : 'Gerar backup'}</button></div>
    </form>
  </Modal>
}
