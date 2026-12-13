import { useNavigation } from './navigation'
import { lazy, Suspense, useEffect, useState } from 'react'
import { doc, getFirestore, onSnapshot } from 'firebase/firestore'
import type { FirebaseApp } from 'firebase/app'
import type { User } from 'firebase/auth'
import Workspace from './web-workspace'
import { defaults, preferenceRef, type Preferences } from './preferences'
import { ReleaseNotice } from './pwa'

const Profile=lazy(()=>import('./profile').then(m=>({default:m.Profile})))

export default function AccountShell({ app, user, leave }: { app: FirebaseApp; user: User; leave: () => void }) {
  const db = getFirestore(app)
  const [prefs, setPrefs] = useState<Preferences>(defaults)
  const [warning, setWarning] = useState('')
  const [deleting, setDeleting] = useState(false)
  const {route,navigate}=useNavigation(prefs.theme)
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
  const profile = route === '/perfil' && !user.isAnonymous
  const knownRoute = ['/app', '/conversas', '/perfil'].includes(route)
  return <>
    {deleting && <aside className="preference-warning" role="status">Exclusão em andamento. Para concluir, abra Meu perfil e confirme a exclusão novamente. <button onClick={() => navigate('/perfil')}>Meu perfil</button></aside>}
    {warning && route === '/perfil' && <p className="preference-warning" role="status">{warning}</p>}
    <Workspace navigation={{user, route, navigate, leave}} hidden={profile || !knownRoute} app={app}/>
    {profile && <Suspense fallback={<p role="status">Carregando perfil…</p>}><Profile db={db} user={user} prefs={prefs}/></Suspense>}
    {!knownRoute && <main className="workspace"><h1>Página não encontrada</h1><button onClick={() => navigate('/conversas')}>Abrir conversas</button></main>}
    <ReleaseNotice enabled={prefs.notices}/>
  </>
}
