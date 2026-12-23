import { expect, test } from '@playwright/test'

test('manifesto, instalação opcional, largura móvel e abertura offline', async ({ page, context, request }) => {
  await page.setViewportSize({width: 375, height: 812})
  await page.goto('/perfil')
  await expect(page.getByRole('heading', {name:'Entre no Recall'})).toBeVisible()
  const manifest = await (await request.get('/manifest.webmanifest')).json()
  expect(manifest.display).toBe('standalone')
  expect(manifest.start_url).toBe('/app')
  expect(manifest.id).toBe('/')
  for (const icon of manifest.icons) {
    const content = await (await request.get(icon.src)).body()
    expect(content.readUInt32BE(16) + 'x' + content.readUInt32BE(20)).toBe(icon.sizes)
  }
  await page.getByRole('button',{name:'Instalar aplicativo'}).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('button',{name:'Agora não'}).click()
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBeTruthy()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy()
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByText(/Sem conexão\. Login e sincronização indisponíveis/)).toBeVisible()
  await page.goto('/app')
  await expect(page.getByRole('heading',{name:'Entre no Recall'})).toBeVisible()
  await expect(page.locator('.landing')).toHaveCount(0)
  const entries = await page.evaluate(async () => {
    const urls: string[] = []
    for (const name of await caches.keys()) for (const r of await (await caches.open(name)).keys()) urls.push(new URL(r.url).pathname)
    return urls
  })
  await page.goto('/#recursos')
  const player=page.locator('.listen audio')
  await expect.poll(()=>player.evaluate((a:HTMLAudioElement)=>a.duration)).toBeCloseTo(8.8,0)
  await page.locator('.spoken').last().click()
  expect(await player.evaluate((a:HTMLAudioElement)=>a.currentTime)).toBeCloseTo(5.76,2)
  await player.evaluate((a:HTMLAudioElement)=>{void a.play()})
  await expect.poll(()=>player.evaluate((a:HTMLAudioElement)=>a.currentTime)).toBeGreaterThan(5.86)
  await player.evaluate((a:HTMLAudioElement)=>a.pause())
  expect(await player.evaluate(async(a:HTMLAudioElement)=>{
    const res=await fetch(a.src,{headers:{Range:'bytes=64-127'}})
    return [res.status,(await res.arrayBuffer()).byteLength]
  })).toEqual([206,64])
  expect(entries.length).toBeGreaterThan(5)
  expect(entries.every(p => /^\/(?:index\.html$|manifest\.webmanifest$|icons\/|assets\/)/.test(p))).toBeTruthy()
})

