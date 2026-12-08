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
  await page.keyboard.press('Tab')
  await expect(intro).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Recall AI, início' })).toBeFocused()

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.reload()
  await expect(page.getByRole('button', { name: 'Transcrever áudio' })).toBeVisible()
  await expect(intro).toHaveCount(0)
  await expect(page.locator('.sound-print img')).toHaveCSS('animation-name', 'none')
})
