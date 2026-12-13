import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {ElevenLabsClient} from '@elevenlabs/elevenlabs-js'
import {createService} from './service.js'

const verified={uid:'test',email_verified:true}
const demo={text:'Exemplo.',language_code:'por',language_probability:0.99,
  words:[{type:'word',text:'Exemplo.',start:0.12,end:0.76,logprob:-0.01}]}
function harness(custom={}){
  let calls=0
  const handle=createService({verify:async()=>verified,allowed:uid=>uid==='test',
    convert:async()=>{calls++;return demo},...custom})
  async function send({method='POST',path='/chunk',body=Buffer.alloc(32000),headers={}}={}){
    const fields={Authorization:'Bearer fake','X-Recall-Consent':'scribe-v1',
      'X-Recall-Language':'pt','Content-Type':'application/octet-stream',...headers}
    const req={method,path,rawBody:body,get:key=>fields[key]}
    const res=Object.assign(new EventEmitter(),{code:200,
      status(code){this.code=code;return this},set(k,v){this[k]=v},
      json(data){this.data=data}})
    await handle(req,res)
    assert.match(res['Cache-Control'],/no-store/)
    return res
  }
  return {send,count:()=>calls}
}
test('o teste de acesso não envia mídia e só aceita conta verificada e liberada',async()=>{
  const {send,count}=harness()
  assert.deepEqual((await send({path:'/ready',body:null})).data,{ready:true})
  assert.equal((await send({headers:{Authorization:''}})).code,401)
  assert.equal((await send({headers:{'X-Recall-Consent':''}})).code,403)
  for(const identity of [{uid:'other',email_verified:true},{uid:'test',email_verified:false}]){
    const blocked=harness({verify:async()=>identity})
    assert.equal((await blocked.send()).code,403)
    assert.equal(blocked.count(),0)
  }
  assert.equal((await harness({verify:async()=>{throw Error()}}).send()).code,401)
  assert.equal(count(),0)
})
test('limites do formato, idioma, tipo de mídia e duração antes de consumir créditos',async()=>{
  const {send,count}=harness()
  assert.equal((await send({method:'GET'})).code,405)
  assert.equal((await send({path:'/other'})).code,404)
  assert.equal((await send({headers:{'X-Recall-Language':'bad'}})).code,400)
  assert.equal((await send({headers:{'Content-Type':'text/html'}})).code,415)
  for(const n of [0,3198,4001,384002])assert.equal((await send({body:Buffer.alloc(n)})).code,400)
  assert.equal(count(),0)
})
test('o SDK oficial prepara PCM Scribe v2 com tempos. Só o texto e os limites voltam ao app',async()=>{
  let form
  const client=new ElevenLabsClient({apiKey:'ficticia',fetch:async(url,init)=>{
    form=await new Request(url,init).formData()
    return Response.json(demo)
  }})
  const handler=harness({convert:(body,options)=>client.speechToText.convert(body,options)})
  const res=await handler.send()
  assert.deepEqual(res.data,{text:'Exemplo.',start:120,end:760})
  assert.equal(form.get('model_id'),'scribe_v2')
  assert.equal(form.get('file_format'),'pcm_s16le_16')
  assert.equal(form.get('timestamps_granularity'),'word')
  assert.equal(form.get('language_code'),'pt')
  assert.equal(form.get('file').size,32000)
})
test('erros não retornam detalhes do provedor nem geram novas tentativas',async()=>{
  let n=0
  const {send}=harness({convert:async(body,options)=>{
    n++
    assert.equal(options.maxRetries,0)
    throw Object.assign(Error('indisponível'),{statusCode:429})
  }})
  const res=await send()
  assert.equal(res.code,429)
  assert.deepEqual(res.data,{error:true})
  assert.equal(n,1)
  assert.equal((await harness({convert:async()=>({text:7})}).send()).code,502)
})
test('limite por usuário e restauração após um minuto',async()=>{
  let clock=0
  const {send,count}=harness({now:()=>clock})
  for(let i=0;i<24;i++)assert.equal((await send()).code,200)
  assert.equal((await send()).code,429)
  assert.equal(count(),24)
  clock+=60000
  assert.equal((await send()).code,200)
})
