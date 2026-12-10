import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './tests/saas', workers: 1, timeout: 45000,
  use: { baseURL: 'http://127.0.0.1:4178', launchOptions: {executablePath: process.env.RECALL_CHROMIUM || undefined} },
  webServer: { command:'node tests/saas/server.mjs', url:'http://127.0.0.1:4178' },
})
