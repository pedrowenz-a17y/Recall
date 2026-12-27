import {test, expect} from '@playwright/test'
import {build} from 'esbuild'
import {readFile} from 'node:fs/promises'
test.beforeEach(async ({page})=>{
  await page.addInitScript(()=>localStorage.setItem('recall:tour:auto:v1','off'))
})


// Reproduce a write acknowledged before the query updates, without a real account.
test('salvamento, atraso da lista, filtros e recuperação isolada por conta', async ({page})=>{
  const result=await build({
    bundle:true,write:false,outdir:'dist',format:'esm',jsx:'automatic',loader:{'.mp3':'empty','.wav':'empty'},
    stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
      import { createRoot } from 'react-dom/client'
      import { Conversations } from './apps/auth/src/conversations'
      import './apps/auth/src/styles.css'
      const initial={title:'Primeira',text:'Exemplo',id:'old',version:1}

      const source={
        subscribe(cb){cb([initial,...JSON.parse(localStorage.getItem('rows')||'[]')]);return ()=>{}},
        async write(old,data){
          if(data.title==='Negada')throw {code:'permission-denied'}
          const row={id:'test',version:2,...data}
          localStorage.setItem('rows',JSON.stringify([row]))
          return row.id
        }
      }
      const navigation={user:{uid:'demo',isAnonymous:false},route:'/conversas',leave(){},navigate(){}}
      createRoot(document.getElementById('root')).render(<Conversations navigation={navigation} source={source} requireConsent/>)
    `}
  })
  const js=result.outputFiles.find(f=>f.path.endsWith('.js'))!.text
  const css=result.outputFiles.find(f=>f.path.endsWith('.css'))!.text
  await page.route('**/save-fixture',r=>r.fulfill({contentType:'text/html',body:'<style>'+css+'</style><div id="root"></div><script type="module" src="/save-bundle.js"></script>'}))
  await page.route('**/save-bundle.js',r=>r.fulfill({contentType:'text/javascript',body:js}))
  await page.goto('/save-fixture')
  const click=(name:string)=>page.getByRole('button',{name,exact:true}).click()
  await click('Favoritas')
  await page.getByLabel('Buscar conversas',{exact:true}).fill('inexistente')
  await click('Nova conversa')
  const title=page.getByLabel('Título',{exact:true})
  const text=page.getByLabel('Transcrição',{exact:true})
  await title.fill('Negada')
  await text.fill('A [Revisar áudio] B\nC [Revisar áudio] D')
  const position=()=>text.evaluate((el:HTMLTextAreaElement)=>el.selectionStart)
  await click('Ir ao próximo trecho')
  await expect.poll(position).toBe(2)
  await click('Ir ao próximo trecho')
  await expect.poll(position).toBe(22)
  await text.fill('Amostra sintética')
  await page.getByLabel(/Tenho autorização para salvar/).check()
  await click('Salvar conversa')
  await expect(page.getByText(/O Firebase recusou a gravação/)).toBeVisible()
  await expect(text).toHaveValue('Amostra sintética')
  await title.fill('Salva')
  await click('Salvar conversa')
  await expect(page.getByText('Conversa salva na conta.')).toBeVisible()
  const file=page.waitForEvent('download')
  await click('Baixar TXT')
  expect(await readFile(await (await file).path(),'utf8')).toBe('Amostra sintética')
  await click('Atualizar lista')
  await expect(page.locator('.conversation-list li').filter({hasText:'Salva'})).toHaveCount(1)
  await click('Abrir conversa')
  await expect(text).toHaveValue('Amostra sintética')
  await page.reload()
  await expect(page.locator('.conversation-list li').filter({hasText:'Salva'})).toHaveCount(1)
  await page.evaluate(()=>{
    const copy=localStorage.getItem('recall:user:demo:studio-v1:test')!
    localStorage.setItem('recall:user:other:studio-v1:private',copy)
    localStorage.removeItem('rows')
  })
  await page.reload()
  await page.getByText('Procurar originais neste navegador').click()
  await expect(page.getByRole('button',{name:'Abrir como cópia'})).toHaveCount(1)
  await click('Abrir como cópia')
  await expect(text).toHaveValue('Amostra sintética')
  await expect(page.getByLabel(/Tenho autorização para salvar/)).not.toBeChecked()
  expect(await page.evaluate(()=>localStorage.getItem('rows'))).toBeNull()
})
