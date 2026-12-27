import { expect, test } from '@playwright/test'

test('requer autorização, capta as duas fontes e salva apenas o texto revisado', async ({ page }) => {
  test.setTimeout(75000)
  page.setDefaultTimeout(8000)
  const browserErrors: string[] = []
  page.on('pageerror', error => browserErrors.push(error.message))
  page.on('console', message => { if (message.type() === 'error') browserErrors.push(message.text()) })
  const origin = 'http://127.0.0.1:4174'
  let blocks = 0
  let saved = ''
  let times: number[] = []
  let patient = ''
  let interval: number[] = []
  const lengths: number[] = []
  const fullBlocks: Buffer[] = []
  let savedSources: string[] = []
  await page.route('http://127.0.0.1:47642/v1/audio**', async route => {
    const request = route.request()
    if (request.url().endsWith('/review')) {
      const payload = request.postDataJSON()
      saved = payload.segments[0].text
      times = payload.moments
      patient = payload.patient
      const hit = payload.segments.find((s: {speaker:string;start_ms:number;end_ms:number}) => s.speaker === 'Microfone' && s.start_ms <= times[0] && times[0] < s.end_ms)
      interval = hit ? [hit.start_ms, hit.end_ms] : []
      savedSources = payload.segments.map((s: {speaker:string}) => s.speaker)
    }
    else {
      const pcm = request.postDataBuffer()
      if (pcm?.length) {
        blocks++
        lengths.push(pcm.length / 2 / 16000)
        if (pcm.length === 16000 * 12 * 2) {
          fullBlocks.push(pcm)
          await new Promise(resolve => setTimeout(resolve, 2300))
        }
      }
    }
    await route.fulfill({ json: request.postDataBuffer()?.length ? { text: 'Fala fictícia.' } : { text: '', model: 'large-v3-turbo-q5_0' }, headers: { 'Access-Control-Allow-Origin': origin } })
  })
  await page.addInitScript(() => {
    AudioContext.prototype.createScriptProcessor = () => { throw new Error('API de áudio antiga') }
    if (!window.chrome) Object.defineProperty(window, 'chrome', { value: {}, configurable: true })
    Object.assign(window.chrome, { storage: { session: { get: async () => ({ token: 'teste' }) } } })
    function sound(frequency: number) {
      const options = {sampleRate: 48000, sinkId: {type: 'none'}}
      const context = new AudioContext(options)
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
  await expect.poll(async () => ({
    state: await page.getByRole('status').textContent(),
    error: await page.getByRole('alert').textContent(),
    errors: browserErrors.filter(message => !message.includes('favicon.ico')),
  }), { timeout: 8000 }).toMatchObject({ state: expect.stringContaining('Whisper Large v3 Turbo pronto'), error: '', errors: [] })
  await expect(start).toBeEnabled()
  await start.click()
  await expect(page.getByRole('status')).toContainText('Captando')
  await expect.poll(() => fullBlocks.length > 0, { timeout: 20000 }).toBe(true)
  await page.getByRole('button', { name: 'Marcar momento' }).click()
  await expect(page.getByLabel('Momentos marcados')).toContainText('Aguardando trecho')
  // The two simultaneous tones must reach Whisper in different requests.
  await expect.poll(() => fullBlocks.length, { timeout: 10000 }).toBe(2)
  for (const [index, pcm] of fullBlocks.entries()) {
    for (const [source, frequency] of [440, 660].entries()) {
      let real = 0, imaginary = 0
      for (let i = 0; i < 16000; i++) {
        const value = pcm.readInt16LE((i + 16000) * 2) / 32768
        const phase = 2 * Math.PI * frequency * i / 16000
        real += value * Math.cos(phase)
        imaginary += value * Math.sin(phase)
      }
      const magnitude = Math.hypot(real, imaginary) / 16000
      if (source === index) expect(magnitude).toBeGreaterThan(0.05)
      else expect(magnitude).toBeLessThan(0.005)
    }
  }
  await expect.poll(() => lengths.length, { timeout: 15000 }).toBe(4)
  expect(lengths[2]).toBeGreaterThanOrEqual(8)
  expect(lengths[2]).toBeLessThan(12)
  await page.waitForTimeout(1700) // Let both signals resume before the manual pause.
  await page.getByRole('button', { name: 'Pausar e revisar' }).click()
  const fields = page.locator('#draft textarea')
  await expect(fields).toHaveCount(6)
  expect(blocks).toBe(6)
  await page.getByRole('button', { name: /· Microfone/ }).click()
  await expect(page.getByLabel('Revisar Microfone em 00:12')).toBeFocused()
  expect(saved).toBe('')
  await fields.first().fill('Texto revisado.')
  await page.getByRole('button', { name: 'Salvar texto no cofre' }).click()
  await expect(page.getByRole('status')).toContainText('Conversa salva')
  expect(saved).toBe('Texto revisado.')
  expect(patient).toBe('P-014')
  expect(new Set(savedSources)).toEqual(new Set(['Microfone', 'Áudio da aba']))
  expect(times).toHaveLength(1)
  expect(times[0]).toBeGreaterThanOrEqual(interval[0])
  expect(times[0]).toBeLessThan(interval[1])
})
