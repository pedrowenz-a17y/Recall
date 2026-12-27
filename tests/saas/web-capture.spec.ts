import { test, expect } from '@playwright/test'
import { build } from 'esbuild'
import { readFile } from 'node:fs/promises'

test('Meet exporta somente legendas autorizadas e usa a revisão final', async ({page}) => {
  const {outputFiles} = await build({entryPoints:['apps/meet-web/capture.ts'], bundle:true, format:'iife',write:false})
  await page.route('**/meet-fixture', route => route.fulfill({contentType:'text/html', body:'<body></body>'}))
  await page.goto('/meet-fixture')
  await page.setContent('<section role="region" aria-label="Legendas"><div data-caption-segment><span data-caption-text>Antes da captura</span></div></section>')
  await page.addScriptTag({content:outputFiles[0].text})
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await page.locator('section').evaluate(region => {
    region.insertAdjacentHTML('beforeend','<div data-caption-segment><span data-caption-speaker>Ana</span><span data-caption-text>Texto</span></div>')
  })
  await page.waitForTimeout(300)
  await page.locator('[data-caption-text]').last().evaluate(el => { el.textContent = 'Texto revisado.' })
  const downloadEvent = page.waitForEvent('download')
  await page.keyboard.press('Enter')
  const download = await downloadEvent
  expect(await readFile((await download.path())!, 'utf8')).toBe('Ana: Texto revisado.')
})
test('worker Whisper inicia e solicita os arquivos do modelo sob a política do Hosting', async ({page,context}) => {
  let requested = false
  await context.route('https://huggingface.co/**', r => { requested = true; return r.fulfill({status:503,body:'Teste sem modelo'}) })
  await page.goto('/')
  const result = await page.evaluate(() => new Promise<string>((resolve,reject) => {
    const w = new Worker('/whisper/audio-v2.js',{type:'module'})
    w.onerror = () => { w.terminate(); reject(new Error('Falha ao carregar worker')) }
    w.onmessage = e => { if (e.data.error) { w.terminate(); resolve(e.data.error) } }
    w.postMessage({type:'load'})
  }))
  expect(requested).toBeTruthy()
  expect(result).toContain('modelo')
})

for (const [recognizer,filename] of [['small','ggml-small-q5_1.bin'],['turbo','ggml-large-v3-turbo-q5_0.bin']]) test('Whisper '+recognizer+' rejeita um download incompleto sem armazená-lo nem baixar o Tiny', async ({page,context}) => {
  const urls: string[] = []
  await context.route('https://huggingface.co/**', route => {
    urls.push(route.request().url())
    return route.fulfill({status:200, headers:{'Access-Control-Allow-Origin':'*'},body:'incompleto'})
  })
  await page.goto('/')
  const error = await page.evaluate(recognizer => new Promise<string>((resolve,reject) => {
    const worker = new Worker('/whisper/audio-v2.js',{type:'module'})
    worker.onerror = () => {worker.terminate();reject(Error('Worker'))}
    worker.onmessage = e => {
      if (e.data.error) {worker.terminate();resolve(e.data.error)}
    }
    worker.postMessage({type:'load',recognizer,language:'pt'})
  }),recognizer)
  expect(error).toContain('modelo')
  expect(urls).toEqual(['https://huggingface.co/ggerganov/whisper.cpp/resolve/main/'+filename])
  expect(await page.evaluate(async name => (await (await caches.open('recall-whisper-'+name+'-v1')).keys()).length,recognizer)).toBe(0)
})

for(const recognizer of ['small','turbo']) test('Silero e Whisper '+recognizer+' ignoram ruído e preservam o tempo da fala em português',async({page})=>{
  const file=recognizer==='turbo'?process.env.RECALL_TEST_TURBO_MODEL:process.env.RECALL_TEST_WHISPER_MODEL
  test.skip(!file,'Requer o modelo Whisper local correspondente')
  test.setTimeout(300000)
  await page.goto('/app')
  await page.setContent('<input type="file" multiple>')
  await page.locator('input').setInputFiles([file!,'tests/fixtures/whisper-pt.pcm'])
  const result=await page.evaluate(async(recognizer)=>{
    const [model,pcm]=Array.from(document.querySelector('input')!.files!)
    const fixture=Float32Array.from(new Int16Array(await pcm.arrayBuffer()),s=>s/32768)
    const padded=new Float32Array(fixture.length+80000)
    padded.set(fixture,32000)
    const hum=Float32Array.from({length:128000},(_,i)=>.006*Math.sin(i*2*Math.PI*60/16000))
    const worker=new Worker('/whisper/audio-v2.js',{type:'module'})
    async function send(data:unknown){
      return new Promise<{text:string;parts?:{start:number;end:number}[]}>((resolve,reject)=>{
        worker.onmessage=e=>{
          if(e.data.status)return
          if(e.data.error)reject(Error(e.data.error))
          else resolve(e.data)
        }
        worker.onerror=e=>reject(Error(e.message))
        worker.postMessage(data)
      })
    }
    try{
      await send({type:'load',file:model,language:'pt',recognizer})
      const noise=await send({samples:hum})
      const response=await send({samples:padded})
      return {noiseEmpty:!noise.text,ok:/teste de [áa]udio/i.test(response.text),start:response.parts?.[0].start,end:response.parts?.at(-1)?.end}
    }finally{worker.terminate()}
  },recognizer)
  expect(result.noiseEmpty).toBe(true)
  expect(result.ok).toBe(true)
  expect(result.start).toBeGreaterThan(1500)
  expect(result.end).toBeLessThan(7000)
})

