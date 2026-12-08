import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests/e2e',
  webServer: {
    command: 'python tests/e2e/serve-extension.py',
    url: 'http://127.0.0.1:4174/audio.html',
  },
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:5173',
    launchOptions: {
      executablePath: process.env.RECALL_CHROMIUM || undefined,
    },
  },
})
