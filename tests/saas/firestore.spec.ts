import { expect, test, type APIRequestContext, type Page } from '@playwright/test'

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
  await expect(page.getByRole('heading',{name:'Suas conversas'})).toBeVisible()
}
test('regras, sincronização entre duas sessões e exclusão da conta', async ({browser, page, request}) => {
  const a = await account(request)
  const b = await account(request)
  const unverified = await account(request,false)
  await login(page, a.email)
  const second = await browser.newContext({baseURL:'http://127.0.0.1:4178'})
  try {
    const other = await second.newPage()
    await login(other,a.email)
    await page.getByRole('button',{name:'Nova conversa'}).click()
    await page.getByLabel('Título',{exact:true}).fill('Conversa de teste')
    await page.getByLabel('Transcrição',{exact:true}).fill('Texto fictício para sincronização.')
    await page.getByLabel(/Tenho autorização/).check()
    await page.getByRole('button',{name:'Salvar conversa'}).click()
    await expect(other.getByRole('button',{name:/Conversa de teste/})).toBeVisible()
    const list = await request.get(store+'/accounts/'+a.uid+'/transcripts',{headers:a.headers})
    expect(list.ok()).toBeTruthy()
    const path = (await list.json()).documents[0].name.split('/documents/')[1]
    expect((await request.get(store+'/'+path,{headers:b.headers})).status()).toBe(403)
    expect((await request.delete(store+'/'+path,{headers:b.headers})).status()).toBe(403)
    expect((await request.get(store+'/accounts/'+unverified.uid+'/transcripts',{headers:unverified.headers})).status()).toBe(403)
    expect((await request.patch(store+'/plans/pro',{headers:a.headers,data:{fields:{maxTranscriptChars:{integerValue:'100000'}}}})).status()).toBe(403)
    await page.goto('/perfil')
    await page.getByLabel('Nome',{exact:true}).fill('Nome de teste')
    await page.getByLabel('Tema',{exact:true}).selectOption('dark')
    await page.getByRole('button',{name:'Salvar perfil'}).click()
    await expect(page.getByText('Perfil salvo.')).toBeVisible()
    const download = page.waitForEvent('download')
    await page.getByRole('button',{name:'Exportar meus dados'}).click()
    const filename = await (await download).path()
    expect(filename).toBeTruthy()
    await page.getByLabel('Recuperar conversas do backup').setInputFiles(filename!)
    await expect(page.getByText(/0 conversa\(s\) recuperada/)).toBeVisible()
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
    expect((await request.get(store+'/'+path,{headers:{Authorization:'Bearer owner'}})).status()).toBe(404)
  } finally { await second.close() }
})
