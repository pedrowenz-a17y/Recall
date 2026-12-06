import { build } from 'esbuild'
import { cp, mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const extension = new URL('../apps/browser-extension/', import.meta.url)
const out = new URL('dist/', extension)
await mkdir(out, { recursive: true })
await cp(new URL('public/', extension), out, { recursive: true })
await cp(new URL('../desktop/src-tauri/icons/icon.png', extension), new URL('icon.png', out))
const font = new URL('../node_modules/@fontsource/dm-serif-text/', import.meta.url)
await cp(new URL('files/dm-serif-text-latin-400-normal.woff2', font), new URL('dm-serif-text.woff2', out))
await cp(new URL('LICENSE', font), new URL('LICENSE-font.txt', out))
for (const entry of ['background', 'content', 'popup', 'audio']) {
  await build({
    entryPoints: [fileURLToPath(new URL(`src/${entry}.ts`, extension))],
    outfile: fileURLToPath(new URL(`${entry}.js`, out)),
    bundle: true,
    format: ['audio', 'popup'].includes(entry) ? 'esm' : 'iife',
    target: 'chrome120',
    legalComments: 'eof',
  })
}
