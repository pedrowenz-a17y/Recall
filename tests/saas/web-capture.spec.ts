import { test, expect } from '@playwright/test'
import { build } from 'esbuild'
import { readFile } from 'node:fs/promises'

test('Meet exporta somente legendas autorizadas e usa a revisão final', async ({page}) => {
  const {outputFiles} = await build({entryPoints:['apps/meet-web/capture.ts'], bundle:true, format:'iife',write:false})
  await page.route('**/meet-fixture', route => route.fulfill({contentType:'text/html', body:'<body></body>'}))
  await page.goto('/meet-fixture')
  await page.setContent('<section role="region" aria-label="Legendas"><div data-caption-segment><span data-caption-text>Antes da captura</span></div></section>')
  await page.addScriptTag({content:outputFiles[0].text})
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await page.locator('section').evaluate(region => {
    region.insertAdjacentHTML('beforeend','<div data-caption-segment><span data-caption-speaker>Ana</span><span data-caption-text>Texto</span></div>')
  })
  await page.waitForTimeout(300)
  await page.locator('[data-caption-text]').last().evaluate(el => { el.textContent = 'Texto revisado.' })
  const downloadEvent = page.waitForEvent('download')
  await page.keyboard.press('Enter')
  const download = await downloadEvent
  expect(await readFile((await download.path())!, 'utf8')).toBe('Ana: Texto revisado.')
})
test('worker Whisper inicia e solicita os arquivos do modelo sob a política do Hosting', async ({page,context}) => {
  let requested = false
  await context.route('https://huggingface.co/**', r => { requested = true; return r.fulfill({status:503,body:'Teste sem modelo'}) })
  await page.goto('/')
  const result = await page.evaluate(() => new Promise<string>((resolve,reject) => {
    const w = new Worker('/whisper/transcribe-v1.js',{type:'module'})
    w.onerror = () => { w.terminate(); reject(new Error('Falha ao carregar worker')) }
    w.onmessage = e => { if (e.data.error) { w.terminate(); resolve(e.data.error) } }
    w.postMessage(new Float32Array(16000))
  }))
  expect(requested).toBeTruthy()
  expect(result).toContain('modelo')
})
