import { useState } from 'react'
import { existing } from './notebook'
import { downloadFile } from './plan'

// Before this recovery view existed, the notebook already kept the original
// locally. Read on demand only, never sync an orphan or re-create a deleted row.
export function LocalOriginals({scope, known, recover}:{
  scope:string
  known:readonly {id:string}[]
  recover:(title:string, text:string)=>void
}) {
  const [ids,setIds]=useState<string[]>()
  const [error,setError]=useState('')
  if (!scope.startsWith('user:') || !scope.slice(5)) return null
  function scan() {
    setError('')
    const prefix='recall:'+scope+':studio-v1:'
    try {
      const keys=Object.keys(localStorage).filter(key=>key.startsWith(prefix))
      setIds(keys.map(key=>key.slice(prefix.length)).filter(id=>/^[\w-]{1,128}$/.test(id)))
    } catch { setError('O navegador bloqueou o acesso aos originais.') }
  }
  const loaded=new Set(known.map(item=>item.id))
  const missing=ids?.filter(id=>!loaded.has(id))
  return <details className="device-originals" onToggle={e=>{
    if(e.currentTarget.open) scan()
    else {setIds(undefined);setError('')}
  }}>
    <summary>Procurar originais neste navegador</summary>
    <p>Somente desta conta. Um original pode não incluir suas últimas edições ou pertencer a uma conversa antiga, ainda não carregada ou excluída em outro dispositivo. Abra como cópia apenas se quiser revisar.</p>
    {error && <p role="alert">{error}</p>}
    {missing?.length===0 && <p>Nenhum outro original encontrado neste navegador.</p>}
    {missing?.map((id,index)=>{
      const title='Original local '+(index+1)
      const original=existing(scope,id)?.original
      return <div className="workspace-actions" key={id}>
        <strong>{title}</strong>
        {original?.trim() ? <>
          <button type="button" className="secondary" onClick={()=>downloadFile(title,original,'txt')}>Baixar TXT</button>
          {original.length<=100000 && <button type="button" className="secondary" onClick={()=>recover(title,original)}>Abrir como cópia</button>}
        </> : <span>Original indisponível</span>}
      </div>
    })}
  </details>
}
