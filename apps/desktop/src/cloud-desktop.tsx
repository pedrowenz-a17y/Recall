import { useMemo, useState } from 'react'
import { Conversations, type ConversationSource } from '../../auth/src/conversations'
import { call, errorText, listCloudConversations, writeCloudConversation } from './api'
import { parseTranscript } from './import'

export function AccountConversations({ onLocalCopy }: { onLocalCopy: (id: string) => void }) {
  const [revision, setRevision] = useState(0)
  const source = useMemo<ConversationSource<string>>(() => ({
    subscribe(onData, onError) {
      let active = true
      void listCloudConversations().then(items => {
        if (active) onData(items.map(({ updateTime, ...item }) => ({ ...item, version: updateTime })))
      }, reason => {
        if (active) onError(errorText(reason))
      })
      return () => { active = false }
    },
    async write(previous, value) {
      try {
        if (!previous) {
          if (value) await writeCloudConversation({ action: 'create', ...value })
        } else if (!previous.version) {
          throw new Error('Abra a conversa novamente para gravar a alteração.')
        } else {
          const record = { id: previous.id, updateTime: previous.version }
          await writeCloudConversation(value ? { action: 'update', ...record, ...value } : { action: 'delete', ...record })
        }
        setRevision(current => current + 1)
      } catch (reason) { throw new Error(errorText(reason)) }
    },
  }), [revision])

  return <div className="home-section cloud-desktop">
    <Conversations source={source} onLocalCopy={async ({ title, text }) => {
      const segments = parseTranscript(text)
      const id = await call<string>('create', { title, segments, origin: 'import', patient: '' })
      onLocalCopy(id)
    }} />
  </div>
}
