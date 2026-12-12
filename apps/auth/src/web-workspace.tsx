import type { FirebaseApp } from 'firebase/app'
import type { Navigation } from './sidebar'
import {
  addDoc, collection, doc, getFirestore, onSnapshot, limit, orderBy, query, runTransaction, serverTimestamp,
  startAfter, type QueryDocumentSnapshot, type Timestamp,
} from 'firebase/firestore'
import { lazy, Suspense, useMemo, useRef, useState } from 'react'
import { cloudAIConfigured } from './cloud-ai'
import { livePages } from './live-pages'
import { Conversations, type ConversationSource, type Transcript } from './conversations'

const CloudAssistant=lazy(()=>import('./cloud-assistant').then(m=>({default:m.CloudAssistant})))

export default function Workspace({ app, navigation, hidden }: { navigation: Navigation & { user: import('firebase/auth').User }; hidden: boolean; app: FirebaseApp }) {
  const user = navigation.user
  const advance=useRef<()=>void>(()=>{})
  const [paging,setPaging]=useState(false)
  const [more, setMore] = useState(false)
  const [sync, setSync] = useState('Sincronizando…')
  const { isAnonymous, uid } = user
  const source = useMemo<ConversationSource<Timestamp | null> | undefined>(() => {
    if (isAnonymous) return undefined
    const db = getFirestore(app)
    const transcripts = collection(db, 'accounts', uid, 'transcripts')
    return {
      subscribe(onData, onError) {
        const pages=livePages<QueryDocumentSnapshot>(40,(after,size,receive,fail)=>{
          const pageQuery=query(transcripts,orderBy('updatedAt','desc'),...(after?[startAfter(after)]:[]),limit(size))
          return onSnapshot(pageQuery,{includeMetadataChanges:true},snapshot=>{
            const {hasPendingWrites,fromCache}=snapshot.metadata
            setSync(hasPendingWrites?'Alterações pendentes':fromCache?'Aguardando conexão com o servidor':'Sincronização concluída')
            receive(snapshot.docs,!fromCache && !hasPendingWrites)
          },error=>{
            fail()
            setPaging(false)
            setSync('')
            onError(error.code==='permission-denied'?'O Firestore recusou o acesso às conversas desta conta.':'Não foi possível carregar suas conversas do Firestore. Tente novamente.')
          })
        },(a,b)=>a.id===b.id && a.get('updatedAt')?.isEqual(b.get('updatedAt')),(docs,more,busy)=>{
          setMore(more)
          setPaging(busy)
          onData(docs.map(document=>{
            const data=document.data() as Transcript & {updatedAt:Timestamp|null}
            return {id:document.id,title:data.title,text:data.text,version:data.updatedAt,updated:data.updatedAt?.toMillis?.()}
          }))
        })
        advance.current=pages.more
        return pages.stop
      },
      async write(previous, value) {
        if (!navigator.onLine) throw new Error('Conecte-se à internet para salvar. Seu texto continua aberto nesta janela.')
        if (!previous) {
          if (value) return (await addDoc(transcripts, { ...value, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })).id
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

  const loadMore=more?()=>advance.current():undefined
  return <><Conversations paging={paging} loadMore={loadMore} navigation={navigation} hidden={hidden} requireConsent={!!source} source={source} renderAssistant={source && cloudAIConfigured ? text => <Suspense fallback={<p>Carregando assistente…</p>}><CloudAssistant app={app} transcript={text} /></Suspense> : undefined} />
    {!hidden && source && (sync || more) && <footer className="sync-footer"><span role="status">{sync}</span>{more && <button className="secondary" disabled={paging} onClick={loadMore}>{paging?'Carregando…':'Carregar mais conversas'}</button>}</footer>}
  </>
}
