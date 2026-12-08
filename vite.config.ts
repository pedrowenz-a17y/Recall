import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  root: 'apps/desktop',
  optimizeDeps: { include: ['@farscrl/hunspell-wasm'] },
  worker: { format: 'es' },
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: { '/api': { target: 'http://127.0.0.1:47641', changeOrigin: false } },
  },
})
