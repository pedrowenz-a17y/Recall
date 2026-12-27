import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
test.beforeEach(async ({page})=>{
  await page.addInitScript(()=>localStorage.setItem('recall:tour:auto:v1','off'))
})


test.skip(process.env.RECALL_TEST_FIRESTORE !== '1', 'Requer os emuladores oficiais de Auth e Firestore.')
const project = 'demo-recall-saas'
const auth = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:'
const store = 'http://127.0.0.1:8182/v1/projects/' + project + '/databases/(default)/documents'
const password = 'teste-emulador-12345'
async function account(request: APIRequestContext, verified = true) {
  const email = crypto.randomUUID() + '@example.invalid'
  const created = await (await request.post(auth + 'signUp?key=demo-key', {data:{email, password, returnSecureToken:true}})).json()
  if (verified) {
    const result = await request.post(auth + 'update', {headers:{Authorization:'Bearer owner'}, data:{localId:created.localId,emailVerified:true}})
    expect(result.ok()).toBeTruthy()
  }
  const login = await (await request.post(auth + 'signInWithPassword?key=demo-key', {data:{email,password,returnSecureToken:true}})).json()
  return {email, uid:login.localId as string, headers:{Authorization:'Bearer ' + login.idToken}}
}
async function login(page: Page, email: string) {
  await page.goto('/?signin=email')
  await page.getByLabel('E-mail',{exact:true}).fill(email)
  await page.getByLabel('Senha',{exact:true}).fill(password)
  await page.getByRole('button',{name:'Entrar',exact:true}).click()
  await expect(page.getByRole('heading',{name:'Nova transcrição'})).toBeVisible()
}
test('sincronização entre duas sessões, backup e exclusão da conta', async ({browser, page, request, baseURL}) => {
  const a = await account(request)
  await login(page, a.email)
  const second = await browser.newContext({baseURL})
  try {
    const other = await second.newPage()
    await other.addInitScript(()=>localStorage.setItem("recall:tour:auto:v1","off"))
    await login(other,a.email)
    await page.getByRole('button',{name:'Mais opções'}).click()
    await page.getByRole('button',{name:'Nova conversa'}).click()
    await page.getByLabel('Título',{exact:true}).fill('Conversa de teste')
    await page.getByLabel('Transcrição',{exact:true}).fill('Texto fictício para sincronização.')
    await page.getByLabel(/tenho autorização/i).check()
    await page.getByRole('button',{name:'Salvar conversa'}).click()
    await expect(page.getByText('Conversa salva na conta.')).toBeVisible()
    await expect(page.getByRole('button',{name:'Abrir conversa',exact:true})).toBeVisible()
    await page.reload()
    await expect(page.locator('.conversation-list li').filter({hasText:'Conversa de teste'})).toHaveCount(1)
    await expect(other.locator('.conversation-list').getByRole('button',{name:/Conversa de teste/})).toBeVisible()
    const list = await request.get(store+'/accounts/'+a.uid+'/transcripts',{headers:a.headers})
    expect(list.ok()).toBeTruthy()
    const path = (await list.json()).documents[0].name.split('/documents/')[1]
    // Backup from the retired planner must still round-trip.
    await page.evaluate(uid=>localStorage.setItem('recall:user:'+uid+':organizer-v1',JSON.stringify({
      folders:[],assignments:{},sessions:[],active:[],clock:{minutes:25,remaining:1500,end:0},
      meetings:[{id:'test',title:'Agenda de teste',date:'2026-12-13',time:'10:00',minutes:30}]
    })),a.uid)
    await page.goto('/perfil')
    await page.getByLabel('Nome',{exact:true}).fill('Nome de teste')
    await page.getByRole('combobox',{name:'Tema',exact:true}).selectOption('dark')
    await page.getByRole('button',{name:'Salvar perfil'}).click()
    await expect(page.getByText('Perfil salvo.')).toBeVisible()
    const download = page.waitForEvent('download')
    await page.getByRole('button',{name:'Exportar meus dados'}).click()
    const filename = await (await download).path()
    expect(filename).toBeTruthy()
    const key='recall:user:'+a.uid+':organizer-v1'
    await page.evaluate(k=>localStorage.removeItem(k),key)
    await page.getByLabel('Recuperar conversas do backup').setInputFiles(filename!)
    await expect(page.getByText(/0 conversa\(s\) recuperada/)).toBeVisible()
    expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!).meetings.length,key)).toBe(1)
    const deviceFile = {name: 'Sessão local.json', mimeType:'application/json', buffer:Buffer.from(JSON.stringify([{speaker:'Pessoa', text:'Exemplo', start_ms:100, end_ms:5000}]))}
    for (const count of [1, 0]) {
      await page.getByLabel('Transcrições exportadas').setInputFiles(deviceFile)
      await page.getByLabel(/Tenho autorização para copiar/).check()
      await page.getByRole('button',{name:'Copiar para minha conta'}).click()
      await expect(page.getByText(new RegExp('^' + count + ' conversa.*copiada'))).toBeVisible()
    }
    await page.getByRole('button',{name:'Excluir minha conta'}).click()
    await page.getByLabel('Senha atual').fill(password)
    await page.getByLabel('Confirmo a exclusão', {exact:false}).check()
    await page.getByRole('button',{name:'Confirmar exclusão'}).click()
    await expect(page.getByRole('heading',{name:'Entre no Recall'})).toBeVisible()
    await expect.poll(()=>page.evaluate(k=>localStorage.getItem(k),key)).toBeNull()
    expect((await request.get(store+'/'+path,{headers:{Authorization:'Bearer owner'}})).status()).toBe(404)
  } finally { await second.close() }
})

