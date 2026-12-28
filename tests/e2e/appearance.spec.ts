import { expect, test } from '@playwright/test'
test.beforeEach(async ({page},info)=>{
  if (info.tags.includes('@tutorial')) return
  await page.addInitScript(()=>localStorage.setItem('recall:tour:auto:v1','off'))
})


test('a abertura permite interação e respeita a preferência de movimento', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  // Hold the first frame to exercise the opening even on a slow test runner.
  await page.addInitScript(() => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync('.launch-intro { animation-play-state: paused !important; }')
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
  })
  await page.goto('/')
  const intro = page.locator('.launch-intro')
  await expect(intro).toBeVisible()
  await expect(intro).toHaveCSS('pointer-events', 'none')
  await page.getByRole('button', { name: 'Configurações', exact: true }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('button', { name: 'Fechar', exact: true }).click()
  await expect(intro).toHaveCount(0)

  await page.reload()
  await expect(intro).toBeVisible()
  await expect(page.getByRole('button', { name: 'Configurações' })).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(intro).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Configurações' })).toBeFocused()

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Entre no Recall' })).toBeVisible()
  await expect(intro).toHaveCount(0)
})

test('o painel usa o cursor normal e as preferências persistem', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  expect((await page.request.post('/api/call', { data: { op: 'demo' } })).ok()).toBeTruthy()
  await page.reload()
  const home = page.locator('.home')
  await home.hover()
  await page.mouse.wheel(0, 20)
  await expect(page.locator('.home-orb')).toHaveCount(0)
  const settings = page.getByRole('button', { name:'Configurações', exact:true })
  await settings.click()
  await expect(page.locator('.home-orb')).toHaveCount(0)
  await page.getByRole('combobox', {name:'Movimento', exact:true}).selectOption('custom')
  await page.getByLabel('Som da abertura').uncheck()
  await page.getByLabel('Animação de abertura').uncheck()
  await page.reload()
  await expect(home).toBeVisible()
  await expect(page.locator('.launch-intro,.home-orb')).toHaveCount(0)
  await settings.click()
  await expect(page.getByLabel('Som da abertura')).not.toBeChecked()
  await page.getByRole('combobox', {name:'Movimento', exact:true}).selectOption('medium')
  await expect(page.locator('.app-shell')).toHaveAttribute('data-motion','medium')
  await page.getByRole('combobox', {name:'Movimento', exact:true}).selectOption('reduced')
  await page.reload()
  await expect(page.locator('.app-shell')).toHaveAttribute('data-motion','reduced')
  await expect(page.locator('.launch-intro,.home-orb')).toHaveCount(0)
  await page.getByRole('button', { name: /Sair da demonstração/ }).click()
  await expect(page.getByRole('heading', { name: 'Entre no Recall' })).toBeVisible()
})

