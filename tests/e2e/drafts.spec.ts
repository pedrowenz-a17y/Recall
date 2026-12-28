import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('recall:tour:auto:v1', 'off'))
  await page.emulateMedia({ reducedMotion: 'reduce' })
})

test('recupera a versão atual no Início e só descarta após confirmação', async ({ page }) => {
  const first = { id: 'd1', title: 'Consulta fictícia', segment_count: 1, revision: 1, updated_at: 1_800_000_000 }
  const second = { ...first, id: 'd2', title: 'Exemplo sem uso' }
  let drafts = [first, second]
  const conversation = { ...first, origin: 'import', created_at: first.updated_at, tags: [], patient: '' }
  const actions: unknown[] = []
  await page.route('**/api/call', route => {
    const body = route.request().postDataJSON()
    switch (body.op) {
      case 'status': return route.fulfill({ json: { unlocked: true, demo: false, exists: true } })
      case 'settings': return route.fulfill({ json: { paired: true } })
      case 'audio_drafts': return route.fulfill({ json: drafts })
      case 'recover_audio_draft':
      case 'discard_audio_draft':
        actions.push(body)
        drafts = drafts.filter(d => d.id !== body.id)
        return route.fulfill({ json: body.op === 'recover_audio_draft' ? body.id : null })
      case 'list': return route.fulfill({ json: drafts.includes(first) ? [] : [conversation] })
      case 'get': return route.fulfill({ json: {
        conversation, messages: [], notes: '', summaries: [], pending_followups: 0,
        segments: [{ id: 's1', speaker: 'Pessoa', text: 'Frase fictícia de teste.', revision: 1, marked: false }],
      } })
      default: return route.fulfill({ json: [] })
    }
  })
  await page.goto('/')
  const list = page.getByRole('region', { name: 'Rascunhos de consulta' })
  const dialog = page.getByRole('dialog')
  const recover = list.getByRole('button', { name: 'Recuperar' }).first()
  await recover.click()
  await expect(dialog).toContainText('conclua por lá')
  first.revision++
  first.segment_count++
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(dialog).toContainText('O rascunho mudou')
  await expect(dialog.getByRole('button', { name: 'Salvar como conversa' })).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Voltar à lista' }).click()
  await expect(list).toContainText('2 trechos')
  await recover.click()
  await dialog.getByRole('button', { name: 'Salvar como conversa' }).click()
  await expect(page.getByRole('tab', { name: 'Transcrição' })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('tabpanel')).toContainText('Frase fictícia de teste.')
  await page.getByRole('button', { name: 'Voltar ao início' }).click()
  await expect(list).toBeVisible()
  await expect(list).not.toContainText(first.title)
  const discard = list.getByRole('button', { name: 'Descartar Exemplo sem uso' })
  await discard.click()
  await dialog.getByRole('button', { name: 'Cancelar' }).click()
  await expect(discard).toBeVisible()
  expect(actions).toEqual([{ op: 'recover_audio_draft', id: first.id, revision: 2 }])
  await discard.click()
  await dialog.getByRole('button', { name: 'Descartar rascunho' }).click()
  await expect(list).toHaveCount(0)
  expect(actions[1]).toEqual({ op: 'discard_audio_draft', id: second.id, revision: 1 })
})

test('não consulta rascunhos em sessão temporária', async ({ page }) => {
  let requested = false
  await page.route('**/api/call', route => {
    const { op } = route.request().postDataJSON()
    if (op === 'audio_drafts') requested = true
    return route.fulfill({ json: op === 'status' ? { unlocked: true, demo: true, guest: true } : [] })
  })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Conversas recentes' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Rascunhos de consulta' })).toHaveCount(0)
  expect(requested).toBe(false)
})