test('atualização espera a pessoa concluir o formulário', async ({page, request}) => {
  await page.goto('/?signin=methods')
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBeTruthy()
  await page.getByRole('button',{name:'Entrar com e-mail e senha'}).click()
  await page.getByLabel('E-mail', {exact:true}).fill('exemplo@example.invalid')
  await request.post('/__test_release')
  await page.evaluate(async () => { await (await navigator.serviceWorker.ready).update() })
  await expect(page.getByText('Nova versão disponível')).toBeVisible()
  await page.getByRole('button',{name:'Atualizar agora'}).click()
  await expect(page.getByLabel('E-mail',{exact:true})).toHaveValue('exemplo@example.invalid')
  await expect(page.getByText(/Conclua a edição/)).toBeVisible()
  await page.getByRole('button',{name:'Voltar para entrar'}).click()
  await page.getByRole('button',{name:'Atualizar agora'}).click()
  await expect(page.getByText('Nova versão disponível')).toHaveCount(0)
})
test('orienta instalação manual no iPhone e reconhece standalone', async ({ browser, baseURL }) => {
  const ctx = await browser.newContext({baseURL, userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1'})
  try {
    const p = await ctx.newPage()
    await p.goto('/')
    await p.getByRole('button',{name:'Instalar aplicativo'}).click()
    await expect(p.getByText(/No Safari, toque em Compartilhar/)).toBeVisible()
    await ctx.addInitScript(() => Object.defineProperty(navigator,'standalone',{value:true}))
    await p.reload()
    await expect(p.getByRole('heading',{name:'Entre no Recall'})).toBeVisible()
    await expect(p.getByRole('button',{name:'Instalar aplicativo'})).toHaveCount(0)
  } finally { await ctx.close() }
})
test('aciona o prompt disponível somente após clique explícito', async ({page}) => {
  await page.goto('/?signin=methods')
  await page.getByRole('heading',{name:'Entre no Recall'}).waitFor()
  await page.evaluate(() => {
    const e = Object.assign(new Event('beforeinstallprompt',{cancelable:true}), {
      prompt: async () => { document.body.dataset.installCalled = 'yes' },
      userChoice: Promise.resolve({outcome:'dismissed'}),
    })
    dispatchEvent(e)
  })
  await page.getByRole('button',{name:'Instalar aplicativo'}).click()
  await expect(page.locator('body')).not.toHaveAttribute('data-install-called','yes')
  await page.getByRole('dialog').getByRole('button',{name:'Instalar aplicativo'}).click()
  await expect(page.locator('body')).toHaveAttribute('data-install-called','yes')
  await expect(page.getByText(/Instalação cancelada/)).toBeVisible()
})

test('abertura sonora no aplicativo instalado, nova tentativa por toque e preferência desligada', async ({page})=>{
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'standalone',{value:true})
    let attempts = 0
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      if (!attempts++) return Promise.reject(new DOMException('Autoplay', 'NotAllowedError'))
      this.addEventListener('ended',()=>{document.body.dataset.chime='ended'})
      return play.call(this)
    }
  })
  await page.goto('/')
  const button = page.getByRole('button',{name:'Entrar com som'})
  await expect(button).toBeVisible()
  await expect(page.getByRole('heading',{name:'Entre no Recall'})).toHaveCount(0)
  await button.click()
  await expect(page.getByRole('heading',{name:'Entre no Recall'})).toBeVisible()
  await expect(page.locator('body')).toHaveAttribute('data-chime','ended')
  await page.getByRole('button',{name:'Configurações'}).click()
  await page.getByRole('button',{name:'Animações'}).click()
  await page.getByLabel('Animação de abertura').uncheck()
  await page.reload()
  await expect(page.getByRole('heading',{name:'Entre no Recall'})).toBeVisible({timeout:2000})
  await expect(page.locator('.opening')).toHaveCount(0)
})

