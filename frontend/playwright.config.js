import { defineConfig } from '@playwright/test'
import { randomBytes } from 'node:crypto'

const password = process.env.E2E_DB_PASSWORD
if (!password) throw new Error('Задай E2E_DB_PASSWORD по инструкции в e2e/README.md.')

const site = 'http://127.0.0.1:5188'
const api = 'http://127.0.0.1:18029/api/v1'
const browser = process.env.E2E_BROWSER || 'chromium'
const browsers = {
  chromium: { browserName: 'chromium' },
  chrome: { browserName: 'chromium', channel: 'chrome' },
  firefox: { browserName: 'firefox' },
  msedge: { browserName: 'chromium', channel: 'msedge' },
}
if (!Object.hasOwn(browsers, browser)) throw new Error(`Неизвестный браузер: ${browser}`)

export default defineConfig({
  testDir: './e2e',
  timeout: 90_000,
  expect: { timeout: 10_000 },
  workers: 1,
  retries: 0,
  use: { baseURL: site, ...browsers[browser] },
  webServer: [
    {
      cwd: '../backend',
      command: 'python -m alembic upgrade head && python -m uvicorn app.main:app --host 127.0.0.1 --port 18029',
      url: api + '/health',
      env: {
        DATABASE_URL: `postgresql+asyncpg://partyup:${encodeURIComponent(password)}@127.0.0.1:55429/partyup_e2e`,
        JWT_SECRET_KEY: randomBytes(32).toString('hex'),
        FRONTEND_URL: site,
        // Один неверный пароль включает проверку. Четвёртый запрос с валидной формой получает 429.
        LIMITS__CHALLENGE: '1',
        LIMITS__LOGIN: '3',
        LIMITS__REGISTRATION: '10',
        ACCESS_TOKEN_MINUTES: '60',
      },
    },
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 5188 --strictPort',
      url: site,
      env: { VITE_API_URL: api },
    },
  ],
})
