import { expect, test } from '@playwright/test'

test('requer autorização, capta as duas fontes e salva apenas o texto revisado', async ({ page }) => {
  test.setTimeout(45000)
  const origin = 'http://127.0.0.1:4174'
  let blocks = 0
  let saved = ''
  const lengths: number[] = []
  let fullBlock: Buffer | undefined
  await page.route('http://127.0.0.1:47642/v1/audio**', async route => {
    const request = route.request()
    if (request.url().endsWith('/review')) saved = request.postDataJSON().segments[0].text
    else {
      const pcm = request.postDataBuffer()
      if (pcm?.length) {
        blocks++
        lengths.push(pcm.length / 2 / 16000)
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
      const gain = context.createGain()
      gain.gain.setValueAtTime(0, context.currentTime + 21)
      gain.gain.setValueAtTime(1, context.currentTime + 22.2)
      source.connect(gain).connect(sink)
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
  // The pause in both signals should cut the next chunk before its hard limit.
  await expect.poll(() => lengths.length, { timeout: 14000 }).toBe(2)
  expect(lengths[1]).toBeGreaterThanOrEqual(8)
  expect(lengths[1]).toBeLessThan(12)
  await page.waitForTimeout(1700) // Let both signals resume before the manual pause.
  await page.getByRole('button', { name: 'Pausar e revisar' }).click()
  await expect(page.getByLabel('Transcrição para revisão')).toHaveValue(Array(3).fill('Fala fictícia.').join('\n\n'))
  expect(blocks).toBe(3)
  expect(saved).toBe('')
  await page.getByLabel('Transcrição para revisão').fill('Texto revisado.')
  await page.getByRole('button', { name: 'Salvar texto no cofre' }).click()
  await expect(page.getByRole('status')).toContainText('Conversa salva')
  expect(saved).toBe('Texto revisado.')
})