test('regras oficiais isolam contas e impedem alteração do plano',async({request})=>{
  const a=await account(request)
  const b=await account(request)
  const unverified=await account(request,false)
  const path='accounts/'+a.uid+'/transcripts/exemplo'
  const created=await request.patch(store+'/'+path,{headers:{Authorization:'Bearer owner'},data:{fields:{title:{stringValue:'Exemplo'}}}})
  expect(created.ok()).toBeTruthy()
  expect((await request.get(store+'/'+path,{headers:a.headers})).status()).toBe(200)
  expect((await request.get(store+'/'+path,{headers:b.headers})).status()).toBe(403)
  expect((await request.delete(store+'/'+path,{headers:b.headers})).status()).toBe(403)
  expect((await request.get(store+'/accounts/'+unverified.uid+'/transcripts',{headers:unverified.headers})).status()).toBe(403)
  expect((await request.patch(store+'/plans/pro',{headers:a.headers,data:{fields:{maxTranscriptChars:{integerValue:'100000'}}}})).status()).toBe(403)
})

test('a busca carrega lotes de 40 sem perder o termo ou duplicar resultados', async({request,page})=>{
  const a=await account(request)
  const prefix='accounts/'+a.uid+'/transcripts/'
  await Promise.all(Array.from({length:45},async(_,i)=>{
    const stamp={timestampValue:new Date(2026,0,1,0,i).toISOString()}
    const result=await request.patch(store+'/'+prefix+i,{headers:{Authorization:'Bearer owner'},data:{fields:{
      title:{stringValue:'Exemplo '+i},text:{stringValue:i===0?'Amostra antiga':'Texto de teste'},createdAt:stamp,updatedAt:stamp
    }}})
    expect(result.ok()).toBeTruthy()
  }))
  await login(page,a.email)
  await page.getByRole('button',{name:'Conversas',exact:true}).click()
  await expect(page.locator('.conversation-list li')).toHaveCount(40)
  await page.keyboard.press('Control+k')
  const box=page.getByRole('combobox',{name:'Busca global'})
  await box.fill('amostra antiga')
  await expect(page.getByRole('option')).toHaveCount(0)
  await page.getByRole('dialog').getByRole('button',{name:'Carregar mais conversas'}).click()
  await expect(box).toHaveValue('amostra antiga')
  await expect(page.getByRole('option')).toHaveCount(1)
  await expect(page.locator('.conversation-list li')).toHaveCount(45)
  await box.press('Enter')
  await expect(page.getByLabel('Título',{exact:true})).toHaveValue('Exemplo 0')
})

