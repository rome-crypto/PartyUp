import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

function player() {
  const name = 'Test' + crypto.randomUUID().slice(0, 12)
  return {
    name,
    email: name + '@example.com',
    password: crypto.randomUUID(),
    steam: 'https://steamcommunity.com/id/' + name,
  }
}

function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true })
}

function card(page: Page, name: string) {
  return page.getByRole('article').filter({ hasText: name })
}

async function register(page: Page, user: ReturnType<typeof player>) {
  await page.goto('/')
  await button(page, 'Нет аккаунта? Зарегистрироваться').click()
  await page.locator('[name=email]').fill(user.email)
  await page.locator('[name=password]').fill(user.password)
  await page.locator('[name=confirmPassword]').fill(user.password)
  await page.locator('[name=birthDate]').fill('2000-01-01')
  await page.locator('[name=terms]').check()
  await page.locator('[name=steamUrl]').fill(user.steam)
  await button(page, 'Зарегистрироваться').click()

  await createProfile(page, user)
}

async function createProfile(page: Page, user: ReturnType<typeof player>) {
  await page.locator('[name=nickname]').fill(user.name)
  await page.locator('[name=region]').selectOption('СНГ')
  await page.locator('[name=language]').selectOption('Русский')
  await expect(page.getByText('Кого ищу')).toHaveCount(0)
  const mmr = page.locator('[name=mmr]')
  await mmr.fill('15001')
  await expect(page.locator('[name=mmr]:invalid')).toHaveCount(1)
  await mmr.fill('15000')
  await page.getByLabel('Мид', { exact: true }).check()
  await expect(page.locator('[name=steamUrl]')).toHaveValue(user.steam)
  await button(page, 'Создать анкету').click()
  await expect(page.getByText('Анкета сохранена.')).toBeVisible()

  await page.reload()
  await expect(page.locator('[name=nickname]')).toHaveValue(user.name)
  await expect(page.locator('[name=mmr]')).toHaveValue('15000')
  await expect(page.locator('[name=age], [name=birthDate]')).toHaveCount(0)
}

async function findPlayer(page: Page, name: string) {
  await button(page, 'Поиск').click()
  const maxMmr = page.getByLabel('Максимальный MMR')
  await maxMmr.fill('15001')
  await expect(page.getByText('MMR не может превышать 15 000.')).toBeVisible()
  await maxMmr.fill('15000')
  const search = page.waitForResponse((response) => {
    const url = new URL(response.url())
    return url.pathname.endsWith('/discovery') && url.searchParams.get('nickname') === name
  })
  await page.getByLabel('Никнейм').fill(name)
  const response = await search
  expect(response.status()).toBe(200)
  const [profile] = await response.json()
  expect(profile).not.toHaveProperty('birth_date')
  await expect(card(page, name)).toContainText('Возраст · ' + profile.age)
  await expect(page.getByRole('article')).toHaveCount(1)
  await expect(card(page, name)).toBeVisible()
  await expect(page.locator('a[href*="steamcommunity.com"]')).toHaveCount(0)
}

async function openLikes(page: Page) {
  await page.getByRole('button', { name: 'Лайки и мэтчи' }).click()
  await expect(page.getByRole('region', { name: 'Мэтчи', exact: true })).toBeVisible()
}

