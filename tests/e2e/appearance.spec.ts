import { expect, test } from '@playwright/test'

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

test('a entrada online abre cada provedor sem pedir a senha do cofre', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    const fixture = {
      isTauri: true,
      __TAURI_INTERNALS__: {
        invoke: async (command: string, args: Record<string, unknown>) => {
          if (command === 'firebase_enabled') {
            return { enabled: true, needsPassword: sessionStorage.getItem('needs-link') === 'yes' }
          }
          if (command === 'firebase_open' || command === 'firebase_recover' || command === 'firebase_web') {
            sessionStorage.setItem('last-command', JSON.stringify({ command, args }))
            if (command !== 'firebase_open') return
            throw new Error('Retorno simulado do navegador')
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
    ['Entrar com e-mail e senha', 'email'], ['Criar conta', 'register'], ['Esqueci a senha', 'reset'],
  ]) {
    await page.getByRole('button', { name: label, exact: true }).click()
    await expect.poll(() => page.evaluate(() => JSON.parse(sessionStorage.getItem('last-command') ?? '{}')))
      .toEqual({ command: 'firebase_web', args: { method } })
    await expect(page.locator('input[type=password]')).toHaveCount(0)
  }
  await page.getByRole('button', { name: 'Acessar dados deste dispositivo' }).click()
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
  await google.click()
  await expect(page.getByRole('alert')).toContainText('Retorno simulado')
  expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('last-command') ?? '{}').args))
    .toEqual({ method: 'google', password: null, create: false })
  await page.evaluate(() => sessionStorage.setItem('needs-link', 'yes'))
  await page.reload()
  await page.getByRole('button', { name: 'Acessar dados deste dispositivo' }).click()
  await google.click()
  await expect(page.getByLabel('Senha atual do cofre')).toBeVisible()
})
