// Generate an allowlist from this release. Account data and Firebase endpoints never enter Cache Storage.
import { createHash } from 'node:crypto'
import { readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
const dist = 'apps/auth/dist'
// Pre-render the guide for crawlers and browsers without JavaScript.
const {webLessons} = await import('../apps/shared/lessons.ts')
const guideUrl = 'https://recall-806ea.web.app/tutorial.html'
const title = 'Tutorial do Recall | Como transcrever e salvar uma reunião'
const description = 'Aprenda a capturar áudio, revisar e salvar sua primeira conversa e exportar um relatório em PDF ou Word.'
const schema = {
  '@context':'https://schema.org', '@type':'HowTo', name:title, description, url:guideUrl, inLanguage:'pt-BR',
  step:webLessons.map(({title,body,tip})=>({'@type':'HowToStep',name:title,text:body+' '+tip}))
}
const escape = text => text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const steps = webLessons.map(({title,body,tip})=>`<section><h2>${escape(title)}</h2><p>${escape(body)}</p><p>${escape(tip)}</p></section>`).join('')
const guide = (await readFile(join(dist,'index.html'),'utf8'))
  .replace(/<title>.*?<\/title>/, `<title>${title}</title>`)
  .replace(/(<(?:link rel="canonical" href|meta property="og:url" content)=")[^"]+"/g, `$1${guideUrl}"`)
  .replace(/(meta (?:name|property)="(?:twitter:|og:)?description" content=")[^"]+"/g, `$1${description}"`)
  .replace(/(meta (?:name|property)="(?:twitter|og):title" content=")[^"]+"/g, `$1${title}"`)
  .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, `<script type="application/ld+json">${JSON.stringify(schema).replaceAll('<','\\u003c')}</script>`)
  .replace(/<noscript>[\s\S]*?<\/noscript>/, '')
  .replace('<div id="root"></div>', `<div id="root"><main class="lesson-page"><a href="/">Recall</a><h1>Sua primeira transcrição</h1>${steps}<a href="/app">Abrir o Recall</a></main></div>`)
await writeFile(join(dist,'tutorial.html'),guide)
const files = ['/index.html', '/manifest.webmanifest']
for (const folder of ['assets', 'icons']) {
  for (const name of await readdir(join(dist, folder))) {
    // Load WebGPU only on demand. Avoid a large runtime download on every PWA install.
    if (/^(parakeet\.worker-|voxtral\.worker-|ort-wasm-)/.test(name)) continue
    files.push('/' + folder + '/' + name)
  }
}
const template = await readFile('apps/auth/service-worker.js', 'utf8')
const hash = createHash('sha256').update(template)
const integrity = {}
for (const file of files.sort()) {
  const bytes = await readFile(join(dist, file))
  hash.update(file).update(bytes)
  integrity[file] = 'sha256-' + createHash('sha256').update(bytes).digest('base64')
}
await writeFile(join(dist, 'sw.js'), template.replace('BUILD_FILES', JSON.stringify(integrity))
  .replace('BUILD_VERSION', JSON.stringify(hash.digest('hex').slice(0, 20))))
