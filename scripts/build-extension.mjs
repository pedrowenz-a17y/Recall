import { build } from 'esbuild'
import { cp, mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const extension = new URL('../apps/browser-extension/', import.meta.url)
const out = new URL('dist/', extension)
await mkdir(out, { recursive: true })
await cp(new URL('public/', extension), out, { recursive: true })
await cp(new URL('../desktop/src-tauri/icons/icon.png', extension), new URL('icon.png', out))
for (const entry of ['background', 'content', 'popup']) {
  await build({
    entryPoints: [fileURLToPath(new URL(`src/${entry}.ts`, extension))],
    outfile: fileURLToPath(new URL(`${entry}.js`, out)),
    bundle: true,
    format: entry === 'popup' ? 'esm' : 'iife',
    target: 'chrome120',
    legalComments: 'eof',
  })
}
