import { useState } from 'react'
import { Share2 } from 'lucide-react'

function encode(data:Uint8Array) {
  let binary=''
  for(let i=0;i<data.length;i+=8192) binary+=String.fromCharCode(...data.subarray(i,i+8192))
  return btoa(binary).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
}
function decode(value:string) {
  if (!/^[\w-]+$/.test(value)) throw Error()
  return Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
}

export function Invite({content}:{content:string}) {
  const [invite,setInvite]=useState<{link:string;code:string;content:string}>()
  const [status,setStatus]=useState('')
  async function create() {
    try {
      const key=await crypto.subtle.generateKey({name:'AES-GCM',length:128},true,['encrypt'])
      const iv=crypto.getRandomValues(new Uint8Array(12))
      const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(content))
      const data=new Uint8Array(12+cipher.byteLength)
      data.set(iv); data.set(new Uint8Array(cipher),12)
      setInvite({link:location.origin+'/#convite='+encode(data),code:encode(new Uint8Array(await crypto.subtle.exportKey('raw',key))),content})
      setStatus('')
    } catch {setStatus('Não foi possível criar o convite neste navegador.')}
  }
  async function copy(label:string,value:string) {
    try {await navigator.clipboard.writeText(value);setStatus(label+' copiado')}
    catch {setStatus('Selecione e copie o campo.')}
  }
  return <div className="invite" data-tour="minutes-invite">
    {invite?.content===content ? <>
      <p>Envie por canais separados. Quem tiver ambos pode ler esta cópia sem prazo de validade. A cópia não pode ser revogada.</p>
      {([['Link',invite.link],['Código',invite.code]]).map(([label,value])=><div key={label} className="organize">
        <input aria-label={label} readOnly value={value} onFocus={e=>e.target.select()}/>
        <button type="button" className="secondary" onClick={()=>void copy(label,value)}>Copiar {label.toLowerCase()}</button>
      </div>)}
      {invite.link.length>2000 && <small>Link longo. Confira se a mensagem preservou o endereço inteiro.</small>}
    </> : <button type="button" className="secondary" onClick={()=>void create()}><Share2 size={16}/>Criar convite</button>}
    <small role="status">{status}</small>
  </div>
}

export function Reader({data}:{data:string}) {
  const [code,setCode]=useState('')
  const [text,setText]=useState('')
  const [error,setError]=useState(false)
  async function unlock() {
    try {
      if(data.length>1500000 || code.trim().length!==22) throw Error()
      const bytes=decode(data)
      const key=await crypto.subtle.importKey('raw',decode(code.trim()),'AES-GCM',false,['decrypt'])
      const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.slice(12))
      setText(new TextDecoder().decode(plain));setCode('');setError(false)
    } catch {setError(true)}
  }
  return <main className="invite-reader"><header>Recall · Somente leitura</header>
    {text ? <article>{text}</article> : <form onSubmit={e=>{e.preventDefault();void unlock()}}>
      <h1>Ata compartilhada</h1>
      <label>Código do convite<input type="password" autoComplete="off" maxLength={32} required value={code} onChange={e=>setCode(e.target.value)}/></label>
      <button>Abrir ata</button>
      {error && <p role="alert">Confira o link e o código do convite.</p>}
    </form>}
    <a href="/">Ir para o Recall</a>
  </main>
}
