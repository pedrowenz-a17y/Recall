import { initializeApp, type FirebaseOptions } from 'firebase/app'
import {
  GoogleAuthProvider, OAuthProvider, createUserWithEmailAndPassword, inMemoryPersistence,
  initializeAuth, sendPasswordResetEmail, signInAnonymously, signInWithEmailAndPassword, signInWithPopup, signOut, browserPopupRedirectResolver,
  type UserCredential,
} from 'firebase/auth'
import { useState, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import './styles.css'

const labels = {
  google: 'Continuar com Google',
  apple: 'Continuar com Apple',
  email: 'Entrar com e-mail',
  register: 'Criar conta por e-mail',
  anonymous: 'Continuar como visitante',
  reset: 'Recuperar senha',
}
type Method = keyof typeof labels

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
      let credentials: UserCredential
      switch (method) {
        case 'register': credentials = await createUserWithEmailAndPassword(auth, email, password); break
        case 'email': credentials = await signInWithEmailAndPassword(auth, email, password); break
        case 'google': credentials = await signInWithPopup(auth, new GoogleAuthProvider()); break
        case 'anonymous': credentials = await signInAnonymously(auth); break
        case 'apple': credentials = await signInWithPopup(auth, new OAuthProvider('apple.com')); break
      }
      const token = await credentials.user.getIdToken()
      await signOut(auth)
      destination.hash = token
      location.replace(destination)
    } catch (reason) {
      setBusy(false)
      const code = reason && typeof reason === 'object' && 'code' in reason ? reason.code : ''
      switch (code) {
        case 'auth/popup-closed-by-user': setError('A janela de entrada foi fechada. Você pode tentar de novo.'); break
        case 'auth/popup-blocked': setError('O navegador bloqueou a janela de entrada. Permita a abertura e tente novamente.'); break
        case 'auth/operation-not-allowed': setError('Ative este método em Authentication no console do Firebase.'); break
        case 'auth/weak-password': setError('Escolha uma senha que atenda à política do Firebase.'); break
        case 'auth/email-already-in-use': setError('Já existe uma conta para esse e-mail. Volte ao Recall e escolha entrar.'); break
        case 'auth/account-exists-with-different-credential': setError('Use o método que você já cadastrou para este e-mail.'); break
        default: setError('O login não foi concluído. Confira as credenciais e tente novamente.')
      }
    }
  }

  return <main>
    <header>Recall AI</header>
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

const root = createRoot(document.getElementById('root')!)
async function start() {
  const params = new URLSearchParams(location.search)
  const method = params.get('method')
  const destination = returnAddress(params.get('return'))
  if (!method || !Object.hasOwn(labels, method) || (method !== 'reset' && !destination)) {
    root.render(<main><header>Recall AI</header><h1>Abra o Recall</h1><p>Inicie a entrada pelo aplicativo para voltar ao seu cofre.</p></main>)
    return
  }
  const response = await fetch('/__/firebase/init.json', { cache: 'no-store' })
  if (!response.ok) throw new Error()
  const options: FirebaseOptions = await response.json()
  if (!options.apiKey || !options.projectId || !options.authDomain) throw new Error()
  root.render(<SignIn options={options} method={method as Method} destination={destination}/>)
}
void start().catch(() => {
  root.render(<main><header>Recall AI</header><h1>Configuração indisponível</h1><p>Confira a configuração do Recall no Firebase Hosting.</p></main>)
})
