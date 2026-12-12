import { Landing } from './landing'
import { AccountMenu } from './account-menu'
import { SettingsMenu } from './settings'
import { clearDraft } from './personal'
import type { FirebaseApp } from 'firebase/app'
import {
  browserLocalPersistence, getAuth, inMemoryPersistence, onIdTokenChanged, sendEmailVerification,
  sendPasswordResetEmail, setPersistence, signOut, updateProfile, type Auth, type User,
} from 'firebase/auth'
import { AudioLines, ChevronLeft, ChevronRight } from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useState, type FormEvent } from 'react'
import { Opening } from './opening'
import { Signal, useSignalMotion } from './signal'
import { ProviderIcon } from '../../desktop/src/provider-icon'
import { authenticate, authError, type Method } from './web-auth'
import { InstallApp, ReleaseNotice, useOnline } from './pwa'
const GuestShell=lazy(()=>import('./guest-shell'))
const Workspace = lazy(() => import('./account-shell'))



const providers = [
  ['google', 'Continuar com Google'],
  ['apple', 'Continuar com Apple'],
  ['email', 'Entrar com e-mail e senha'],
] as const

const titles = {
  methods: 'Entre no Recall',
  google: 'Continuar com Google',
  apple: 'Continuar com Apple',
  email: 'Entrar com e-mail',
  register: 'Criar conta',
  reset: 'Redefinir senha',
}
type View = keyof typeof titles

export function WebApp({ app }: { app: FirebaseApp }) {
  const online = useOnline()
  const motion = useSignalMotion()
  const [publicEntry] = useState(() => location.pathname === '/' && !new URLSearchParams(location.search).has('signin')
    && !matchMedia('(display-mode: standalone)').matches && !(navigator as Navigator & {standalone?:boolean}).standalone)
  const [entering,setEntering] = useState(false)
  const [opening,setOpening] = useState(() => {
    const signin = new URLSearchParams(location.search).get('signin')
    return location.pathname === '/' && (!signin || signin === 'methods')
  })
  const canShowOpening = opening && motion.intro && !['off','reduce'].includes(motion.mode)
    && !matchMedia('(prefers-reduced-motion: reduce)').matches
  const finish = useCallback(() => setOpening(false), [])

  useEffect(() => {
    document.documentElement.dataset.panels = String(motion.panels)
    document.documentElement.dataset.intro = String(motion.intro)
  }, [motion])
  const [auth] = useState(() => getAuth(app))
  const [account, setAccount] = useState<{ user: User; verified: boolean } | null>()
  const [error, setError] = useState('')
  useEffect(()=>{
    let previous=auth.currentUser
    return onIdTokenChanged(auth,user=>{
      if (previous && previous.uid!==user?.uid) clearDraft(previous.isAnonymous?'guest':'user:'+previous.uid)
      previous=user
      setAccount(user ? {user,verified:user.emailVerified}:null)
    })
  },[auth])

  async function leave() {
    if (document.querySelector('[data-unsaved]') && !window.confirm('Sair da conta e descartar as alterações desta sessão?')) return
    setError('')
    try {
      const user = auth.currentUser
      await signOut(auth)
      if (user?.isAnonymous) {
        try {
          for (const key of Object.keys(sessionStorage)) {
            if (key.startsWith('recall:guest:')) sessionStorage.removeItem(key)
          }
        } catch { /* Browser storage disabled */ }
      }
      if (user) clearDraft(user.isAnonymous?'guest':'user:'+user.uid)
      await setPersistence(auth, browserLocalPersistence)
      location.replace('/')
    }
    catch (reason) { setError(authError(reason)) }
  }

  async function tryGuest(){
    if (entering) return
    setEntering(true)
    setError('')
    try {
      await setPersistence(auth,inMemoryPersistence)
      await authenticate(auth,'anonymous')
      window.scrollTo(0,0)
    } catch(reason) { setError(authError(reason)) }
    finally { setEntering(false) }
  }

  if (account === undefined) return <main aria-busy="true" aria-label="Carregando o Recall"/>
  if (publicEntry && account === null) return <Landing guest={tryGuest} busy={entering} error={error} online={online}/>
  if (canShowOpening) return <Opening audible={motion.sound} finish={finish}/>
  return <>
    {(!account || (!account.verified && !account.user.isAnonymous)) && <header className="site-header">
      <a href="/" className="brand"><AudioLines size={20} aria-hidden="true"/> Recall</a>
      <div className="header-actions">
        {account ? <AccountMenu user={account.user} leave={leave}/> : <><SettingsMenu/><InstallApp/></>}
      </div>
    </header>}
    {!online && <aside className="offline-banner" role="status">Sem conexão. Login e sincronização indisponíveis.</aside>}
    {(!account || (!account.verified && !account.user.isAnonymous)) && <ReleaseNotice/>}
    {error && <p className="site-error" role="alert">{error}</p>}
    {account && (account.verified || account.user.isAnonymous)
      ? <Suspense fallback={<main className="workspace"><p role="status">Carregando conversas…</p></main>}>
        {account.user.isAnonymous?<GuestShell key={account.user.uid} user={account.user} leave={leave}/>:
          <Workspace key={account.user.uid} app={app} user={account.user} leave={leave} />}
      </Suspense>
      : <main className="sign-in">
        <div className="sign-signal">
          <Signal entry/>
        </div>
        <section className="sign-in-card" aria-label="Conta Recall">
          {account === undefined ? <p role="status">Carregando o Recall…</p>
            : account ? <VerifyEmail auth={auth} user={account.user} />
              : <Login auth={auth} />}
        </section>
      </main>}
  </>
}

