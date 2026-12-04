import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  root: 'apps/demo',
  base: './',
  plugins: [react(), {
    name: 'inter-license',
    generateBundle() {
      const source = readFileSync(new URL('./apps/desktop/public/licenses/inter-OFL.txt', import.meta.url), 'utf8')
      this.emitFile({ type: 'asset', fileName: 'licenses/inter-OFL.txt', source })
    },
  }],
  build: { assetsInlineLimit: Infinity },
})
