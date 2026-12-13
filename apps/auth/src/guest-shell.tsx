import type { User } from 'firebase/auth'
import { Conversations } from './conversations'
import { useNavigation } from './navigation'
import { ReleaseNotice } from './pwa'

export default function GuestShell({user,leave}:{user:User;leave:()=>void}) {
  const {route,navigate}=useNavigation('system')
  const known=['/app','/conversas','/perfil'].includes(route)
  return <>
    <Conversations navigation={{user,route,navigate,leave}} hidden={!known}/>
    {!known && <main className="workspace"><h1>Página não encontrada</h1><button onClick={()=>navigate('/conversas')}>Abrir conversas</button></main>}
    <ReleaseNotice/>
  </>
}
