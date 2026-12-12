import { clearDraft } from './personal'
import { useState } from 'react'
import { Conversations } from './conversations'

export default function Demo({leave}:{leave:()=>void}) {
  const [route,navigate] = useState('/')
  return <Conversations navigation={{ user:{isAnonymous:true}, route, demo:true,
    navigate:path => { navigate(path); window.scrollTo(0,0) },
    leave:() => {
      if (!document.querySelector('[data-unsaved]') || window.confirm('Encerrar a demonstração e descartar as alterações?')) { clearDraft('demo'); leave() }
    },
  }}/>
}
