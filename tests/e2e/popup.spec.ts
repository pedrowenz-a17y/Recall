import { expect, test } from '@playwright/test'
import { build } from 'esbuild'

const code = '0123abcd'.repeat(8)

test('o painel distingue o ID do Chrome e aceita o código completo colado com espaços', async ({ page }) => {
  const popup = await build({
    entryPoints: ['apps/browser-extension/src/popup.ts'],
    bundle: true, write: false, format: 'esm',
  })
  await page.route('**/pairing-fixture/popup.html', route => route.fulfill({ path: 'apps/browser-extension/public/popup.html' }))
  await page.route('**/pairing-fixture/popup.js', route => route.fulfill({ contentType: 'text/javascript', body: popup.outputFiles[0].text }))
  await page.addInitScript(expected => {
    Object.assign(window.chrome, {
      tabs: { query: async () => [] },
      runtime: { sendMessage: async (input: { kind: string; token?: string }) => input.kind === 'pair' && input.token === expected
        ? { ok: true } : { ok: false, error: 'Pareie a extensão com o Recall.' } },
    })
  }, code)
  await page.goto('/pairing-fixture/popup.html')
  const input = page.getByLabel('Código de pareamento')
  const submit = page.getByRole('button', { name: 'Parear com Recall' })
  await expect(page.getByRole('status')).toHaveText('Pareie a extensão com o Recall.')

  const extensionId = 'a'.repeat(32)
  await input.fill(extensionId)
  await submit.click()
  await expect(page.getByRole('alert')).toHaveText('Cole os 64 caracteres do código gerado no Recall.')
  await expect(input).toHaveAttribute('aria-invalid', 'true')
  await expect(input).toBeFocused()
  await expect(input).toHaveValue(extensionId)

  await input.fill('')
  await page.keyboard.insertText(` ${code} `)
  await expect(input).toHaveValue(` ${code} `)
  await expect(page.getByRole('alert')).toBeEmpty()
  await submit.click()
  await expect(page.getByRole('status')).toHaveText('Recall conectado')
  await expect(input).toHaveValue('')
})
