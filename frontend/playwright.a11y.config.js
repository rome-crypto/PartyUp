import { defineConfig } from '@playwright/test'

const site = 'http://127.0.0.1:5189'

export default defineConfig({
  testDir: './accessibility',
  workers: 2,
  timeout: 120_000,
  use: { baseURL: site, actionTimeout: 10000, locale: 'ru-RU' },
  projects: [
    { name: 'Chrome', use: { channel: 'chrome' } },
    { name: 'Edge', use: { channel: 'msedge' } },
    { name: 'Firefox', use: { browserName: 'firefox' } },
  ],
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 5189 --strictPort',
    url: site,
    env: { VITE_API_URL: site + '/api/v1' },
  },
})