test('a entrada online volta ao app e abre as conversas da conta', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    const fixture = {
      isTauri: true,
      __TAURI_INTERNALS__: {
        invoke: async (command: string, args: Record<string, unknown>) => {
          async function local(request: unknown) {
            const response = await fetch('/api/call', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(request) })
            const result = await response.json()
            if (!response.ok) throw new Error(result.error)
            return result
          }
          if (command === 'call') {
            const request = args.request as { op: string }
            const result = await local(request)
            if (['status', 'lock'].includes(request.op)) return { ...result, exists: true, demo: false, cloud: result.unlocked }
            return result
          }
          if (command === 'firebase_enabled') {
            return { enabled: true, managed: true }
          }
          if (command === 'firebase_cloud_list') {
            if (sessionStorage.getItem('deny-read')) throw new Error('O Firebase recusou o acesso às suas conversas.')
            return [{ id: 'example', title: 'Conversa fictícia', text: sessionStorage.getItem('cloud-text') ?? 'Texto inicial', updateTime: '2026-12-10T12:00:00Z' }]
          }
          if (command === 'firebase_cloud_write') {
            const change = args.change as { text: string }
            sessionStorage.setItem('cloud-text', change.text)
            sessionStorage.setItem('cloud-change', JSON.stringify(change))
            return
          }
          if (['firebase_open', 'firebase_recover'].includes(command)) {
            sessionStorage.setItem('last-command', JSON.stringify({ command, args }))
            if (command !== 'firebase_open') return
            if (sessionStorage.getItem('fail-login')) throw new Error('Retorno simulado do navegador')
            await local({ op: 'demo' })
            return { exists: true, unlocked: true, demo: false, cloud: true }
          }
          return { exists: true, unlocked: false, demo: false }
        },
      },
    }
    Object.assign(window, fixture)
  })
  await page.goto('/')
  await expect(page.getByLabel('Senha atual do cofre')).toHaveCount(0)
  for (const [label, method] of [
    ['Continuar com Google', 'google'], ['Continuar com Apple', 'apple'],
    ['Entrar com e-mail e senha', 'email'], ['Criar conta', 'register'],
  ]) {
    await page.getByRole('button', { name: label, exact: true }).click()
    await expect.poll(() => page.evaluate(() => JSON.parse(sessionStorage.getItem('last-command') ?? '{}')))
      .toEqual({ command: 'firebase_open', args: { method } })
    await expect(page.getByRole('heading', { name: 'Conversas da conta' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Acesso rápido' })).toBeVisible()
    await expect(page.locator('input[type=password]')).toHaveCount(0)
    if (method === 'google') {
      await page.getByRole('button', { name: /Conversa fictícia/ }).click()
      await page.getByLabel('Transcrição').fill('Texto editado no app')
      await page.getByRole('button', { name: 'Salvar conversa' }).click()
      await expect(page.getByRole('button', { name: /Conversa fictícia/ })).toContainText('Texto editado no app')
      expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('cloud-change') ?? '{}'))).toEqual({
        action: 'update', id: 'example', updateTime: '2026-12-10T12:00:00Z', title: 'Conversa fictícia', text: 'Texto editado no app',
      })
    }
    if (method === 'google') {
      await page.getByRole('button', { name: /Conversa fictícia/ }).click()
      await page.getByRole('button', { name: 'Abrir cópia no cofre local' }).click()
      await expect(page.getByRole('tab', { name: 'Transcrição' })).toBeVisible()
      await expect(page.getByRole('heading', { name: 'Conversa fictícia' })).toBeVisible()
    }
    if (method === 'apple') {
      await page.evaluate(() => sessionStorage.setItem('deny-read', 'yes'))
      await page.reload()
      await expect(page.getByRole('alert')).toContainText('O Firebase recusou')
      await page.getByRole('button', { name: /Inserir texto/ }).click()
      await expect(page.getByRole('dialog').getByLabel('Transcrição', { exact: true })).toBeVisible()
      await page.getByRole('button', { name: 'Fechar', exact: true }).click()
      await page.evaluate(() => sessionStorage.removeItem('deny-read'))
      await page.getByRole('button', { name: 'Tentar novamente' }).click()
      await expect(page.getByRole('button', { name: /Conversa fictícia/ })).toBeVisible()
    }
    await page.getByRole('button', { name: /Sair da conta/ }).click()
    await expect(page.getByRole('heading', { name: 'Entre no Recall' })).toBeVisible()
  }
  const google = page.getByRole('button', { name: 'Continuar com Google' })
  await expect(google).toBeVisible()
  await expect(page.getByRole('button', { name: 'Continuar com Apple' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Continuar como visitante' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Criar conta' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Explorar demonstração' })).toHaveCount(0)
  await expect(page.locator('input[type=password]')).toHaveCount(0)
  await page.getByRole('button', { name: 'Esqueci a senha' }).click()
  await expect.poll(() => page.evaluate(() => JSON.parse(sessionStorage.getItem('last-command') ?? '{}').command))
    .toBe('firebase_recover')
  await page.evaluate(() => sessionStorage.setItem('fail-login', 'yes'))
  await google.click()
  await expect(page.getByRole('alert')).toContainText('Retorno simulado')
  expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('last-command') ?? '{}').args))
    .toEqual({ method: 'google' })
  await expect(page.locator('input[type=password]')).toHaveCount(0)
})

