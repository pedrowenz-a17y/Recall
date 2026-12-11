import { useEffect, useState } from 'react'
import { doc, getFirestore, onSnapshot } from 'firebase/firestore'
import type { FirebaseApp } from 'firebase/app'
import type { User } from 'firebase/auth'
import Workspace from './web-workspace'
import { Profile } from './profile'
import { defaults, preferenceRef, type Preferences } from './account-data'
import { ReleaseNotice } from './pwa'

export default function AccountShell({ app, user, leave }: { app: FirebaseApp; user: User; leave: () => void }) {
  const db = getFirestore(app)
  const [prefs, setPrefs] = useState<Preferences>(defaults)
  const [warning, setWarning] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [route, setRoute] = useState(location.pathname)
  useEffect(() => {
    function pop() {
      if (document.querySelector('.recorder[open]')) {
        history.replaceState(null, '', route)
        return
      }
      setRoute(location.pathname)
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
    setRoute(path)
    window.scrollTo(0, 0)
  }
  const profile = route === '/perfil' && !user.isAnonymous
  const knownRoute = ['/', '/conversas', '/perfil'].includes(route)
  return <>
    {deleting && <aside className="preference-warning" role="status">Exclusão em andamento. Para concluir, abra Meu perfil e confirme a exclusão novamente. <button onClick={() => navigate('/perfil')}>Meu perfil</button></aside>}
    {warning && route === '/perfil' && <p className="preference-warning" role="status">{warning}</p>}
    <Workspace navigation={{user, route, navigate, leave}} hidden={profile || !knownRoute} app={app}/>
    {profile && <Profile db={db} user={user} prefs={prefs}/>}
    {!knownRoute && <main className="workspace"><h1>Página não encontrada</h1><button onClick={() => navigate('/conversas')}>Abrir conversas</button></main>}
    <ReleaseNotice enabled={prefs.notices}/>
  </>
}
