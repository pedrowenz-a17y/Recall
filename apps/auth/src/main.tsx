import { TutorialPage } from '../../shared/tutorial'
import { Reader } from "./invite"
import { initializeApp, type FirebaseOptions } from 'firebase/app'
import {
  inMemoryPersistence, initializeAuth, sendPasswordResetEmail, signOut, browserPopupRedirectResolver,
} from 'firebase/auth'
import { useState, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import './styles.css'
import './studio.css'
import { authenticate, authError, type Method } from './web-auth'
import { ErrorScreen } from './error-screen'
import { WebApp } from './web-app'
import { Landing } from './landing'

const labels = {
  google: 'Continuar com Google',
  apple: 'Continuar com Apple',
  email: 'Entrar com e-mail',
  register: 'Criar conta por e-mail',
  anonymous: 'Continuar como visitante',
  reset: 'Recuperar senha',
}

function returnAddress(value: string | null) {
  if (!value) return null
  try {
    const url = new URL(value)
    if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1' || !url.port
        || url.username || url.password || url.search || url.hash
        || !/^\/complete\/[a-f0-9-]{36}$/.test(url.pathname)) return null
    return url
  } catch { return null }
}

function SignIn({ options, method, destination }: { options: FirebaseOptions; method: Method; destination: URL | null }) {
  const [auth] = useState(() => initializeAuth(initializeApp(options), {
    persistence: inMemoryPersistence,
    popupRedirectResolver: browserPopupRedirectResolver,
  }))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const register = method === 'register'
  const recovery = method === 'reset'
  const withEmail = register || method === 'email' || recovery
  const [sent, setSent] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setBusy(true)
    const fields = new FormData(event.currentTarget)
    const email = String(fields.get('email') ?? '').trim()
    const password = String(fields.get('password') ?? '')
    if (register && password !== fields.get('confirmation')) {
      setBusy(false)
      setError('As senhas precisam coincidir.')
      return
    }

    try {
      if (method === 'reset') {
        try { await sendPasswordResetEmail(auth, email) }
        catch (reason) {
          if (!(reason && typeof reason === 'object' && 'code' in reason && reason.code === 'auth/user-not-found')) throw reason
        }
        setSent(true)
        setBusy(false)
        return
      }
      if (!destination) throw new Error()
      const credentials = await authenticate(auth, method, email, password)
      const token = await credentials.user.getIdToken()
      await signOut(auth)
      destination.hash = token
      location.replace(destination)
    } catch (reason) {
      setBusy(false)
      setError(authError(reason))
    }
  }

  return <main>
    <header>Recall</header>
    <h1>{labels[method]}</h1>
    <p>{recovery ? 'Informe o e-mail da sua conta para receber o link de recuperação.'
      : method === 'anonymous' ? 'A sessão de visitante é temporária.'
      : withEmail ? 'Use a senha da sua conta Firebase.'
      : 'Confirme sua conta na janela do provedor.'} Depois, volte ao Recall.</p>
    {sent ? <p role="status">Se houver uma conta com esse endereço, você receberá um e-mail para redefinir a senha.</p> : <form onSubmit={submit}>
      {withEmail && <>
        <label>E-mail<input name="email" type="email" required autoComplete="username" maxLength={254} /></label>
        {!recovery && <label>Senha da conta<input name="password" type="password" required autoComplete={register ? 'new-password' : 'current-password'} minLength={register ? 6 : undefined} maxLength={128} /></label>}
        {register && <label>Confirme a senha<input name="confirmation" type="password" required autoComplete="new-password" maxLength={128} /></label>}
      </>}
      <button disabled={busy}>{busy ? 'Aguarde…' : recovery ? 'Enviar link de recuperação' : labels[method]}</button>
      {error && <p role="alert">{error}</p>}
    </form>}
  </main>
}

// Public Firebase Web SDK settings for the Recall project.
const publicConfig: FirebaseOptions = {
  apiKey: 'AIzaSyDwYsbRYbvujF0BPm0OdomWKITpFiHUjT4',
  authDomain: 'recall-806ea.firebaseapp.com',
  projectId: 'recall-806ea',
  appId: '1:914616856493:web:e1dfee16d58a73468ebb24',
}

async function hostingConfig(): Promise<FirebaseOptions> {
  const response = await fetch('/__/firebase/init.json', { cache: 'no-store' })
  if (!response.ok) throw new Error()
  return response.json()
}

const root = createRoot(document.getElementById('root')!)
async function start() {
  if (location.pathname === '/tutorial.html') {
    root.render(<ErrorScreen><TutorialPage/></ErrorScreen>)
    return
  }
  if (location.pathname === "/" && location.hash.startsWith("#convite=")) { root.render(<Reader data={location.hash.slice(9)}/>); return }
  const params = new URLSearchParams(location.search)
  // Old installations launch at / and older bookmarks use /?signin=…
  const installed = matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & {standalone?:boolean}).standalone
  if (location.pathname === '/' && !installed && !params.has('signin')) {
    root.render(<ErrorScreen><Landing/></ErrorScreen>)
    return
  }
  if (location.pathname === '/' || location.pathname === '/app/') {
    history.replaceState(null, '', '/app' + location.search + location.hash)
  }
  const method = params.get('method')
  const destination = returnAddress(params.get('return'))
  const isBridge = location.pathname.replace(/\/$/, '') === '/recall-auth'
  if (isBridge && (!method || !Object.hasOwn(labels, method) || (method !== 'reset' && !destination))) {
    root.render(<main><header>Recall</header><h1>Abra o Recall</h1><p>Inicie a entrada pelo aplicativo para voltar ao seu cofre.</p></main>)
    return
  }
  const environment: FirebaseOptions = {
    apiKey: import.meta.env.VITE_RECALL_FIREBASE_API_KEY,
    projectId: import.meta.env.VITE_RECALL_FIREBASE_PROJECT_ID,
    appId: import.meta.env.VITE_RECALL_FIREBASE_APP_ID,
    authDomain: import.meta.env.VITE_RECALL_FIREBASE_AUTH_DOMAIN,
  }
  const options = isBridge ? await hostingConfig() : Object.values(environment).some(Boolean) ? environment : publicConfig
  if (!options.apiKey || !options.projectId || !options.authDomain || !options.appId) throw new Error()
  if (isBridge) {
    root.render(<SignIn options={options} method={method as Method} destination={destination} />)
    return
  }
  const emulator = import.meta.env.MODE === 'emulator'
  const app = initializeApp(emulator ? { apiKey: 'demo-key', projectId: 'demo-recall-saas', authDomain: 'demo-recall-saas.firebaseapp.com', appId: '1:123:web:abc' } : options)
  if (emulator) (await import('./emulator')).connectTestServices(app)
  else if (import.meta.env.VITE_RECALL_APPCHECK_SITE_KEY?.trim()) {
    const { initializeAppCheck, ReCaptchaEnterpriseProvider } = await import('firebase/app-check')
    initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(import.meta.env.VITE_RECALL_APPCHECK_SITE_KEY.trim()), isTokenAutoRefreshEnabled: true })
  }
  root.render(<ErrorScreen><WebApp app={app} /></ErrorScreen>)
}
void start().catch(() => {
  root.render(<main><header>Recall</header><h1>Configuração indisponível</h1><p>Confira a configuração do Recall no Firebase Hosting.</p></main>)
})
