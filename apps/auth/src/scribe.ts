import type {User} from 'firebase/auth'

// The emulator build must never send test tokens or audio to the live function.
const endpoint=import.meta.env.MODE==='emulator'?'/test-scribe':
  'https://us-central1-recall-806ea.cloudfunctions.net/recallScribe'

export class ScribeSession {
  private controller=new AbortController()
  constructor(private user:User,private language:string){}
  close(){this.controller.abort()}

  private async request(path:string,pcm?:ArrayBuffer){
    const timeout=AbortSignal.timeout(pcm?50000:12000)
    const signal=AbortSignal.any([this.controller.signal,timeout])
    if(this.user.isAnonymous||!this.user.emailVerified)throw Error('Entre com uma conta verificada para usar o ElevenLabs.')
    const token=await this.user.getIdToken()
    signal.throwIfAborted()
    const response=await fetch(endpoint+'/'+path,{
      method:'POST', body:pcm, signal, credentials:'omit',cache:'no-store',redirect:'error',
      headers:{Authorization:'Bearer '+token,'Content-Type':'application/octet-stream',
        'X-Recall-Language':this.language,'X-Recall-Consent':'scribe-v1'}
    })
    if(response.status===403)throw Error('O ElevenLabs ainda não está liberado para esta conta.')
    if(response.status===401)throw Error('Entre novamente na conta para usar o ElevenLabs.')
    if(response.status===429)throw Error('Limite de uso atingido. Aguarde antes de tentar novamente.')
    if(!response.ok||!response.headers.get('content-type')?.includes('application/json'))throw Error('ElevenLabs indisponível. Confira a configuração do serviço.')
    return response.json()
  }

  async prepare(){
    if((await this.request('ready'))?.ready!==true)throw Error('O serviço de transcrição não está configurado.')
  }

  async convert(samples:Float32Array){
    const pcm=new ArrayBuffer(Math.max(1600,samples.length)*2)
    const view=new DataView(pcm)
    samples.forEach((v,i)=>view.setInt16(i*2,Math.max(-32768,Math.min(32767,Math.round(v*32768))),true))
    const data=await this.request('chunk',pcm)
    if(typeof data?.text!=='string'||data.text.length>4000||!Number.isFinite(data.start)||
        !Number.isFinite(data.end)||data.start<0||data.start>=data.end||data.end>pcm.byteLength/32)
      throw Error('O serviço retornou um trecho inválido.')
    const duration=samples.length/16
    return {text:data.text.replace(/\s+/g,' ').trim() as string,
      start:data.start<duration?data.start as number:0,end:Math.min(duration,data.end)}
  }
}

export function scribeNotice(cause:unknown){
  return cause instanceof Error&&cause.constructor===Error?cause.message:
    'Não foi possível conectar ao serviço do ElevenLabs. Confira a rede e a ativação da integração.'
}