function Login({ auth }: { auth: Auth }) {
  const [view, setView] = useState<View>(() => {
    const requested = new URLSearchParams(location.search).get('signin')
    return requested && Object.hasOwn(titles, requested) ? requested as View : 'methods'
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  function show(next: View) {
    setView(next)
    setError('')
    setNotice('')
  }

  async function run(method: Method, email = '', password = '', name = '') {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (method === 'reset') {
        try { await sendPasswordResetEmail(auth, email) }
        catch (reason) {
          if (!(reason && typeof reason === 'object' && 'code' in reason && reason.code === 'auth/user-not-found')) throw reason
        }
        setNotice('Se houver uma conta para este endereço, você receberá um link.')
      } else {
        if (method === 'anonymous') await setPersistence(auth, inMemoryPersistence)
        const credential = await authenticate(auth, method, email, password)
        if (method === 'register') {
          await updateProfile(credential.user, { displayName: name })
          await sendEmailVerification(credential.user)
        }
      }
    } catch (reason) { setError(authError(reason)) }
    finally { setBusy(false) }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (view === 'methods' || view === 'google' || view === 'apple') return
    const fields = new FormData(event.currentTarget)
    const password = String(fields.get('password') ?? '')
    if (view === 'register' && password !== fields.get('confirmation')) {
      setError('As senhas precisam coincidir.')
      return
    }
    const name = String(fields.get('name') ?? '').trim()
    if (view === 'register' && !name) { setError('Informe seu nome.'); return }
    void run(view, String(fields.get('email') ?? '').trim(), password, name)
  }

  return <>
    <h1>{titles[view]}</h1>
    {view === 'methods' ? <>
      <p className="tagline">Da conversa ao próximo passo.</p>
      <div className="providers" aria-label="Métodos de entrada">
        {providers.map(([method, label]) => <button key={method} className={method === 'google' ? 'provider' : 'secondary provider'} type="button" disabled={busy}
          onClick={() => method === 'email' ? show('email') : void run(method)}>
          <ProviderIcon provider={method} /> {label}<ChevronRight size={16} aria-hidden="true"/>
        </button>)}
      </div>
      <div className="account-links">
        <button className="text-button" disabled={busy} onClick={() => show('register')}>Criar conta</button>
        <button className="text-button" disabled={busy} onClick={() => show('reset')}>Esqueci a senha</button>
      </div>
      <div className="guest-option">
        <button className="text-button" disabled={busy} onClick={() => void run('anonymous')}>
          <ProviderIcon provider="anonymous" /> Continuar como visitante
        </button>
      </div>
    </> : <>
      {view === 'google' || view === 'apple' ? <button className="secondary provider" type="button" disabled={busy}
        onClick={() => void run(view)}><ProviderIcon provider={view} /> {titles[view]}</button> : <>
        {view === 'reset' && <p>Informe o e-mail da sua conta para receber o link de recuperação.</p>}
        <form key={view} onSubmit={submit}>
          {view === 'register' && <label>Nome<input name="name" required maxLength={80} autoComplete="name" disabled={busy}/></label>}
          <label>E-mail<input name="email" type="email" autoComplete="username" required maxLength={254} disabled={busy} /></label>
          {view !== 'reset' && <label>Senha<input name="password" type="password" required
            autoComplete={view === 'register' ? 'new-password' : 'current-password'}
            minLength={view === 'register' ? 6 : undefined} maxLength={128} disabled={busy} /></label>}
          {view === 'register' && <label>Confirme a senha<input name="confirmation" type="password"
            autoComplete="new-password" required maxLength={128} disabled={busy} /></label>}
          <button disabled={busy}>{view === 'reset' ? 'Enviar link' : view === 'register' ? 'Criar conta' : 'Entrar'}</button>
        </form>
      </>}
      <button className="text-button back" type="button" disabled={busy} onClick={() => show('methods')}>
        <ChevronLeft size={16} /> Voltar para entrar
      </button>
    </>}
    {busy && <p role="status">Aguarde…</p>}
    {error && <p role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
  </>
}

function VerifyEmail({ auth, user }: { auth: Auth; user: User }) {
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function verify(send: boolean) {
    setBusy(true)
    setMessage('')
    setError('')
    try {
      if (send) {
        await sendEmailVerification(user)
        setMessage('Link enviado. Confira sua caixa de entrada.')
      } else {
        await user.reload()
        if (auth.currentUser?.uid === user.uid && user.emailVerified) await user.getIdToken(true)
        else setMessage('O e-mail ainda está pendente de confirmação.')
      }
    } catch (reason) { setError(authError(reason)) }
    finally { setBusy(false) }
  }

  return <>
    <h1>Confirme seu e-mail</h1>
    <p>Confira o link de verificação na caixa de entrada de {user.email}. Se precisar, solicite um novo link.</p>
    <div className="providers">
      <button disabled={busy} onClick={() => void verify(false)}>Já confirmei</button>
      <button className="secondary" disabled={busy} onClick={() => void verify(true)}>Enviar novo link</button>
    </div>
    {message && <p role="status">{message}</p>}
    {error && <p role="alert">{error}</p>}
  </>
}
