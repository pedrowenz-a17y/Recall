import { test, expect } from '@playwright/test'
const auth = 'http://127.0.0.1:9099'
test.skip(!process.env.RECALL_TEST_DIST, 'Requer o build isolado para o Firebase Auth Emulator.')
test('cadastro, verificação, sessão, recuperação de senha e saída', async ({ page, request }) => {
  const email = 'recall-' + crypto.randomUUID() + '@example.invalid'
  const password = 'senha-sintetica-1234'
  const codes = async (requestType: string) => {
    const data = await (await request.get(auth + '/emulator/v1/projects/demo-recall-saas/oobCodes')).json()
    return data.oobCodes?.find((v: { email: string; requestType: string }) => v.email === email && v.requestType === requestType)?.oobCode
  }
  const redeem = async (op: string, data: object) => {
    const response = await request.post(auth + '/identitytoolkit.googleapis.com/v1/accounts:' + op + '?key=demo-key', {data})
    expect(response.ok()).toBeTruthy()
  }
  await page.goto('/perfil')
  await page.getByRole('button',{name:'Criar conta'}).click()
  await page.getByLabel('Nome',{exact:true}).fill('Pessoa de teste')
  await page.getByLabel('E-mail',{exact:true}).fill(email)
  await page.getByLabel('Senha',{exact:true}).fill(password)
  await page.getByLabel('Confirme a senha').fill(password)
  await page.getByRole('button',{name:'Criar conta',exact:true}).click()
  await expect(page.getByRole('heading',{name:'Confirme seu e-mail'})).toBeVisible()
  await expect.poll(() => codes('VERIFY_EMAIL')).toBeTruthy()
  await redeem('update',{oobCode:await codes('VERIFY_EMAIL')})
  await page.getByRole('button',{name:'Já confirmei'}).click()
  await expect(page.getByLabel('Nome',{exact:true})).toHaveValue('Pessoa de teste')
  await page.reload()
  await expect(page.getByRole('heading',{name:'Meu perfil'})).toBeVisible()
  await page.getByRole('button',{name:'Sair da conta'}).click()
  await expect(page.getByRole('heading',{name:'Entre no Recall'})).toBeVisible()
  await page.getByRole('button',{name:'Esqueci a senha'}).click()
  await page.getByLabel('E-mail').fill(email)
  await page.getByRole('button',{name:'Enviar link'}).click()
  await expect.poll(() => codes('PASSWORD_RESET')).toBeTruthy()
  await redeem('resetPassword',{oobCode:await codes('PASSWORD_RESET'),newPassword:password+'2'})
  await page.getByRole('button',{name:'Voltar para entrar'}).click()
  await page.getByRole('button',{name:'Entrar com e-mail e senha'}).click()
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha',{exact:true}).fill(password+'2')
  await page.getByRole('button',{name:'Entrar',exact:true}).click()
  await expect(page.getByRole('heading',{name:'Suas conversas'})).toBeVisible()
})
test('login Google pela janela do provedor do emulador', async ({page}) => {
  test.skip(process.env.RECALL_TEST_GOOGLE_POPUP !== '1', 'A janela do SDK precisa da biblioteca pública em apis.google.com.')
  await page.goto('/')
  const popup = page.waitForEvent('popup')
  await page.getByRole('button',{name:'Continuar com Google'}).click()
  const provider = await popup
  await provider.getByText(/add new account/i).click()
  await provider.locator('#email-input').first().fill('google-' + crypto.randomUUID() + '@example.invalid')
  await provider.getByRole('button',{name:/sign in/i}).click()
  await expect(page.getByRole('heading',{name:'Suas conversas'})).toBeVisible()
})
test('emulador aceita credencial Google sintética e emite uma sessão do provedor', async ({request}) => {
  const email = 'conta-' + crypto.randomUUID() + '@example.invalid'
  const idToken = JSON.stringify({sub:crypto.randomUUID(),email,email_verified:true})
  const reply = await request.post(auth + '/identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=demo-key', {
    data:{postBody:new URLSearchParams({id_token:idToken,providerId:'google.com'}).toString(), requestUri:'http://127.0.0.1',returnSecureToken:true},
  })
  expect(reply.ok()).toBeTruthy()
  const result = await reply.json()
  expect(result.providerId).toBe('google.com')
  expect(result.email).toBe(email)
  expect(result.idToken).toBeTruthy()
})
test('início clássico mantém a conversa ao navegar entre início e lista', async ({page}) => {
  await page.goto('/')
  await page.getByRole('button',{name:'Continuar como visitante'}).click()
  await expect(page.getByRole('heading',{name:'Suas conversas, em palavras.'})).toBeVisible()
  await page.getByRole('button',{name:/Inserir texto/}).click()
  await page.getByLabel('Título').fill('Reunião de teste')
  await page.getByLabel('Transcrição',{exact:true}).fill('Transcrição fictícia')
  await page.getByRole('button',{name:'Salvar conversa'}).click()
  await page.getByRole('button',{name:'Conversas',exact:true}).click()
  await expect(page.getByRole('button',{name:/Reunião de teste/})).toBeVisible()
  await page.setViewportSize({width:375,height:812})
  await page.getByRole('button',{name:'Abrir menu'}).click()
  await page.getByRole('button',{name:'Início'}).click()
  await expect(page.getByRole('heading',{name:'Acesso rápido'})).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy()
})
