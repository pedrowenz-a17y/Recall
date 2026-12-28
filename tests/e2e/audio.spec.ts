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
  await expect(page.locator('#storage')).toContainText('Atualize o Recall')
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

test('a captura preserva os rascunhos e as duas fontes mesmo com falhas no motor e no salvamento', async ({ page }) => {
  const origin = 'http://127.0.0.1:4174'
  const headers = { 'Access-Control-Allow-Origin': origin }
  let release!: () => void, resume!: () => void
  const blocked = new Promise<void>(resolve => { release = resolve })
  const resumed = new Promise<void>(resolve => { resume = resolve })
  let calls = 0
  let firstFailed: Buffer | undefined
  let saved: {text:string; speaker:string; start_ms:number; end_ms:number}[] = []
  const scope = '00000000-0000-4000-8000-000000000001'
  const drafts: {revision:number; draft_id:string; segments:typeof saved; moments:number[]; title:string; patient:string}[] = []
  let failDraft = true
  await page.route('http://127.0.0.1:47642/v1/audio**', async route => {
    const request = route.request()
    if (request.url().endsWith('/draft')) {
      const data = request.postDataJSON()
      expect(data).toMatchObject({kind:'audio_draft', scope, version:1})
      expect(data.segments.length).toBeGreaterThan(0)
      if (failDraft) return route.fulfill({status:503, json:{error:'Cofre bloqueado.'}, headers})
      expect(data.revision).toBeGreaterThan(drafts.at(-1)?.revision ?? 0)
      drafts.push(data)
      return route.fulfill({json:{committed:true, revision:data.revision}, headers})
    }
    if (request.url().endsWith('/review')) {
      expect(request.postDataJSON()).toMatchObject({scope, draft_id:drafts[0].draft_id})
      saved = request.postDataJSON().segments
      return route.fulfill({ json: {}, headers })
    }
    const pcm = request.postDataBuffer()
    if (!pcm?.length) {
      const anotherAccount = request.headers().authorization === 'Bearer outro'
      return route.fulfill({ json: { text: '', draft_scope: anotherAccount ? scope.slice(0,-1) + '2' : scope }, headers })
    }
    const attempt = ++calls
    if (attempt === 1) await blocked
    if (attempt === 2) firstFailed = pcm
    if (attempt === 2 || attempt === 3) return route.fulfill({ status: 503, json: { error: 'Motor ocupado.' }, headers })
    if (attempt === 4) {
      expect(pcm.equals(firstFailed!)).toBeTruthy()
      await resumed
    }
    return route.fulfill({ json: { text: 'Trecho ' + (attempt > 1 ? attempt - 2 : attempt) }, headers })
  })
  // Advance a minute of the capture clock without a wall-clock minute or real devices.
  const signal = `
    class Source extends AudioWorkletProcessor {
      constructor() {
        super()
        this.send(48)
        this.port.onmessage = ({data}) => {
          if (data === 'mark') { this.send(13); this.port.postMessage('marked') }
          if (data === 'stop') this.port.postMessage('stopped')
        }
      }
      send(seconds) {
        for(let n=seconds*16000; n>0; n-=2048) {
          const size = Math.min(n,2048)
          this.port.postMessage([new Float32Array(size).fill(0.2),new Float32Array(size).fill(-0.3)])
        }
      }
      process(){return true}
    }
    registerProcessor('recall-capture', Source)
  `
  await page.addInitScript((source) => {
    if (!window.chrome) Object.defineProperty(window, 'chrome', { value: {} })
    Object.assign(window.chrome, { storage: { session: { get: async () => ({ token: 'teste' }) } } })
    const context = new AudioContext()
    const proto = Object.getPrototypeOf(context.audioWorklet)
    const load = proto.addModule
    const url = URL.createObjectURL(new Blob([source], { type:'text/javascript' }))
    proto.addModule = function () { return load.call(this, url) }
    const audio = () => context.createMediaStreamDestination().stream
    Object.defineProperty(navigator.mediaDevices, 'getDisplayMedia', { value: async () => {
      const stream = audio()
      const video = document.createElement('canvas').captureStream().getVideoTracks()[0]
      Object.defineProperty(video, 'getSettings', { value: () => ({ displaySurface: 'browser' }) })
      stream.addTrack(video)
      return stream
    } })
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { value: async () => audio() })
  }, signal)
  await page.goto(origin + '/audio.html')
  await expect(page.locator('#storage')).toContainText('salvo automaticamente')
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Iniciar transcrição' }).click()
  const progress = page.locator('#progress')
  const stop = page.getByRole('button', { name: 'Pausar e revisar' })
  const save = page.getByRole('button', { name: 'Salvar texto no cofre' })
  await expect(progress).toContainText('00:48 de captura · 8 trechos pendentes · 01:36 de áudio')
  await expect(stop).toBeEnabled()
  await expect.poll(() => calls).toBe(1)
  release()
  const retry = page.getByRole('button', { name:'Tentar novamente' })
  await expect(retry).toBeVisible()
  await expect(page.locator('#waiting')).toContainText('A captura continua')
  const status = page.locator('#autosave')
  const retryDraft = page.getByRole('button', { name: 'Tentar salvar rascunho' })
  await expect(status).toContainText('Texto recente sem confirmação')
  await expect(retryDraft).toBeEnabled()
  await page.evaluate(() => { Object.assign(window.chrome.storage.session, { get: async () => ({ token: 'outro' }) }) })
  page.once('dialog', dialog => dialog.accept())
  await retryDraft.click()
  await expect(status).toContainText('conta original')
  expect(drafts).toHaveLength(0)
  await page.evaluate(() => { Object.assign(window.chrome.storage.session, { get: async () => ({ token: 'teste' }) }) })
  failDraft = false
  await retryDraft.click()
  await expect(status).toContainText('Rascunho salvo no Recall')
  expect(drafts[0].segments).toHaveLength(1)
  await expect(stop).toBeEnabled()
  await page.getByRole('button', { name:'Marcar momento' }).click()
  await expect.poll(() => drafts.at(-1)?.moments).toEqual([61000])
  await expect(progress).toContainText('01:01 de captura · 9 trechos pendentes')
  expect(calls).toBe(3)
  await retry.click()
  await expect.poll(() => calls).toBe(4)
  await stop.click()
  await expect(progress).toContainText('11 trechos pendentes · 01:50 de áudio')
  await expect(save).toBeDisabled()
  await expect(page.locator('#draft textarea')).not.toBeEditable()
  const wouldWarn = () => page.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })))
  expect(await wouldWarn()).toBeTruthy()
  resume()
  await expect(save).toBeEnabled()
  await expect(progress).toBeHidden()
  await expect(page.locator('#draft textarea')).toHaveCount(12)
  await expect.poll(() => drafts.at(-1)?.segments.length).toBe(12)
  await page.getByLabel('Título da conversa').fill('Exemplo')
  await page.getByLabel('Código ou apelido').fill('P-003')
  await page.locator('#draft textarea').first().fill('Revisado')
  await expect.poll(() => drafts.at(-1)?.segments[0].text).toBe('Revisado')
  expect(drafts.at(-1)).toMatchObject({title:'Exemplo', patient:'P-003', draft_id:drafts[0].draft_id})
  await expect(status).toContainText('Rascunho salvo no Recall')
  await save.click()
  await expect(page.getByRole('status')).toContainText('Conversa salva')
  expect(await wouldWarn()).toBeFalsy()
  await expect(status).toBeEmpty()
  expect(saved).toEqual(drafts.at(-1)?.segments)
  expect(saved).toEqual(Array.from({ length:12 }, (_, i) => ({
    speaker: i % 2 ? 'Microfone' : 'Áudio da aba',
    start_ms: Math.floor(i / 2) * 12000,
    end_ms: Math.min(61000, Math.floor(i / 2) * 12000 + 12000),
    text: i ? 'Trecho ' + (i + 1) : 'Revisado',
  })))
})
