import { defaults, preferenceRef } from './preferences'
import { eraseDevice, exportDevice, restoreDevice, validateDevice } from './local-backup'
import { readTranscript } from '../../desktop/src/import'
import type { User } from 'firebase/auth'
import { deleteUser, EmailAuthProvider, GoogleAuthProvider, OAuthProvider, reauthenticateWithCredential, reauthenticateWithPopup } from 'firebase/auth'
import { collection, deleteDoc, doc, documentId, getDocFromServer, getDocsFromServer, limit, orderBy, query, runTransaction, serverTimestamp, setDoc, startAfter, writeBatch, type Firestore, type QueryDocumentSnapshot } from 'firebase/firestore'

export const transcriptRef = (db: Firestore, uid: string) => collection(db, 'accounts', uid, 'transcripts')

async function *pages(db: Firestore, uid: string) {
  let cursor: QueryDocumentSnapshot | undefined
  do {
    const snapshot = await getDocsFromServer(query(transcriptRef(db, uid), orderBy(documentId()), ...(cursor ? [startAfter(cursor)] : []), limit(100)))
    yield snapshot.docs
    cursor = snapshot.size === 100 ? snapshot.docs.at(-1) : undefined
  } while (cursor)
}
export async function exportAccount(db: Firestore, user: User) {
  const transcripts = []
  for await (const page of pages(db, user.uid)) {
    for (const item of page) {
      const data = item.data()
      transcripts.push({ id: item.id, title: data.title, text: data.text, createdAt: data.createdAt.toDate().toISOString(), updatedAt: data.updatedAt.toDate().toISOString() })
    }
  }
  const prefs = (await getDocFromServer(preferenceRef(db, user.uid))).data() ?? defaults
  const backup = { format: 'recall-account-v2', device:exportDevice(user.uid), uid: user.uid, email: user.email, name: user.displayName, preferences: { theme: prefs.theme, notices: prefs.notices }, transcripts }
  const url = URL.createObjectURL(new Blob([JSON.stringify(backup)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'recall-conta.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
export async function restoreTranscripts(db: Firestore, uid: string, file: File) {
  if (file.size > 64 * 1024 * 1024) throw new Error('O limite por arquivo de recuperação é 64 MiB.')
  const data = await file.text().then(text=>{
    try {return JSON.parse(text)} catch {throw new Error('Selecione um backup JSON válido.')}
  })
  if (!['recall-account-v1','recall-account-v2'].includes(data?.format) || data.uid !== uid || !Array.isArray(data.transcripts)) throw new Error('Selecione uma exportação desta conta Recall.')
  const device=data.format==='recall-account-v2'?validateDevice(data.device):undefined
  for (const row of data.transcripts) {
    if (!row || typeof row.id !== 'string' || !/^[\w-]{1,128}$/.test(row.id) || typeof row.title !== 'string' || !row.title.trim() || row.title.length > 140 || typeof row.text !== 'string' || !row.text.trim() || row.text.length > 100000) throw new Error('A exportação contém uma conversa inválida.')
  }
  let added = 0
  for (const row of data.transcripts) {
    const ref = doc(transcriptRef(db, uid), row.id)
    const created = await runTransaction(db, async tx => {
      const existing = await tx.get(ref)
      if (existing.exists()) return false
      tx.set(ref, { title: row.title, text: row.text, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
      return true
    })
    if (created) added++
  }
  if (device) restoreDevice(uid,device)
  return {added,local:!!device}
}
export async function eraseAccount(db: Firestore, user: User, password: string) {
  const provider = user.providerData[0]?.providerId
  if (provider === 'password' && user.email) {
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password))
  } else if (provider === 'google.com' || provider === 'apple.com') {
    await reauthenticateWithPopup(user, provider === 'google.com' ? new GoogleAuthProvider() : new OAuthProvider(provider))
  } else { throw new Error('Entre novamente com o provedor da conta para confirmar a exclusão.') }
  await user.getIdToken(true)
  // Rules consult this marker on every write, including concurrent desktop writes.
  const marker = doc(db, 'accounts', user.uid, 'lifecycle', 'deletion')
  await setDoc(marker, { deleting: true })
  for await (const page of pages(db, user.uid)) {
    if (page.length) {
      const batch = writeBatch(db)
      for (const item of page) batch.delete(item.ref)
      await batch.commit()
    }
  }
  await deleteDoc(preferenceRef(db, user.uid))
  await deleteUser(user)
  try { eraseDevice(user.uid); await (await import('./media')).deviceMedia('user:'+user.uid,'',null) }
  catch { window.alert('Conta excluída. Limpe os dados do site neste navegador para remover as cópias locais restantes.') }
}

export async function migrateDeviceFile(db: Firestore, uid: string, file: File) {
  const segments = await readTranscript(file)
  const title = file.name.replace(/\.[^.]+$/, '').trim()
  function time(ms: number) {
    const hours = Math.floor(ms / 3600000)
    return String(hours).padStart(2, '0') + new Date(ms).toISOString().slice(13, 23)
  }
  const text = segments.map(s => {
    const range = s.start_ms == null ? '' : '[' + time(s.start_ms) + (s.end_ms == null ? '' : '–' + time(s.end_ms)) + '] '
    return range + (s.speaker ? s.speaker + ': ' : '') + s.text
  }).join('\n\n')
  if (!title || title.length > 140 || !text.trim() || text.length > 100000) throw new Error('A migração aceita um título de até 140 caracteres e até 100 mil caracteres de transcrição por conversa.')
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([title, text])))
  const id = 'import-' + Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,'0')).join('')
  return runTransaction(db, async tx => {
    const ref = doc(transcriptRef(db, uid), id)
    if ((await tx.get(ref)).exists()) return false
    tx.set(ref, { title, text, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
    return true
  })
}