test('Два игрока находят друг друга и управляют доступом к Steam', async ({ page, browser }) => {
  const first = player()
  const second = player()
  const other = await browser.newPage({ viewport: { width: 375, height: 812 } })

  await test.step('Регистрация и восстановление анкет', async () => {
    await register(page, first)
    await register(other, second)
  })

  await test.step('Занятый Steam ID не заменяет профиль игрока', async () => {
    await page.locator('[name=steamUrl]').fill(second.steam)
    await button(page, 'Сохранить анкету').click()
    await expect(page.getByRole('alert')).toContainText('Steam ID уже привязан')
    await page.reload()
    await expect(page.locator('[name=steamUrl]')).toHaveValue(first.steam)
  })

  await test.step('Обычный игрок не может открыть очередь жалоб', async () => {
    await expect(button(page, 'Модерация')).toHaveCount(0)
    const token = await page.evaluate(() => JSON.parse(sessionStorage.getItem('partyup.session')!).token)
    const response = await page.request.get('http://127.0.0.1:18029/api/v1/admin/reports', {
      headers: { Authorization: 'Bearer ' + token },
    })
    expect(response.status()).toBe(403)
  })

  await test.step('До взаимного лайка ссылки нет у обоих игроков', async () => {
    await findPlayer(page, second.name)
    const microphone = page.getByLabel('Микрофон', { exact: true })
    await microphone.selectOption('true')
    await expect(page.getByText('По этим фильтрам никого не нашли.')).toBeVisible()
    await microphone.selectOption('false')
    await expect(card(page, second.name)).toBeVisible()
    await microphone.selectOption('all')
    await button(page, 'Поставить лайк — ' + second.name).click()
    await button(page, 'Снять лайк — ' + second.name).click()
    await expect(button(page, 'Поставить лайк — ' + second.name)).toBeEnabled()
    await button(page, 'Поставить лайк — ' + second.name).click()
    await expect(button(page, 'Снять лайк — ' + second.name)).toBeEnabled()
    await openLikes(page)
    await expect(card(page, second.name)).toBeVisible()
    await expect(page.locator('a[href*="steamcommunity.com"]')).toHaveCount(0)
    await openLikes(other)
    await expect(card(other, first.name)).toBeVisible()
    await expect(other.locator('a[href*="steamcommunity.com"]')).toHaveCount(0)
  })

  await test.step('После мэтча Steam доступен только в разделе мэтчей', async () => {
    await button(other, 'Поставить лайк — ' + first.name).click()
    await expect(card(other, first.name).getByRole('link')).toHaveAttribute('href', first.steam)
    await page.reload()
    await openLikes(page)
    await expect(card(page, second.name).getByRole('link')).toHaveAttribute('href', second.steam)
    await findPlayer(page, second.name)
  })

  await test.step('Отмена и ошибки снятия лайка сохраняют мэтч', async () => {
    await button(page, 'Снять лайк — ' + second.name).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toContainText('Вы оба перестанете видеть ссылки')
    await button(page, 'Отмена').click()
    await openLikes(page)
    await expect(card(page, second.name).getByRole('link')).toHaveAttribute('href', second.steam)

    await button(page, 'Снять лайк — ' + second.name).click()
    for (const status of [403, 429]) {
      await page.route('**/matches/likes/*', (route) => route.fulfill({ status, json: {} }), { times: 1 })
      await button(page, 'Снять лайк').click()
      await expect(dialog.getByRole('alert')).toContainText(status === 403 ? 'Доступ запрещён' : 'Слишком много запросов')
      await expect(card(page, second.name).locator('a')).toHaveAttribute('href', second.steam)
    }
    await button(page, 'Отмена').click()
  })

  await test.step('Разрыв мэтча скрывает Steam и сохраняет встречный лайк', async () => {
    await button(other, 'Снять лайк — ' + first.name).click()
    await button(other, 'Снять лайк').click()
    const incoming = other.getByRole('region', { name: 'Лайки тебе' })
    await expect(incoming).toContainText(first.name)
    await expect(other.locator('a[href*="steamcommunity.com"]')).toHaveCount(0)
    await page.reload()
    await openLikes(page)
    await expect(page.getByRole('region', { name: 'Лайкнутые тобой' })).toContainText(second.name)
    await expect(page.locator('a[href*="steamcommunity.com"]')).toHaveCount(0)

    // Восстанавливаем мэтч и проверяем устаревшую карточку исходящего лайка.
    await button(other, 'Поставить лайк — ' + first.name).click()
    await expect(card(other, first.name).getByRole('link')).toHaveAttribute('href', first.steam)
    await button(page, 'Снять лайк — ' + second.name).click()
    await button(page, 'Отмена').click()
    await findPlayer(page, second.name)
  })

  await test.step('Жалоба остаётся после перезагрузки', async () => {
    const reason = 'Проверка жалобы на ' + second.name
    await card(page, second.name).getByRole('button', { name: /Пожаловаться/ }).click()
    await page.getByLabel('Игрок указал чужой Steam ID').check()
    await page.getByPlaceholder('Опиши, что произошло').fill(reason)
    await button(page, 'Отправить жалобу').click()
    await button(page, 'Готово').click()
    await page.reload()
    await button(page, 'Мои жалобы').click()
    await expect(page.getByRole('dialog')).toContainText('Чужой Steam ID. ' + reason)
    await button(page, 'Закрыть').click()
  })

  await test.step('Блокировка скрывает совпадение и ссылку у обоих', async () => {
    await openLikes(page)
    await card(page, second.name).getByRole('button', { name: /Пожаловаться/ }).click()
    await expect(page.getByText('Жалоба на рассмотрении')).toBeVisible()
    await expect(button(page, 'Отправить жалобу')).toHaveCount(0)
    await button(page, 'Заблокировать игрока').click()
    await expect(page.getByText('Пока нет взаимных лайков.')).toBeVisible()
    await page.reload()
    for (const tab of [page, other]) {
      await openLikes(tab)
      await expect(tab.getByText('Пока нет взаимных лайков.')).toBeVisible()
      await expect(tab.getByRole('article')).toHaveCount(0)
      await expect(tab.locator('a[href*="steamcommunity.com"]')).toHaveCount(0)
    }
  })

  await other.close()
  await checkSession(page, first)
})

