import { expect, test } from '@playwright/test'
import { resolve } from 'node:path'

test('requer autorização, capta as duas fontes e salva apenas o texto revisado', async ({ page }) => {
  const origin = 'http://127.0.0.1:5173'
  await page.route(origin + '/audio-test/**', route => {
    const name = new URL(route.request().url()).pathname.split('/').pop()!
    return route.fulfill({ path: resolve('apps/browser-extension/dist', name) })
  })
  let blocks = 0
  let saved = ''
  await page.route('http://127.0.0.1:47642/v1/audio**', async route => {
    const request = route.request()
    if (request.url().endsWith('/review')) saved = request.postDataJSON().segments[0].text
    else if (request.postDataBuffer()?.length) blocks++
    await route.fulfill({ json: { text: 'Fala fictícia.' }, headers: { 'Access-Control-Allow-Origin': origin } })
  })
  await page.addInitScript(() => {
    Object.assign(window.chrome, { storage: { session: { get: async () => ({ token: 'teste' }) } } })
    function sound() {
      const context = new AudioContext()
      const source = context.createOscillator()
      const sink = context.createMediaStreamDestination()
      source.connect(sink)
      source.start()
      void context.resume()
      return sink.stream
    }
    Object.defineProperty(navigator.mediaDevices, 'getDisplayMedia', { value: async () => {
      const stream = sound()
      const video = document.createElement('canvas').captureStream().getVideoTracks()[0]
      Object.defineProperty(video, 'getSettings', { value: () => ({ displaySurface: 'browser' }) })
      stream.addTrack(video)
      return stream
    } })
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { value: async () => sound() })
  })
  await page.goto('/audio-test/audio.html')
  const start = page.getByRole('button', { name: 'Iniciar transcrição' })
  await expect(start).toBeDisabled()
  await page.getByRole('checkbox').check()
  await start.click()
  await expect(page.getByRole('status')).toContainText('Captando')
  await page.waitForTimeout(1500) // Allow synthetic PCM frames to reach the capture buffer.
  await page.getByRole('button', { name: 'Pausar e revisar' }).click()
  await expect(page.getByLabel('Transcrição para revisão')).toHaveValue('Fala fictícia.')
  expect(blocks).toBe(1)
  expect(saved).toBe('')
  await page.getByLabel('Transcrição para revisão').fill('Texto revisado.')
  await page.getByRole('button', { name: 'Salvar texto no cofre' }).click()
  await expect(page.getByRole('status')).toContainText('Conversa salva')
  expect(saved).toBe('Texto revisado.')
})
