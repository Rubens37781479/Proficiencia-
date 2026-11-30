import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  workers: 1,
  timeout: 60000,
  use: {
    baseURL: process.env.PROFICIENCIA_TEST_URL ?? 'http://127.0.0.1:5173',
    channel: process.env.PROFICIENCIA_BROWSER_CHANNEL || undefined,
    reducedMotion: 'reduce',
  },
})