async function checkSession(page: Page, user: ReturnType<typeof player>) {
  let attempts = 0
  const statuses: number[] = []
  page.on('request', (request) => {
    if (request.url().endsWith('/auth/login') && request.method() === 'POST') attempts++
  })
  page.on('response', (response) => {
    if (response.url().endsWith('/auth/login') && response.request().method() === 'POST') {
      statuses.push(response.status())
    }
  })

  async function login(email: string, password: string) {
    await page.locator('[name=email]').fill(email)
    await page.locator('[name=password]').fill(password)
    await button(page, 'Войти').click()
  }

  await test.step('Выход отзывает токен', async () => {
    const token = await page.evaluate(() => JSON.parse(sessionStorage.getItem('partyup.session')!).token)
    const logout = page.waitForResponse((response) => response.url().endsWith('/auth/logout'))
    await button(page, 'Выйти').click()
    const response = await logout
    expect(response.status()).toBe(204)
    const profile = await page.request.get(response.url().replace('/auth/logout', '/profiles/me'), {
      headers: { Authorization: 'Bearer ' + token },
    })
    expect(profile.status()).toBe(401)
    await page.reload()
    await expect(button(page, 'Войти')).toBeVisible()
  })

  await test.step('422 и неверный пароль не вызывают повторов', async () => {
    await login('invalid@local', user.password)
    await expect(page.getByRole('alert')).toHaveText('Проверь заполненные поля.')
    await login(user.email, 'wrong-password')
    await expect(page.getByRole('alert')).toHaveText('Неверная почта или пароль.')
    expect(statuses).toEqual([422, 401])
  })

  await test.step('После proof_required повторяем вход ровно один раз', async () => {
    const challenge = page.waitForResponse((r) => r.url().endsWith('/auth/login') && r.status() === 403)
    await login(user.email, user.password)
    const response = await challenge
    const body = await response.json()
    expect(body.detail.code).toBe('proof_required')
    await expect(page.locator('[name=nickname]')).toHaveValue(user.name)
    expect(statuses).toEqual([422, 401, 403, 200])
  })

  await test.step('Истечение сессии и ограничение попыток входа', async () => {
    // Переводим часы браузера, не меняя время на сервере.
    await page.clock.install()
    await page.reload()
    await expect(page.locator('[name=nickname]')).toHaveValue(user.name)
    await page.clock.fastForward('01:00:01')
    await expect(page.getByText('Сессия истекла. Войди снова.')).toBeVisible()
    await login(user.email, user.password)
    await expect(page.getByRole('alert')).toContainText('Слишком много попыток.')
    await page.clock.fastForward('01:01')
    expect(attempts).toBe(5)
    expect(statuses).toEqual([422, 401, 403, 200, 429])
  })
}

test('Регистрация с 18 лет, удаление и повторная регистрация', async ({ page }) => {
  const user = player()
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Moscow' })
  const birthday = new Date(today + 'T00:00:00Z')
  // Для 29 февраля берём последнюю дату февраля в нужном году.
  const month = birthday.getUTCMonth()
  birthday.setUTCFullYear(birthday.getUTCFullYear() - 18)
  if (birthday.getUTCMonth() !== month) birthday.setUTCDate(0)
  const adult = birthday.toISOString().slice(0, 10)
  birthday.setUTCDate(birthday.getUTCDate() + 1)
  const minor = birthday.toISOString().slice(0, 10)

  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/')
  await button(page, 'Нет аккаунта? Зарегистрироваться').click()
  await page.locator('[name=email]').fill(user.email)
  await page.locator('[name=password]').fill(user.password)
  await page.locator('[name=confirmPassword]').fill(user.password)
  await page.locator('[name=steamUrl]').fill(user.steam)
  await page.locator('[name=birthDate]').fill(minor)
  const registerButton = button(page, 'Зарегистрироваться')
  const consent = page.locator('[name=terms]')
  await registerButton.click()
  expect(await consent.evaluate((input: HTMLInputElement) => input.validity.valueMissing)).toBe(true)
  const popup = page.waitForEvent('popup')
  await page.getByRole('link', { name: /соглашение/ }).click()
  const terms = await popup
  await expect(terms.getByRole('heading', { level: 1 })).toHaveText('Пользовательское соглашение')
  await terms.close()
  await consent.check()
  await registerButton.click()
  await expect(page.getByRole('alert')).toContainText('с 18')
  await page.locator('[name=birthDate]').fill(adult)
  const password = page.locator('[name=password]')
  await password.fill(user.password.slice(0, 14))
  await registerButton.click()
  expect(await password.evaluate((input: HTMLInputElement) => input.validity.tooShort)).toBe(true)
  await password.fill(user.password)
  await registerButton.click()
  await createProfile(page, user)
  await expect(page.getByText('18', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)

  await button(page, 'Удалить аккаунт').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Текущий пароль').fill('wrong-password')
  await button(page, 'Удалить навсегда').click()
  await expect(dialog.getByRole('alert')).toContainText('Неверный')
  await dialog.getByLabel('Текущий пароль').fill(user.password)
  await button(page, 'Удалить навсегда').click()
  await expect(page.getByRole('status')).toContainText('Аккаунт удалён')
  await register(page, user)
})
