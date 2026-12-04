import { expect, test } from '@playwright/test'
import { build } from 'esbuild'

test('o adaptador observa somente legendas reconhecidas e identifica revisões incrementais', async ({ page }) => {
  const result = await build({
    stdin: { contents: `import { GoogleMeetAdapter } from './apps/browser-extension/src/adapter'; window.adapter = new GoogleMeetAdapter(document); window.adapter.observe(() => { window.latestCaptions = window.adapter.read() });`,
      resolveDir: process.cwd() },
    bundle: true,
    write: false,
  })
  await page.goto('/')
  await page.setContent(`<main>
    <div role="region" aria-label="Chat"><div data-caption-segment><span data-caption-text>Mensagem privada fictícia</span></div></div>
    <div role="region" aria-label="Legendas"><div data-caption-segment><span data-caption-speaker>Joana</span><span data-caption-text>Primeira revisão.</span></div></div>
  </main>`)
  await page.addScriptTag({ content: result.outputFiles[0].text })
  const first = await page.evaluate(() => (window as unknown as { adapter: { read: () => {
    available: boolean; captions: { key: string; speaker: string; text: string }[]
  } } }).adapter.read())
  expect(first.available).toBeTruthy()
  expect(first.captions).toHaveLength(1)
  expect(first.captions[0].speaker).toBe('Joana')
  await page.locator('[aria-label="Legendas"] [data-caption-text]').evaluate(node => { node.textContent = 'Texto atualizado.' })
  await expect.poll(() => page.evaluate(() => (window as unknown as { latestCaptions: unknown }).latestCaptions)).toEqual({ available: true, captions: [{ ...first.captions[0], text: 'Texto atualizado.' }] })
})