test('áudio opcional reabre só no navegador autorizado e não entra no documento da conta',async({page,request})=>{
  const model=process.env.RECALL_TEST_WHISPER_MODEL
  test.skip(!model,'Requer Whisper Small local.')
  test.setTimeout(100000)
  const a=await account(request)
  await login(page,a.email)
  const click=(name:string)=>page.getByRole('button',{name,exact:true}).click()
  await click('Importar áudio ou vídeo')
  await transcribeFixture(page,model!)
  const retain=page.getByLabel(/Guardar o arquivo/)
  await expect(retain).toBeVisible({timeout:70000})
  await expect(retain).not.toBeChecked()
  await retain.check()
  await page.getByLabel(/tenho autorização/i).check()
  await click('Salvar conversa')
  await page.locator('.conversation-list button').filter({hasText:'ensaio'}).click()
  await expect(page.locator('.precision audio')).toBeVisible()
  const doc=await (await request.get(store+'/accounts/'+a.uid+'/transcripts',{headers:a.headers})).json()
  expect(Object.keys(doc.documents[0].fields).sort()).toEqual(['createdAt','text','title','updatedAt'])
  page.once('dialog',d=>d.accept())
  await click('Remover áudio deste navegador')
  await expect(page.locator('.precision audio')).toHaveCount(0)
})

async function transcribeFixture(page:Page,model:string){
  const pcm=await (await import('node:fs/promises')).readFile('tests/fixtures/whisper-pt.pcm')
  const header=Buffer.alloc(44)
  header.write('RIFF');header.writeUInt32LE(pcm.length+36,4);header.write('WAVEfmt ',8)
  header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(1,22)
  header.writeUInt32LE(16000,24);header.writeUInt32LE(32000,28);header.writeUInt16LE(2,32)
  header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(pcm.length,40)
  await page.locator('.audio-picker input').setInputFiles({name:'ensaio.wav',mimeType:'audio/wav',buffer:Buffer.concat([header,pcm])})
  await page.getByLabel('Modelo de transcrição').selectOption('small')
  await page.getByLabel('Usar modelo do PC').setInputFiles(model!)
  await page.getByRole('button',{name:'Transcrever arquivo',exact:true}).click()
}

test('revisão temporária permite baixar e salvar somente a edição autorizada depois de uma falha',async({page,request,context})=>{
  const model=process.env.RECALL_TEST_WHISPER_MODEL
  test.skip(!model,'Requer Whisper Small local.')
  test.setTimeout(140000)
  const a=await account(request)
  await login(page,a.email)
  const click=(name:string)=>page.getByRole('button',{name,exact:true}).click()
  await click('Revisar e copiar')
  await click('Arquivo')
  await transcribeFixture(page,model!)
  const area=page.getByLabel('Texto para revisão')
  await expect(area).toHaveValue(/teste de [áa]udio/i,{timeout:90000})
  await expect(page.getByLabel('Título',{exact:true})).toHaveValue('ensaio')
  const edited='Texto fictício '+crypto.randomUUID()
  await area.fill(edited)
  await expect(page.getByRole('button',{name:'Salvar conversa'})).toBeDisabled()
  await page.keyboard.press('Escape')
  await click('Voltar para salvar')
  await expect(area).toHaveValue(edited)
  expect(await page.evaluate(value=>[localStorage,sessionStorage].some(s=>Object.keys(s).some(k=>s[k].includes(value))),edited)).toBe(false)
  await page.getByLabel(/Tenho autorização para salvar/).check()
  await context.setOffline(true)
  await click('Salvar conversa')
  await expect(page.getByText(/Sem conexão. Baixe o TXT/)).toBeVisible()
  await expect(area).toHaveValue(edited)
  const download=page.waitForEvent('download')
  await click('Baixar TXT')
  const file=await (await download).path()
  expect(await (await import('node:fs/promises')).readFile(file!,'utf8')).toBe(edited)
  await context.setOffline(false)
  await click('Salvar conversa')
  await expect(page.getByText('Conversa salva na conta.')).toBeVisible({timeout:20000})
  await page.reload()
  await page.locator('.conversation-list button').filter({hasText:'ensaio'}).click()
  await expect(page.getByLabel('Transcrição',{exact:true})).toHaveValue(edited)
  const doc=await (await request.get(store+'/accounts/'+a.uid+'/transcripts',{headers:a.headers})).json()
  expect(doc.documents).toHaveLength(1)
  expect(Object.keys(doc.documents[0].fields).sort()).toEqual(['createdAt','text','title','updatedAt'])
  expect(doc.documents[0].fields.text.stringValue).toBe(edited)
})
