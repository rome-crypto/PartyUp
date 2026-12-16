import { execFileSync } from 'node:child_process'
import { test, expect } from '@playwright/test'

const api = 'http://127.0.0.1:18029/api/v1'

async function createPlayer(request) {
  const name = crypto.randomUUID().slice(0, 12)
  const registration = await request.post(api + '/auth/register', {
    data: {
      email: name + '@example.com', password: crypto.randomUUID(),
      birth_date: '2000-01-01', terms_version: '1.0', terms_accepted: true,
    },
  })
  expect(registration.status()).toBe(201)
  const { access_token, expires_in } = await registration.json()
  const session = { token: access_token, expiresAt: Date.now() + expires_in * 1000 }
  const headers = { Authorization: 'Bearer ' + session.token }
  const profile = await request.post(api + '/profiles/me', {
    headers, data: { nickname: name, steam_id: name },
  })
  expect(profile.status()).toBe(201)
  return { headers, session, name, id: (await profile.json()).id }
}

test('Администратор рассматривает жалобы и снимает временную блокировку', async ({ page, request, browser }) => {
  const author = await createPlayer(request)
  const target = await createPlayer(request)
  const email = crypto.randomUUID() + '@example.com'
  const password = crypto.randomUUID()
  await page.goto('/')
  await page.getByText('Нет аккаунта? Зарегистрироваться').click()
  await page.locator('[name=email]').fill(email)
  await page.locator('[name=password]').fill(password)
  await page.locator('[name=confirmPassword]').fill(password)
  await page.locator('[name=birthDate]').fill('2000-01-01')
  await page.locator('[name=terms]').check()
  await page.locator('[name=steamUrl]').fill('https://steamcommunity.com/id/test-admin')
  await page.getByRole('button', { name: 'Зарегистрироваться', exact: true }).click()
  await expect(page.locator('[name=nickname]')).toBeVisible()

  // Роль вручную назначается только новому аккаунту в локальной тестовой базе.
  execFileSync('python', ['-c', `
import asyncio, asyncpg, os, sys
async def promote():
    db = await asyncpg.connect(host='127.0.0.1', port=55429, user='partyup',
                               password=os.environ['E2E_DB_PASSWORD'], database='partyup_e2e')
    result = await db.execute("UPDATE users SET role='admin' WHERE email=$1", sys.argv[1])
    await db.close()
    assert result == 'UPDATE 1'
asyncio.run(promote())
`, email])

  const complaint = { headers: author.headers, data: { profile_id: target.id, reason: 'Чужой Steam ID' } }
  expect((await request.post(api + '/reports', complaint)).status()).toBe(201)
  expect((await request.post(api + '/reports', complaint)).status()).toBe(409)
  await page.reload()
  const item = page.getByRole('listitem').filter({ hasText: target.name })

  // Сначала дожидаемся новой очереди, чтобы не принять старую страницу за результат.
  async function loadQueue(buttonName) {
    const response = page.waitForResponse((r) => r.url().startsWith(api + '/admin/reports?'))
    await page.getByRole('button', { name: buttonName }).click()
    const result = await response
    expect(result.status()).toBe(200)
    return result.json()
  }

  async function findComplaint(buttonName) {
    let reports = await loadQueue(buttonName)
    while (!reports.slice(0, 10).some((report) => report.reported_profile_id === target.id)) {
      expect(reports.length).toBeGreaterThan(10)
      reports = await loadQueue('Далее')
    }
    await expect(item).toBeVisible()
  }

  await findComplaint('Модерация')
  const submit = item.getByRole('button', { name: 'Ответить и закрыть' })
  await item.getByText('Отклонить').click()
  await expect(submit).toBeDisabled()
  await item.getByRole('textbox').fill('Недостаточно сведений')
  await submit.click()
  await expect(item).toHaveCount(0)
  const history = await request.get(api + '/reports/mine', { headers: author.headers })
  expect((await history.json())[0]).toMatchObject({ status: 'rejected', reply: 'Недостаточно сведений' })

  expect((await request.post(api + '/reports', complaint)).status()).toBe(201)
  await page.setViewportSize({ width: 375, height: 812 })
  await findComplaint('Обновить')
  await item.getByText('Подтвердить и заблокировать').click()
  await item.getByRole('textbox').fill('Нарушение подтверждено после проверки')
  await item.getByRole('spinbutton').fill('24')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await submit.click()
  await expect(page.getByText('Жалоба закрыта.', { exact: false })).toBeVisible()
  const search = () => request.get(api + '/discovery', { headers: target.headers })
  expect((await search()).status()).toBe(403)
  const authorPage = await browser.newPage()
  await authorPage.addInitScript((session) => {
    sessionStorage.setItem('partyup.session', JSON.stringify(session))
  }, author.session)
  await authorPage.goto('/')
  await authorPage.getByRole('button', { name: 'Мои жалобы' }).click()
  const historyDialog = authorPage.getByRole('dialog')
  await expect(historyDialog).toContainText('Недостаточно сведений')
  await expect(historyDialog).toContainText('Нарушение подтверждено после проверки')
  await authorPage.close()

  await page.getByRole('button', { name: 'Блокировки' }).click()
  await item.getByRole('button', { name: 'Снять блокировку' }).click()
  await expect(page.getByText('Блокировка снята.')).toBeVisible()
  expect((await search()).status()).toBe(200)
})
