// Run after npm run build:auth and mistral apps init my-app --caps deployment/apps.
import { access, cp, mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const template = fileURLToPath(new URL('.', import.meta.url))
const root = resolve(template, '../..')
if (!process.argv[2]) throw Error('Informe a pasta recém-criada pelo mistral apps init.')
const target = resolve(process.argv[2])
const manifest = JSON.parse(await readFile(resolve(target, 'mistral.json'), 'utf8'))
if (manifest.kind !== 'app' || manifest.modules?.length !== 0) {
  throw Error('Use um projeto novo sem módulos para preservar o aplicativo existente.')
}
const hosting = JSON.parse(await readFile(resolve(root, 'firebase.json'), 'utf8')).hosting
const source = resolve(root, hosting.public)
await access(resolve(source, 'sw.js'))
const moduleDir = resolve(target, 'apps/web')
await mkdir(resolve(target, 'apps'), {recursive:true})
await mkdir(moduleDir)
await cp(resolve(template, 'apps/web'), moduleDir, { recursive:true })
await cp(source, resolve(moduleDir, 'public'), {recursive:true})
const headers = hosting.headers.find(rule => rule.source === '**').headers
await writeFile(resolve(moduleDir, 'headers.json'), JSON.stringify(headers, null, 2))
const { modules } = JSON.parse(await readFile(resolve(template, 'mistral.json'), 'utf8'))
await writeFile(resolve(target, 'mistral.json'), JSON.stringify({...manifest, modules}, null, 2) + '\n')