test('Windows entra direto em instalação nova ou antiga e separa a recuperação manual', async ({page}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    Object.assign(window, {
      isTauri: true,
      __TAURI_INTERNALS__: {
        async invoke(command: string, args: Record<string, unknown>) {
          if (command === 'firebase_enabled') return { enabled: true, managed: !sessionStorage.getItem('manual') }
          if (command === 'firebase_open') {
            // Record field names only, even for a simulated legacy password.
            sessionStorage.setItem('attempt', JSON.stringify({method:args.method, keys:Object.keys(args).sort(),create:args.create}))
            throw new Error('Login de teste cancelado')
          }
          return { exists: !!sessionStorage.getItem('installed'), unlocked: false, demo: false }
        },
      },
    })
  })
  const attempt = () => page.evaluate(() => JSON.parse(sessionStorage.getItem('attempt') ?? '{}'))
  const login = page.getByRole('heading', {name:'Entre no Recall'})
  const password = page.locator('input[type=password]')
  await page.goto('/')
  for (const installed of [false,true]) {
    if (installed) {
      await page.evaluate(() => sessionStorage.setItem('installed','yes'))
      await page.reload()
      await expect(page.getByRole('button', {name:'Abrir dados antigos'})).toBeVisible()
    } else {
      await page.getByRole('button',{name:'Restaurar backup existente'}).click()
      await expect(page.getByRole('dialog',{name:'Restaurar backup'})).toBeVisible()
      await page.getByRole('button',{name:'Cancelar'}).click()
    }
    for (const [label, method] of [
      ['Continuar com Google','google'], ['Continuar com Apple','apple'],
      ['Entrar com e-mail e senha','email'], ['Criar conta','register'], ['Continuar como visitante','anonymous'],
    ]) {
      await page.getByRole('button',{name:label,exact:true}).click()
      await expect.poll(attempt).toEqual({method,keys:['method']})
      await expect(login).toBeVisible()
      await expect(password).toHaveCount(0)
    }
  }
  await page.getByRole('button', {name:'Abrir dados antigos'}).click()
  await page.getByLabel('Conta usada na época').selectOption('google')
  await password.fill('senha-de-teste-ficticia')
  await page.getByRole('button', {name:'Continuar no navegador'}).click()
  await expect.poll(attempt).toEqual({method:'google',keys:['create','method','password'],create:false})
  await page.getByRole('button',{name:'Voltar para entrar'}).click()
  await page.getByRole('button',{name:'Continuar com Google'}).click()
  await expect.poll(attempt).toEqual({method:'google',keys:['method']})
  await expect(password).toHaveCount(0)
  // A platform without managed local storage retains the manual fallback.
  await page.evaluate(() => sessionStorage.setItem('manual','yes'))
  await page.reload()
  await page.getByRole('button',{name:'Continuar com Apple'}).click()
  await expect(password).toHaveCount(1)
})

test('tutorial do Windows abre no início e orienta sobre extensão e IA local', {tag:'@tutorial'}, async ({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto('/')
  expect((await page.request.post('/api/call',{data:{op:'demo'}})).ok()).toBeTruthy()
  try {
    await page.reload()
    const dialog=page.locator('.tour-dialog')
    await expect(dialog.getByRole('heading',{name:'Conecte a extensão'})).toBeVisible()
    const meter=page.locator('.sidebar-end .tour-launch')
    await dialog.getByRole('button',{name:'Próximo'}).click()
    await page.keyboard.press('Escape')
    await expect(meter).toContainText('1/6')
    await meter.click()
    await expect(dialog.getByRole('heading',{name:'Transcreva uma chamada'})).toBeVisible()
    for(let i=0;i<3;i++) await dialog.getByRole('button',{name:'Próximo'}).click()
    await expect(dialog.getByText(/baixe o Qwen/)).toBeVisible()
    await dialog.getByRole('button',{name:'Próximo'}).click()
    await expect(dialog.getByRole('heading',{name:'Conheça as Skills'})).toBeVisible()
    await dialog.getByRole('button',{name:'Concluir'}).click()
    await expect(dialog).toHaveCount(0)
    await expect(meter).toHaveCount(0)
    await expect(page.getByRole('button',{name:/tutorial/i})).toHaveCount(0)
    await page.getByRole('button',{name:'Configurações'}).click()
    await expect(dialog).toBeVisible()
    await page.keyboard.press('Escape')
    await page.getByRole('button',{name:'Refazer tutorial'}).click()
    await expect(dialog.getByRole('heading',{name:'Conecte a extensão'})).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(meter).toContainText('0/6')
    await page.getByRole('button',{name:'Configurações'}).click()
    await page.getByRole('button',{name:'Modelos',exact:true}).click()
    await expect(dialog).toContainText('Confira o Ollama')
    await expect(page.locator('.tour-focus')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog',{name:'Configurações'})).toBeVisible()
    await page.keyboard.press('Escape')
    await page.getByRole('button',{name:/Alinhamento do projeto Aurora/}).first().click()
    await expect(dialog).toContainText('Explore a conversa')
    await page.keyboard.press('Escape')
    await page.getByRole('tab',{name:'Transcrição'}).click()
    await expect(page.getByText('Encontre uma fala')).toBeVisible()
    await dialog.getByRole('button',{name:'Próximo'}).click()
    await page.keyboard.press('Escape')
    await page.getByRole('tab',{name:'Anotações'}).click()
    await expect(dialog).toContainText('Anotações')
    await page.keyboard.press('Escape')
    await expect(meter).toContainText('Anotações')
    await page.getByRole('tab',{name:'Transcrição'}).click()
    await expect(meter).toContainText('1/3')
  } finally {
    await page.request.post('/api/call',{data:{op:'lock'}})
  }
})
