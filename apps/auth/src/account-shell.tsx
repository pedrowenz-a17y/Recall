import { useEffect, useState } from 'react'
import { doc, getFirestore, onSnapshot } from 'firebase/firestore'
import type { FirebaseApp } from 'firebase/app'
import type { User } from 'firebase/auth'
import { MessagesSquare, House, Menu, UserRound, X } from 'lucide-react'
import Workspace from './web-workspace'
import { Profile } from './profile'
import { defaults, preferenceRef, type Preferences } from './account-data'
import { ReleaseNotice } from './pwa'

export default function AccountShell({ app, user }: { app: FirebaseApp; user: User }) {
  const db = getFirestore(app)
  const [prefs, setPrefs] = useState<Preferences>(defaults)
  const [warning, setWarning] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [menu, setMenu] = useState(false)
  const [route, setRoute] = useState(location.pathname)
  useEffect(() => {
    if (!menu) return
    function dismiss(event: Event) {
      if (event.target instanceof Element && !event.target.closest('.account-nav, .menu-toggle')) setMenu(false)
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMenu(false)
        document.querySelector<HTMLButtonElement>('.menu-toggle')?.focus()
      }
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('focusin', dismiss)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('focusin', dismiss)
      document.removeEventListener('keydown', escape)
    }
  }, [menu])
  useEffect(() => {
    function pop() {
      if (document.querySelector('.recorder[open]')) {
        history.replaceState(null, '', route)
        return
      }
      setRoute(location.pathname)
      setMenu(false)
    }
    window.addEventListener('popstate', pop)
    return () => window.removeEventListener('popstate', pop)
  }, [route])
  useEffect(() => {
    if (user.isAnonymous) return
    return onSnapshot(preferenceRef(db, user.uid), snapshot => {
      setPrefs(snapshot.exists() ? snapshot.data() as Preferences : defaults)
      setWarning('')
    }, () => setWarning('Não foi possível carregar as preferências da conta.'))
  }, [db, user.uid, user.isAnonymous])
  useEffect(() => {
    if (user.isAnonymous) return
    return onSnapshot(doc(db, 'accounts', user.uid, 'lifecycle', 'deletion'), snapshot => setDeleting(snapshot.exists()),
      () => setDeleting(false))
  }, [db, user.uid, user.isAnonymous])
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: light)')
    const update = () => { document.documentElement.dataset.theme = prefs.theme === 'system' ? (mq.matches ? 'light' : 'dark') : prefs.theme }
    update(); mq.addEventListener('change', update)
    return () => { mq.removeEventListener('change', update); delete document.documentElement.dataset.theme }
  }, [prefs.theme])
  function navigate(path: string) {
    if (path !== location.pathname) history.pushState(null, '', path)
    setRoute(path); setMenu(false)
  }
  const profile = route === '/perfil' && !user.isAnonymous
  const knownRoute = ['/', '/conversas', '/perfil'].includes(route)
  return <>
    <button className="secondary menu-toggle" aria-label={menu ? 'Fechar menu' : 'Abrir menu'} aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? <X/> : <Menu/>}</button>
    <nav className={menu ? "account-nav expanded" : "account-nav"} aria-label="Menu da conta">
      <button className="secondary" aria-current={route === '/' ? 'page' : undefined} onClick={() => navigate('/')}><House size={17}/> Início</button>
      <button className="secondary" aria-current={route === '/conversas' ? 'page' : undefined} onClick={() => navigate('/conversas')}><MessagesSquare size={17}/> Conversas</button>
      {!user.isAnonymous && <button className="secondary" aria-current={route === '/perfil' ? 'page' : undefined} onClick={() => navigate('/perfil')}><UserRound size={17}/> Meu perfil</button>}
    </nav>
    {deleting && <aside className="preference-warning" role="status">Exclusão em andamento. Para concluir, abra Meu perfil e confirme a exclusão novamente. <button onClick={() => navigate('/perfil')}>Meu perfil</button></aside>}
    {warning && route === '/perfil' && <p className="preference-warning" role="status">{warning}</p>}
    {profile && <Profile db={db} user={user} prefs={prefs}/>}
    <div hidden={profile || !knownRoute}>
      <Workspace home={route === '/'} app={app} user={user}/>
    </div>
    {!knownRoute && <main className="workspace"><h1>Página não encontrada</h1><button onClick={() => navigate('/conversas')}>Abrir conversas</button></main>}
    <ReleaseNotice enabled={prefs.notices}/>
  </>
}
