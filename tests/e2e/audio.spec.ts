import { expect, test } from '@playwright/test'

test('requer autorização, capta as duas fontes e salva apenas o texto revisado', async ({ page }) => {
  const origin = 'http://127.0.0.1:4174'
  let blocks = 0
  let saved = ''
  let fullBlock: Buffer | undefined
  await page.route('http://127.0.0.1:47642/v1/audio**', async route => {
    const request = route.request()
    if (request.url().endsWith('/review')) saved = request.postDataJSON().segments[0].text
    else {
      const pcm = request.postDataBuffer()
      if (pcm?.length) {
        blocks++
        if (pcm.length === 16000 * 12 * 2) fullBlock = pcm
      }
    }
    await route.fulfill({ json: { text: 'Fala fictícia.' }, headers: { 'Access-Control-Allow-Origin': origin } })
  })
  await page.addInitScript(() => {
    AudioContext.prototype.createScriptProcessor = () => { throw new Error('API de áudio antiga') }
    Object.assign(window.chrome, { storage: { session: { get: async () => ({ token: 'teste' }) } } })
    function sound(frequency: number) {
      const context = new AudioContext()
      const source = context.createOscillator()
      const sink = context.createMediaStreamDestination()
      source.frequency.value = frequency
      source.connect(sink)
      source.start()
      void context.resume()
      return sink.stream
    }
    Object.defineProperty(navigator.mediaDevices, 'getDisplayMedia', { value: async () => {
      const stream = sound(440)
      const video = document.createElement('canvas').captureStream().getVideoTracks()[0]
      Object.defineProperty(video, 'getSettings', { value: () => ({ displaySurface: 'browser' }) })
      stream.addTrack(video)
      return stream
    } })
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { value: async () => sound(660) })
  })
  await page.goto(origin + '/audio.html')
  const start = page.getByRole('button', { name: 'Iniciar transcrição' })
  await expect(start).toBeDisabled()
  await page.getByRole('checkbox').check()
  await start.click()
  await expect(page.getByRole('status')).toContainText('Captando')
  await expect.poll(() => Boolean(fullBlock), { timeout: 20000 }).toBe(true)
  // Verify that both tones reach the same 16 kHz mono PCM block.
  for (const frequency of [440, 660]) {
    let real = 0, imaginary = 0
    for (let i = 0; i < 16000; i++) {
      const value = fullBlock!.readInt16LE((i + 16000) * 2) / 32768
      const phase = 2 * Math.PI * frequency * i / 16000
      real += value * Math.cos(phase)
      imaginary += value * Math.sin(phase)
    }
    expect(Math.hypot(real, imaginary) / 16000).toBeGreaterThan(0.05)
  }
  await page.waitForTimeout(300) // Collect a partial block before pausing.
  await page.getByRole('button', { name: 'Pausar e revisar' }).click()
  await expect(page.getByLabel('Transcrição para revisão')).toHaveValue('Fala fictícia.\n\nFala fictícia.')
  expect(blocks).toBe(2)
  expect(saved).toBe('')
  await page.getByLabel('Transcrição para revisão').fill('Texto revisado.')
  await page.getByRole('button', { name: 'Salvar texto no cofre' }).click()
  await expect(page.getByRole('status')).toContainText('Conversa salva')
  expect(saved).toBe('Texto revisado.')
})
