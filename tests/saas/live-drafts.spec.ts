import {test,expect,type Page} from '@playwright/test'
import {build} from 'esbuild'

let script:string
test.beforeAll(async()=>{
  const result=await build({
    bundle:true,write:false,outdir:'dist',format:'esm',jsx:'automatic',loader:{'.mp3':'empty','.wav':'empty'},
    stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
      import {createRoot} from 'react-dom/client'
      import {Conversations} from './apps/auth/src/conversations'
      const uid=location.search.slice(1)
      const navigation={user:{uid,isAnonymous:uid==='guest'},route:'/app',leave(){},navigate(){}}
      const source={
        subscribe(callback){callback([]);return ()=>{}},
        async write(previous,data){
          if(data.title==='Negada')throw {code:'permission-denied'}
          localStorage.setItem('writes',String(Number(localStorage.getItem('writes'))+1))
          return 'test-id'
        }
      }
      createRoot(document.getElementById('root')).render(
        <Conversations navigation={navigation} source={uid==='guest'?undefined:source} requireConsent/>
      )
    `}
  })
  script=result.outputFiles.find(f=>f.path.endsWith('.js'))!.text
})

test.beforeEach(async({context})=>{
  await context.route('**/drafts-fixture?*',r=>r.fulfill({contentType:'text/html',body:'<div id="root"></div><script type="module" src="/drafts-fixture.js"></script>'}))
  await context.route('**/drafts-fixture.js',r=>r.fulfill({contentType:'text/javascript',body:script}))
  await context.addInitScript(()=>{
    localStorage.setItem('recall:tour:auto:v1','off')
    const set=Storage.prototype.setItem
    Storage.prototype.setItem=function(key,value){
      if(key.includes(':draft:') && localStorage.getItem('full'))throw new DOMException('QuotaExceededError')
      set.call(this,key,value)
    }
    const ctx=new AudioContext({sampleRate:16000})
    const audio=()=>ctx.createMediaStreamDestination().stream
    Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>audio()})
    Object.defineProperty(navigator.mediaDevices,'getDisplayMedia',{value:async()=>{
      const stream=audio()
      stream.addTrack(document.createElement('canvas').captureStream().getVideoTracks()[0])
      return stream
    }})
    Object.getPrototypeOf(ctx.audioWorklet).addModule=async()=>{}
    Object.defineProperty(window,'AudioWorkletNode',{value:class extends GainNode{
      port={
        onmessage:(_e:{data:unknown})=>{},
        close(){},
        postMessage:(data:string)=>{if(data==='stop')queueMicrotask(()=>this.port.onmessage({data:'stopped'}))}
      }
      constructor(context:AudioContext){
        super(context)
        const tone=new Float32Array(192000).fill(.125)
        Object.assign(window,{block:()=>this.port.onmessage({data:[tone,new Float32Array(tone.length)]})})
      }
    }})
    let count=0
    Object.defineProperty(window,'Worker',{value:class{
      onmessage=(_event:{data:unknown})=>{}
      terminate(){}
      postMessage(job:{type?:string}){
        const data=job.type==='load'?{ready:true}:{text:'Sintético '+(++count)}
        queueMicrotask(()=>this.onmessage({data}))
      }
    }})
  })
})

const click=(page:Page,name:string)=>page.getByRole('button',{name,exact:true}).click()
const block=(page:Page)=>page.evaluate(()=>(window as unknown as {block:()=>void}).block())
const count=(page:Page)=>page.evaluate(()=>[localStorage,sessionStorage].flatMap(s=>Object.keys(s).filter(k=>k.includes(':draft:'))).length)
async function start(page:Page,mode='mic'){
  await click(page,mode==='system'?'Capturar reunião':mode==='private'?'Revisar e copiar':'Iniciar gravação')
  await page.getByLabel('Modelo de transcrição').selectOption('small')
  await page.getByLabel(/tenho autorização/i).check()
  await click(page,'Preparar transcrição')
  await click(page,'Iniciar captura')
  await expect(page.getByText('Capturando',{exact:true})).toBeVisible()
  await block(page)
  await expect(page.getByText('Sintético 1')).toBeVisible()
}

test('fechar a aba durante a captura preserva só texto, isolado por conta até confirmação de gravação',async({page,context})=>{
  await page.goto('/drafts-fixture?demo')
  await start(page)
  await expect(page.getByText(/Texto salvo neste navegador/)).toBeVisible()
  await block(page)
  await expect(page.getByText('Sintético 2')).toBeVisible()
  expect(await count(page)).toBe(1)
  expect(await page.evaluate(()=>localStorage.getItem('writes'))).toBeNull()
  const other=await context.newPage()
  await other.goto('/drafts-fixture?another')
  await expect(other.getByRole('heading',{name:'Nova transcrição'})).toBeVisible()
  await expect(other.locator('.restore')).toHaveCount(0)
  await other.goto('/drafts-fixture?demo')
  const warning=other.waitForEvent('dialog')
  const attempt=click(other,'Recuperar cópia')
  const message=await warning
  expect(message.message()).toMatch(/outra aba/)
  await message.accept()
  await attempt
  await page.close()
  await click(other,'Recuperar cópia')
  const text=other.getByLabel('Transcrição',{exact:true})
  await expect(text).toHaveValue('[00:00] Microfone: Sintético 1\n\n[00:12] Microfone: Sintético 2')
  await expect(other.getByLabel(/Tenho autorização para salvar/)).not.toBeChecked()
  await other.getByLabel('Título',{exact:true}).fill('Negada')
  await other.getByLabel(/Tenho autorização para salvar/).check()
  await click(other,'Salvar conversa')
  await expect(other.getByText(/O Firebase recusou/)).toBeVisible()
  expect(await count(other)).toBe(1)
  await other.getByLabel('Título',{exact:true}).fill('Amostra')
  await click(other,'Salvar conversa')
  await expect(other.getByText('Conversa salva na conta.')).toBeVisible()
  expect(await count(other)).toBe(0)
  expect(await other.evaluate(()=>localStorage.getItem('writes'))).toBe('1')
})

test('som do PC, pouco espaço, nova tentativa, revisão e descarte sem cópia residual',async({page,context})=>{
  await page.goto('/drafts-fixture?demo')
  await page.evaluate(()=>localStorage.setItem('full','1'))
  await start(page,'system')
  await expect(page.getByText(/Falha ao salvar o rascunho/)).toBeVisible()
  expect(await count(page)).toBe(0)
  await page.evaluate(()=>localStorage.removeItem('full'))
  await click(page,'Tentar salvar de novo')
  await expect(page.getByText(/Texto salvo neste navegador/)).toBeVisible()
  await click(page,'Parar captura')
  await click(page,'Revisar transcrição')
  const text=page.getByLabel('Transcrição',{exact:true})
  await expect(text).toHaveValue(/Computador: Sintético 1/)
  await text.fill('Revisão de teste')
  expect(await count(page)).toBe(1)
  await page.close()
  const other=await context.newPage()
  await other.goto('/drafts-fixture?demo')
  await click(other,'Recuperar cópia')
  await expect(other.getByLabel('Transcrição',{exact:true})).toHaveValue('Revisão de teste')
  other.once('dialog',d=>d.accept())
  await click(other,'Fechar edição')
  await expect.poll(()=>count(other)).toBe(0)
  await start(other)
  expect(await count(other)).toBe(1)
  other.once('dialog',d=>d.dismiss())
  await other.locator('.recorder-close').click()
  expect(await count(other)).toBe(1)
  other.once('dialog',d=>d.accept())
  await other.locator('.recorder-close').click()
  await expect.poll(()=>count(other)).toBe(0)
})

for(const mode of ['private','guest'])test('captura temporária sem rascunho em '+mode,async({page})=>{
  await page.goto('/drafts-fixture?'+(mode==='guest'?'guest':'demo'))
  await start(page,mode)
  await click(page,'Parar captura')
  await click(page,'Revisar transcrição')
  await expect(page.locator('textarea').first()).toBeVisible()
  expect(await count(page)).toBe(0)
  expect(await page.evaluate(()=>[sessionStorage,localStorage].some(s=>Object.keys(s).some(k=>s[k].includes('Sintético'))))).toBe(false)
})
