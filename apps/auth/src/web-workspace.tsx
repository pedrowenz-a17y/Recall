import type { FirebaseApp } from 'firebase/app'
import type { User } from 'firebase/auth'
import {
  addDoc, collection, doc, getFirestore, onSnapshot, limit, orderBy, query, runTransaction, serverTimestamp,
  type Timestamp,
} from 'firebase/firestore'
import { useMemo, useState } from 'react'
import { CloudAssistant } from './cloud-assistant'
import { Conversations, type ConversationSource, type Transcript } from './conversations'

export default function Workspace({ app, user }: { app: FirebaseApp; user: User }) {
  const [count, setCount] = useState(40)
  const [more, setMore] = useState(false)
  const [sync, setSync] = useState('Sincronizando…')
  const { isAnonymous, uid } = user
  const source = useMemo<ConversationSource<Timestamp | null> | undefined>(() => {
    if (isAnonymous) return undefined
    const db = getFirestore(app)
    const transcripts = collection(db, 'accounts', uid, 'transcripts')
    return {
      subscribe(onData, onError) {
        return onSnapshot(query(transcripts, orderBy('updatedAt', 'desc'), limit(count + 1)), { includeMetadataChanges: true }, snapshot => {
          setMore(snapshot.size > count)
          setSync(snapshot.metadata.hasPendingWrites ? 'Alterações pendentes' : snapshot.metadata.fromCache ? 'Aguardando conexão com o servidor' : 'Sincronização concluída')
          onData(snapshot.docs.slice(0, count).map(document => {
            const data = document.data() as Transcript & { updatedAt: Timestamp | null }
            return { id: document.id, title: data.title, text: data.text, version: data.updatedAt }
          }))
        }, () => { setSync('Falha na sincronização'); onError('Não foi possível carregar suas conversas. Confira a conexão e o acesso ao Firestore.') })
      },
      async write(previous, value) {
        if (!navigator.onLine) throw new Error('Conecte-se à internet para salvar. Seu texto continua aberto nesta janela.')
        if (!previous) {
          if (value) await addDoc(transcripts, { ...value, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
          return
        }
        const reference = doc(transcripts, previous.id)
        await runTransaction(db, async transaction => {
          const current = await transaction.get(reference)
          if (!previous.version || !current.data()?.updatedAt?.isEqual(previous.version)) {
            throw new Error('A conversa mudou em outro dispositivo. Feche a edição e abra a versão atual.')
          }
          if (value) transaction.update(reference, { ...value, updatedAt: serverTimestamp() })
          else transaction.delete(reference)
        })
      },
    }
  }, [app, isAnonymous, uid, count])

  return <><Conversations requireConsent={!!source} source={source} renderAssistant={source && (text => <CloudAssistant app={app} transcript={text} />)} />
    {source && <footer className="sync-footer"><span role="status">{sync}</span>{more && <button className="secondary" onClick={() => setCount(n => n + 40)}>Carregar mais conversas</button>}</footer>}
  </>
}
