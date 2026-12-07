import { expect, test } from '@playwright/test'

test('requer autorização, capta as duas fontes e salva apenas o texto revisado', async ({ page }) => {
  test.setTimeout(45000)
  const origin = 'http://127.0.0.1:4174'
  let blocks = 0
  let saved = ''
  let times: number[] = []
  let patient = ''
  let interval: number[] = []
  const lengths: number[] = []
  let fullBlock: Buffer | undefined
  await page.route('http://127.0.0.1:47642/v1/audio**', async route => {
    const request = route.request()
    if (request.url().endsWith('/review')) {
      const payload = request.postDataJSON()
      saved = payload.segments[0].text
      times = payload.moments
      patient = payload.patient
      interval = [payload.segments[1].start_ms, payload.segments[1].end_ms]
    }
    else {
      const pcm = request.postDataBuffer()
      if (pcm?.length) {
        blocks++
        lengths.push(pcm.length / 2 / 16000)
        if (pcm.length === 16000 * 12 * 2) {
          fullBlock = pcm
          await new Promise(resolve => setTimeout(resolve, 2300))
        }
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
  await page.getByLabel('Código ou apelido').fill('P-014')
  await start.click()
  await expect(page.getByRole('status')).toContainText('Captando')
  await expect.poll(() => Boolean(fullBlock), { timeout: 20000 }).toBe(true)
  await page.getByRole('button', { name: 'Marcar momento' }).click()
  await expect(page.getByLabel('Momentos marcados')).toContainText('Aguardando trecho')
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
  await expect(page.getByLabel('Revisar trecho 3')).toHaveValue('Fala fictícia.')
  await page.getByRole('button', { name: /Ver trecho/ }).click()
  await expect(page.getByLabel('Revisar trecho 2')).toBeFocused()
  expect(blocks).toBe(3)
  expect(saved).toBe('')
  await page.getByLabel('Revisar trecho 1').fill('Texto revisado.')
  await page.getByRole('button', { name: 'Salvar texto no cofre' }).click()
  await expect(page.getByRole('status')).toContainText('Conversa salva')
  expect(saved).toBe('Texto revisado.')
  expect(patient).toBe('P-014')
  expect(times).toHaveLength(1)
  expect(times[0]).toBeGreaterThanOrEqual(interval[0])
  expect(times[0]).toBeLessThan(interval[1])
})
