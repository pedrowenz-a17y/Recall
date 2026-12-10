import type { FirebaseApp } from 'firebase/app'
import type { User } from 'firebase/auth'
import {
  addDoc, collection, doc, getFirestore, onSnapshot, orderBy, query, runTransaction, serverTimestamp,
  type Timestamp,
} from 'firebase/firestore'
import { useMemo } from 'react'
import { CloudAssistant } from './cloud-assistant'
import { Conversations, type ConversationSource, type Transcript } from './conversations'

export default function Workspace({ app, user }: { app: FirebaseApp; user: User }) {
  const { isAnonymous, uid } = user
  const source = useMemo<ConversationSource<Timestamp | null> | undefined>(() => {
    if (isAnonymous) return undefined
    const db = getFirestore(app)
    const transcripts = collection(db, 'accounts', uid, 'transcripts')
    return {
      subscribe(onData, onError) {
        return onSnapshot(query(transcripts, orderBy('updatedAt', 'desc')), snapshot => {
          onData(snapshot.docs.map(document => {
            const data = document.data() as Transcript & { updatedAt: Timestamp | null }
            return { id: document.id, title: data.title, text: data.text, version: data.updatedAt }
          }))
        }, () => onError('Não foi possível carregar suas conversas. Verifique a conexão com o Recall e tente novamente.'))
      },
      async write(previous, value) {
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
  }, [app, isAnonymous, uid])

  return <Conversations source={source} renderAssistant={source && (text => <CloudAssistant app={app} transcript={text} />)} />
}