test('o WAV de uma hora volta em blocos de até 24 segundos sem precisar de WebCodecs',async({page})=>{
  test.setTimeout(75000)
  const {outputFiles}=await build({
    stdin:{resolveDir:process.cwd(),contents:`
      import {PlaybackCopy,frames} from './apps/auth/src/media'
      window.checkWave=async()=>{
        const copy=new PlaybackCopy()
        const second=new Float32Array(16000).fill(.25)
        for(let s=0;s<3600;s++)copy.append([second])
        const file=new File([copy.finish().blob],'backup.wav')
        let count=0,total=0
        for await(const {start,samples} of frames(file)){
          if(start!==total/16||samples.length>24*16000||samples[0]!==8191/32768)throw Error('Bloco inválido')
          total+=samples.length
          count++
        }
        return {total,count}
      }
    `},format:'esm',bundle:true,write:false,external:['mediabunny']
  })
  await page.route('**/wave-check',route=>route.fulfill({contentType:'text/html',body:'<script type="module" src="/check-wave.js"></script>'}))
  await page.route('**/check-wave.js',route=>route.fulfill({contentType:'text/javascript',body:outputFiles[0].text}))
  await page.goto('/wave-check')
  expect(await page.evaluate(async()=>{
    Reflect.deleteProperty(window,'AudioDecoder')
    return (window as unknown as {checkWave:()=>Promise<unknown>}).checkWave()
  })).toEqual({total:3600*16000,count:150})
})

test('Parakeet real reconhece português no navegador sem enviar o áudio',async({page,context})=>{
  test.skip(process.env.RECALL_TEST_PARAKEET!=='1','Baixa o modelo somente no teste manual.')
  test.setTimeout(300000)
  const {readdir}=await import('node:fs/promises')
  const asset=(await readdir('apps/auth/dist/assets')).find(name=>/^parakeet\.worker-.*\.js$/.test(name))
  expect(asset).toBeTruthy()
  const denied:string[]=[]
  const trace:string[]=[]
  page.on('requestfailed',r=>trace.push('request failed '+new URL(r.url()).hostname+' '+r.failure()?.errorText))
  page.on('response',r=>{if(r.status()>=400)trace.push('HTTP '+r.status()+' '+new URL(r.url()).hostname)})
  page.on('console',msg=>{if(msg.text().includes('Content Security Policy'))trace.push('CSP bloqueou recurso')})
  await context.route('**/*',route=>{
    const {hostname}=new URL(route.request().url())
    if(hostname==='127.0.0.1'||(/(^|\.)(huggingface\.co|hf\.co)$/.test(hostname)&&['GET','HEAD'].includes(route.request().method())))return route.continue()
    denied.push(hostname)
    return route.abort()
  })
  await page.goto('/tutorial.html')
  await page.setContent('<input type="file" multiple>')
  await page.locator('input').setInputFiles(['tests/fixtures/whisper-pt.pcm','apps/auth/src/exemplo.mp3'])
  const scores=await page.evaluate(async name=>{
    const [pcm,mp3]=Array.from(document.querySelector('input')!.files!)
    const samples=Float32Array.from(new Int16Array(await pcm.arrayBuffer()),x=>x/32768)
    const ctx=new AudioContext({sampleRate:16000})
    const demo=(await ctx.decodeAudioData(await mp3.arrayBuffer())).getChannelData(0)
    await ctx.close()
    const worker=new Worker('/assets/'+name,{type:'module'})
    function send(message:unknown) {
      return new Promise<string>((resolve,reject)=>{
        worker.onerror=()=>reject(Error('Falha ao iniciar'))
        worker.onmessage=({data})=>{
          if(data.status)return
          if(data.error)reject(Error(data.error))
          else resolve(data.text||'')
        }
        worker.postMessage(message)
      })
    }
    const words=(text:string)=>text.replace(/^\[Revisar áudio\] /,'').toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/\b3\b/g,'tres').match(/[a-z0-9]+/g)??[]
    // Word error rate includes substitutions, insertions and deletions.
    function score(reference:string, output:string) {
      const a=words(reference),b=words(output)
      let row=Array.from({length:b.length+1},(_,k)=>k)
      for(const [i,x] of a.entries()) {
        const next=[i+1]
        for(const [j,y] of b.entries())next.push(Math.min(row[j+1]+1,next[j]+1,row[j]+Number(x!==y)))
        row=next
      }
      return {errors:row[b.length],words:a.length}
    }
    try {
      await send({type:'load'})
      const trials=[]
      for(const silence of [0,0.25,0.5,1]){
        const padded=(source:Float32Array)=>{
          const n=silence*16000, output=new Float32Array(source.length+2*n)
          output.set(source,n)
          return output
        }
        trials.push([
          score('Hoje vamos fazer um teste de áudio. A reunião começa às três horas da tarde.',await send({samples:padded(samples)})),
          score('Vamos gravar o primeiro episódio na terça-feira. A Júlia ficou de revisar o roteiro até segunda. O Pedro vai testar os microfones antes da gravação.',await send({samples:padded(demo)}))
        ])
      }
      return trials
    } finally { worker.terminate() }
  },asset)
  expect(denied).toEqual([])
  const counts=scores.map(pair=>pair.map(({errors,words})=>errors+'/'+words).join(' e ')).join(' | ')
  expect(scores.slice(1),counts).toEqual([scores[0],scores[0],scores[0]])
  expect(scores[0].every(({errors,words})=>errors/words<=0.15),counts+' '+trace.slice(-6).join(', ')).toBe(true)
})