test('configurações no login sem demonstração',async ({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.setViewportSize({width:320,height:640})
  await page.goto('/?signin=methods')
  await expect(page.getByText(/Explorar demonstração/)).toHaveCount(0)
  await page.getByRole('button',{name:'Configurações'}).click()
  const panel=page.getByRole('dialog')
  for (const name of ['Perfil','Sobre','Termos de uso','Privacidade e LGPD','Animações','Leitura']) {
    await panel.getByRole('button',{name,exact:true}).click()
    await expect(panel.getByRole('heading',{name,exact:true})).toBeVisible()
    expect(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBeTruthy()
  }
  await panel.getByRole('switch').first().click()
  await page.reload()
  await page.getByRole('button',{name:'Configurações'}).click()
  await expect(panel.getByRole('switch').first()).toBeChecked()
  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()
})

test('aviso de privacidade usa somente o contato configurado pelo responsável',async({page})=>{
  await page.route('**/privacidade.json',route=>route.fulfill({json:{responsavel:'Equipe fictícia',contato:'teste@example.invalid'}}))
  await page.goto('/?signin=methods')
  await page.getByRole('button',{name:'Configurações'}).click()
  await page.getByRole('button',{name:'Privacidade e LGPD'}).click()
  await expect(page.getByText('Equipe fictícia')).toBeVisible()
  await expect(page.getByRole('link',{name:/Contato de privacidade/})).toHaveAttribute('href','mailto:teste@example.invalid')
})

test('página pública abre direto, apresenta formatos, PDF e acesso ao aplicativo', async ({page})=>{
  await page.addInitScript(() => {
    const observer = new MutationObserver(() => {
      if (document.querySelector('[aria-label="Abertura do Recall"]')) {
        document.documentElement.dataset.introWasShown = 'true'
      }
    })
    observer.observe(document, {subtree:true,childList:true})
  })
  await page.setViewportSize({width:360,height:740})
  await page.goto('/')
  await expect(page.getByRole('heading',{name:/Sua voz/})).toBeVisible()
  await expect(page.locator('.sign-in')).toHaveCount(0)
  await expect(page.getByText(/Testar sem conta|Entre como visitante/)).toHaveCount(0)
  const footer = page.getByRole('contentinfo')
  await expect(footer.getByText('@cloudconnectweb', { exact: true })).toBeVisible()
  for (const [name, href] of [
    ['Cloud Connect', 'https://cloudconnectweb.com.br/'],
    ['@cloudconnectweb no Instagram', 'https://www.instagram.com/cloudconnectweb/'],
    ['Pedro Wenz no GitHub', 'https://github.com/pedrowenz-a17y'],
  ]) {
    const link = footer.getByRole('link', { name })
    await expect(link).toBeVisible()
    await expect(link).toHaveAttribute('href', href)
    await expect(link).toHaveAttribute('target', '_blank')
    await expect(link).toHaveAttribute('rel', /noreferrer/)
  }
  await page.getByRole('link',{name:'Ver exemplo'}).click()
  await expect(page).toHaveURL(/#recursos$/)
  await expect(page.locator('html')).not.toHaveAttribute('data-intro-was-shown','true')
  await page.getByRole('button',{name:'Resumo'}).click()
  await page.getByRole('button',{name:/Júlia revisa/}).click()
  const demo=page.locator('.listen audio')
  await expect.poll(()=>demo.evaluate((a:HTMLAudioElement)=>a.duration)).toBeCloseTo(8.8,0)
  await expect(page.locator('.listen small')).toHaveText('Voz sintética · ElevenLabs')
  expect(new URL(await demo.evaluate((a:HTMLAudioElement)=>a.currentSrc)).origin).toBe(new URL(page.url()).origin)
  expect(await demo.evaluate((a:HTMLAudioElement)=>a.paused)).toBe(true)
  await expect(page.locator('[data-mark=true]')).toContainText('00:03')
  expect(await demo.evaluate((a:HTMLAudioElement)=>a.currentTime)).toBeCloseTo(2.80,2)
  await page.getByRole('button',{name:'Mapa mental'}).click()
  await page.getByRole('button',{name:'Teste de microfones'}).click()
  await expect(page.locator('[data-mark=true]')).toContainText('00:06')
  await page.locator('.spoken').first().click()
  await expect.poll(()=>demo.evaluate((a:HTMLAudioElement)=>a.readyState)).toBeGreaterThanOrEqual(3)
  await demo.evaluate((a:HTMLAudioElement)=>{void a.play()})
  await expect.poll(()=>demo.evaluate((a:HTMLAudioElement)=>a.currentTime)).toBeGreaterThan(.1)
  await expect(page.locator('.spoken[aria-current=true]')).toContainText('primeiro episódio')
  await expect(page.locator('.spoken[aria-current=true]')).toContainText('A Júlia',{timeout:5000})
  await expect(page.locator('.spoken[aria-current=true]')).toContainText('O Pedro',{timeout:5000})
  await expect.poll(()=>demo.evaluate((a:HTMLAudioElement)=>a.ended)).toBe(true)
  await expect(page.locator('.spoken[aria-current=true]')).toHaveCount(0)
  await page.getByRole('button',{name:'Relatório'}).click()
  const download=page.waitForEvent('download')
  await page.getByRole('button',{name:'Baixar PDF de exemplo'}).click()
  const pdf=await download
  expect(pdf.suggestedFilename()).toMatch(/\.pdf$/)
  expect(await pdf.failure()).toBeNull()
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy()
  await page.getByRole('link',{name:'Criar conta'}).click()
  await expect(page).toHaveURL(/\/app\?signin=register$/)
  await expect(page.getByLabel('Confirme a senha')).toBeVisible()
  await page.goto('/')
  await page.getByRole('link',{name:'Entrar'}).click()
  await expect(page).toHaveURL(/\/app$/)
  await expect(page.getByRole('heading',{name:'Entre no Recall'})).toBeVisible()
})

test('rodapé navega nos formatos e nas informações sem iniciar autenticação', async ({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto('/')
  const footer = page.getByRole('contentinfo')
  for (const name of ['Resumo','Relatório','Mapa mental','Transcrição']) {
    await footer.getByRole('link',{name,exact:true}).click()
    await expect(page.getByRole('button',{name,exact:true})).toHaveAttribute('aria-pressed','true')
  }
  for (const name of ['Termos de uso','Animações','Privacidade e LGPD','Sobre o Recall']) {
    await footer.getByRole('button',{name,exact:true}).click()
    await expect(page.getByRole('dialog').getByRole('heading',{name:name.replace(' o Recall',''),exact:true})).toBeVisible()
    await page.keyboard.press('Escape')
  }
  await expect(page.locator('.sign-in,.opening')).toHaveCount(0)
})
test('menu móvel e movimento reduzido funcionam com teclado e sem WebGL', async ({page})=>{
  await page.setViewportSize({width:390,height:844})
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype,'getContext',{value:function(type:string,...args:unknown[]){
      return type.includes('webgl') ? null : Reflect.apply(original,this,[type,...args])
    }})
  })
  await page.goto('/')
  const toggle=page.getByRole('button',{name:'Abrir menu'})
  await toggle.focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link',{name:'Como funciona',exact:true})).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(toggle).toBeFocused()
  await expect(page.locator('.voice-form')).toBeVisible()
  await expect.poll(()=>page.locator('canvas').evaluate((c:HTMLCanvasElement)=>c.width)).toBe(390)
  const frame=()=>page.locator('canvas').evaluate((c:HTMLCanvasElement)=>c.toDataURL())
  const before=await frame()
  await page.mouse.move(270,550)
  await page.mouse.wheel(0,200)
  await expect.poll(()=>page.evaluate(()=>scrollY)).toBeGreaterThan(0)
  await expect(page.locator('.cover-track')).not.toHaveAttribute('data-pin','')
  expect(await page.locator('.public-bar').evaluate(el=>el.getBoundingClientRect().top)).toBeLessThan(0)
  expect(await frame()).toEqual(before)
  await expect(page.locator('.wave-quote')).toHaveCSS('clip-path','inset(0px 50%)')
})

for (const viewport of [{width:1184,height:935},{width:390,height:844},{width:844,height:390}]) {
  test(`a fita abre antes de a página descer e fecha na volta (${viewport.width}px)`, async ({page})=>{
    await page.setViewportSize(viewport)
    await page.emulateMedia({reducedMotion:'no-preference'})
    await page.goto('/')
    const track=page.locator('.cover-track')
    await expect(track).toHaveAttribute('data-pin','')
    await page.evaluate(()=>document.fonts.ready)
    const distance=await track.evaluate(el=>el.getBoundingClientRect().height-el.firstElementChild!.getBoundingClientRect().height)
    expect(distance).toBeGreaterThan(0)
    const seek=(fraction:number)=>page.evaluate(top=>window.scrollTo({top,behavior:'instant'}),fraction*distance)
    const top=(selector:string)=>page.locator(selector).evaluate(el=>el.getBoundingClientRect().top)
    const reveal=()=>page.locator('.sound-stage').evaluate(el=>Number(getComputedStyle(el).getPropertyValue('--reveal')))
    const waveTop=await top('.sound-stage')
    await seek(.4)
    await expect.poll(reveal).toBeGreaterThan(.2)
    expect(await reveal()).toBeLessThan(.8)
    expect(await top('.sound-stage')).toBeCloseTo(waveTop,0)
    await seek(.94)
    await expect.poll(reveal).toBe(1)
    expect(await top('.public-bar')).toBeCloseTo(0,0)
    expect(await top('#recursos')).toBeGreaterThanOrEqual(viewport.height)
    await seek(1.2)
    expect(await top('.public-bar')).toBeLessThan(0)
    expect(await top('#recursos')).toBeLessThan(viewport.height)
    expect(await reveal()).toBe(1)
    await seek(0)
    await expect.poll(reveal).toBe(0)
    expect(await top('.sound-stage')).toBeCloseTo(waveTop,0)
  })
}

test('tutorial público tem etapas acessíveis, dados estruturados e versão sem JavaScript', async ({page, request}) => {
  await page.setViewportSize({width:360,height:740})
  await page.goto('/')
  await page.getByRole('button',{name:'Abrir menu'}).click()
  await page.getByRole('link',{name:'Tutorial',exact:true}).click()
  await expect(page).toHaveURL(/tutorial\.html$/)
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href','https://recall-806ea.web.app/tutorial.html')
  const schema = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!)
  expect(schema.step).toHaveLength(5)
  for (const step of schema.step) {
    await expect(page.getByRole('heading',{name:step.name})).toBeVisible()
    await expect(page.locator('.lesson-demo b svg')).toHaveCSS('width','18px')
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy()
    if (step!==schema.step.at(-1)) await page.getByRole('button',{name:'Próximo'}).click()
  }
  await page.getByRole('button',{name:'Anterior'}).click()
  await expect(page.getByText('Guarde a conversa')).toBeVisible()
  const html=await (await request.get('/tutorial.html')).text()
  for (const step of schema.step) expect(html).toContain('<h2>'+step.name+'</h2>')
  await expect(page.locator('.lesson-actions a')).toHaveCount(0)
  await page.getByRole('button',{name:'Próximo'}).click()
  await expect(page.locator('.lesson-actions a')).toHaveAttribute('href','/app')
})
