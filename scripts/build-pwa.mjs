// Generate an allowlist from this release. Account data and Firebase endpoints never enter Cache Storage.
import { createHash } from 'node:crypto'
import { readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
const dist = 'apps/auth/dist'
const files = ['/index.html', '/manifest.webmanifest']
for (const folder of ['assets', 'icons']) {
  for (const name of await readdir(join(dist, folder))) {
    // Load WebGPU only on demand. Avoid a large runtime download on every PWA install.
    if (/^(voxtral\.worker-|ort-wasm-)/.test(name)) continue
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
