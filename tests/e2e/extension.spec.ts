import { chromium, expect, test } from '@playwright/test'
import { resolve } from 'node:path'

type Reply = { ok?: boolean; error?: string; capture?: { conversation_id: string; count: number } }
test('a extensão envia legendas autorizadas de uma página de teste ao cofre', async ({ request }) => {
  test.skip(process.env.RECALL_TEST_EXTENSION !== '1', 'Requer um Chromium que permita carregar extensões sem compactação.')
  const folder = resolve('apps/browser-extension/dist')
  const context = await chromium.launchPersistentContext('', {
    channel: process.env.RECALL_CHROMIUM ? undefined : 'chromium',
    executablePath: process.env.RECALL_CHROMIUM || undefined,
    ignoreDefaultArgs: ['--disable-extensions'],
    args: [`--disable-extensions-except=${folder}`, `--load-extension=${folder}`],
  })
  const api = '/api/call'
  const post = (data: Record<string, unknown>) => request.post(api, { data })
  try {
    await expect((await post({ op: 'demo' })).ok()).toBeTruthy()
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker', { timeout: 7000 })
    const extensionId = new URL(worker.url()).hostname
    const binding = await post({ op: 'pair', extension_id: extensionId })
    expect(binding.ok()).toBeTruthy()
    const { token } = await binding.json()
    const meeting = await context.newPage()
    const meetingUrl = 'https://meet.google.com/abc-defg-hij'
    await meeting.route(meetingUrl, route => route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><title>Fixture do Meet</title><main><div role="region" aria-label="Legendas"></div></main>',
    }))
    await meeting.goto(meetingUrl, { waitUntil: 'load' })
    const popup = await context.newPage()
    await popup.goto(`chrome-extension://${extensionId}/popup.html`)
    await popup.locator('#token').fill(token)
    await popup.getByRole('button', { name: 'Parear com Recall' }).click()
    await expect(popup.getByText('Recall conectado', { exact: true })).toBeVisible()
    const tab = await worker.evaluate(async url => (await chrome.tabs.query({ url }))[0].id!, meetingUrl)
    const send = (kind: string, extra: Record<string, unknown> = {}) => popup.evaluate(
      args => chrome.runtime.sendMessage(args) as Promise<Reply>, { kind, tab, ...extra },
    )
    const refused = await send('start', { authorized: false })
    expect(refused.ok).toBe(false)
    const started = await send('start', { authorized: true })
    expect(started.ok, started.error).toBe(true)
    const id = started.capture?.conversation_id
    expect(id).toBeTruthy()
    await meeting.evaluate(() => {
      const row = document.createElement('div')
      row.setAttribute('data-caption-segment', '')
      const author = document.createElement('span')
      author.setAttribute('data-caption-speaker', '')
      author.textContent = 'Pessoa fictícia'
      const caption = document.createElement('span')
      caption.setAttribute('data-caption-text', '')
      caption.textContent = 'A reunião fictícia começou.'
      row.append(author, caption)
      document.querySelector('[aria-label="Legendas"]')?.append(row)
    })
    const fetchConversation = async () => (await post({ op: 'get', id })).json()
    await expect.poll(async () => (await fetchConversation()).segments[0]?.text).toBe('A reunião fictícia começou.')
    await meeting.locator('[data-caption-text]').evaluate(node => { node.textContent = 'A reunião fictícia começou. O teste continua.' })
    await expect.poll(async () => (await fetchConversation()).segments[0]?.text).toContain('O teste continua.')
    expect((await fetchConversation()).segments).toHaveLength(1)
    expect((await send('pause')).ok).toBe(true)
    await meeting.locator('[data-caption-text]').evaluate(node => { node.textContent = 'Trecho excluído durante a pausa.' })
    expect((await send('finish')).ok).toBe(true)
    const stored = await fetchConversation()
    expect(stored.segments[0].text).toContain('O teste continua.')
    expect(stored.capture_state).toBe('finished')
  } finally {
    await context.close()
    await post({ op: 'lock' })
  }
})
