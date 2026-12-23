import { preferenceRef, type Preferences } from './preferences'
import { useState, type FormEvent } from 'react'
import { updateProfile, type User } from 'firebase/auth'
import { setDoc, type Firestore } from 'firebase/firestore'
import { eraseAccount, exportAccount, migrateDeviceFile, restoreTranscripts } from './account-data'
import { authError } from './web-auth'
export function Profile({ db, user, prefs }: { db: Firestore; user: User; prefs: Preferences }) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [erase, setErase] = useState(false)
  async function action(task: () => Promise<string>) {
    if (busy) return
    setBusy(true); setError(''); setMessage('')
    try { setMessage(await task()) }
    catch (e) { setError(e instanceof Error && !('code' in e) ? e.message : authError(e)) }
    finally { setBusy(false) }
  }
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const name = String(fields.get('name')).trim()
    if (!name) { setError('Informe seu nome.'); return }
    void action(async () => {
      await setDoc(preferenceRef(db, user.uid), { theme: fields.get('theme'), notices: fields.has('notices') })
      await updateProfile(user, { displayName: name })
      return 'Perfil salvo.'
    })
  }
  return <main className="workspace profile" aria-busy={busy}>
    <h1>Meu perfil</h1><p>{user.email}</p>
    <form onSubmit={save} key={prefs.theme + String(prefs.notices)}><fieldset disabled={busy}>
      <label>Nome<input name="name" required maxLength={80} defaultValue={user.displayName ?? ''} autoComplete="name" /></label>
      <label>Tema<select name="theme" defaultValue={prefs.theme}><option value="system">Do sistema</option><option value="light">Claro</option><option value="dark">Escuro</option></select></label>
      <label className="check"><input type="checkbox" name="notices" defaultChecked={prefs.notices} /> Mostrar avisos de atualização</label>
      <button data-tour="profile-save">Salvar perfil</button>
    </fieldset></form>
    <h2>Meus dados</h2><p>O backup inclui perfil, preferências, conversas, originais, notas, mapas, chats, relatórios e dados antigos deste navegador. O áudio fica de fora. Proteja o arquivo, que não é criptografado.</p>
    <div className="workspace-actions"><button className="secondary" data-tour="profile-export" disabled={busy} onClick={() => void action(async () => { await exportAccount(db, user); return 'Exportação pronta para salvar.' })}>Exportar meus dados</button>
    <label className="secondary import-file" data-tour="profile-restore">Recuperar conversas do backup<input type="file" accept=".json" disabled={busy} onChange={event => {
      const file = event.target.files?.[0]; event.target.value = ''
      if (file) void action(async () => {
        const result=await restoreTranscripts(db,user.uid,file)
        return result.added+' conversa(s) recuperada(s). '+(result.local?'Dados locais combinados.':'As já existentes foram preservadas.')
      })
    }}/></label></div>
    <p>A recuperação mantém o perfil atual e as conversas existentes. Mescla os dados locais e deixa o foco importado em pausa.</p>
    <h2>Migrar do cofre local</h2>
    <p>No Recall para Windows, abra a conversa e escolha Exportar JSON. Selecione os arquivos que deseja copiar para esta conta. O original permanece no dispositivo.</p>
    <form onSubmit={event => {
      event.preventDefault()
      void action(async () => {
        let added = 0
        for (const file of files) if (await migrateDeviceFile(db, user.uid, file)) added++
        setFiles([])
        return added + ' conversa(s) copiada(s). Confira em Conversas. Repetir a importação dos mesmos arquivos preserva as cópias já criadas.'
      })
    }}><fieldset disabled={busy}>
      <label data-tour="profile-migrate">Transcrições exportadas<input type="file" multiple accept=".json,.txt,.md,.srt,.vtt" onChange={event => setFiles(Array.from(event.target.files ?? []))}/></label>
      <label className="check"><input required type="checkbox"/> Tenho autorização para copiar esses textos para minha conta na nuvem.</label>
      <button disabled={!files.length}>Copiar para minha conta</button>
    </fieldset></form>
    <h2>Excluir conta</h2><p>Remove a conta, as conversas na nuvem e os dados da conta neste navegador. Arquivos exportados e cópias em outros dispositivos precisam ser apagados separadamente.</p>
    {erase ? <form onSubmit={event => { event.preventDefault(); const data = new FormData(event.currentTarget); void action(async () => { await eraseAccount(db, user, String(data.get('password') ?? '')); return '' }) }}>
      {user.providerData[0]?.providerId === 'password' && <label>Senha atual<input name="password" type="password" required autoComplete="current-password"/></label>}
      <label className="check"><input type="checkbox" required/> Confirmo a exclusão permanente dos meus dados.</label>
      <div className="workspace-actions"><button disabled={busy}>Confirmar exclusão</button><button disabled={busy} className="secondary" type="button" onClick={() => setErase(false)}>Cancelar</button></div>
    </form> : <button className="secondary" disabled={busy} onClick={() => setErase(true)}>Excluir minha conta</button>}
    {message && <p role="status">{message}</p>}{error && <p role="alert">{error}</p>}
  </main>
}
