import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const player = {
  id: 'partner', nickname: 'ОченьДлинныйНикнеймБезПробелов1234567890',
  mmr: 12345, age: 24, region: 'Юго-Восточная Азия', language: 'Английский',
  has_microphone: true, is_searching: true, preferred_roles: [{ code: 'hard_support' }],
  bio: 'Ищу команду для рейтинговых игр',
}

// Одни и те же данные для всех размеров окна и браузеров.
const responses = {
  'auth/login': { access_token: 'test', expires_in: 3600 },
  'accounts/me': { role: 'admin' },
  'profiles/me': { ...player, id: 'me', nickname: 'Мой профиль', steam_id: 'test' },
  'profiles/partner': player,
  discovery: [player],
  matches: [{ partner_profile_id: player.id, partner_steam_id: 'partner' }],
  'matches/likes': { incoming: { items: [], total: 0 }, outgoing: { items: [], total: 0 } },
  'reports/mine': [], blocks: [],
  'admin/reports': [{
    id: 'one', reported_nickname: player.nickname, reporter_nickname: 'Игрок',
    created_at: '2026-01-01', reason: 'Проверка жалобы', reported_steam_id: 'partner',
  }],
}

async function checkScreen(page, screen) {
  await page.evaluate(() => document.fonts.ready)
  const overflow = await page.evaluate(() => {
    const elements = document.querySelectorAll('html, dialog[open], h1, h2, h3, button, .player-card, .panel, .banner')
    return [...elements].filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.tagName + '.' + el.className)
  })
  expect.soft(overflow, screen + ' — переполнение').toEqual([])
  const scan = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  const issues = scan.violations.map(rule => [rule.id, rule.nodes.map(node => node.target.join(' '))])
  expect.soft(issues, screen + ' — доступность').toEqual([])
}

async function keyboardDialog(page, trigger) {
  await trigger.focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(dialog.locator(':focus')).toHaveCount(1)
  await checkScreen(page, 'Диалог')
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect.soft(trigger).toBeFocused()
}

for (const width of [320, 768, 1440]) {
  test('Клавиатура и вёрстка при ширине ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 320 ? 640 : 900 })
    await page.route('**/api/v1/**', route => {
      const key = new URL(route.request().url()).pathname.slice('/api/v1/'.length)
      return route.fulfill({ json: responses[key] })
    })
    await page.goto('/')
    await page.locator('[name=email]').waitFor()
    const button = name => page.getByRole('button', { name })
    await page.keyboard.press('Tab')
    await expect(page.locator('[name=email]')).toBeFocused()
    await expect(page.locator('[name=email]')).toHaveCSS('outline-style', 'solid')
    await checkScreen(page, 'Вход')
    await button(/Нет аккаунта/).click()
    await checkScreen(page, 'Регистрация')
    await button(/Уже есть аккаунт/).click()
    await page.locator('[name=email]').fill('user@example.com')
    await page.keyboard.press('Tab')
    await expect(page.locator('[name=password]')).toBeFocused()
    await page.keyboard.type('example-password')
    await page.keyboard.press('Enter')
    await expect(button('Мои жалобы')).toBeVisible()
    await checkScreen(page, 'Анкета')
    await keyboardDialog(page, button('Удалить аккаунт'))
    await button('Модерация').click()
    await expect(button('Ответить и закрыть')).toBeVisible()
    await checkScreen(page, 'Модерация')
    await button('Поиск').focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('article')).toBeVisible()
    await checkScreen(page, 'Поиск')
    await keyboardDialog(page, button(/Пожаловаться/))
    await button(/Лайки и мэтчи/).click()
    await expect(page.getByRole('link', { name: /Steam/ })).toBeVisible()
    await checkScreen(page, 'Мэтчи')
    await keyboardDialog(page, button(/Снять лайк/))
  })
}

test('Микрофон, страницы и старые настройки поиска', async ({ page }) => {
  const profiles = Array.from({ length: 115 }, (_, i) => ({
    ...player, id: String(i), nickname: 'Игрок ' + i,
    has_microphone: i === 0 ? null : i >= 102,
  }))
  const profile = { ...responses['profiles/me'], is_searching: false, preferences: { mmr_max: 0, mic_required: false } }
  await page.route('**/api/v1/**', route => {
    const request = route.request()
    const url = new URL(request.url())
    const key = url.pathname.slice('/api/v1/'.length)
    if (key === 'discovery') {
      const offset = Number(url.searchParams.get('offset'))
      const limit = Number(url.searchParams.get('limit'))
      const mic = url.searchParams.get('has_microphone')
      const filtered = profiles.filter(item => mic === 'all' || String(item.has_microphone) === mic)
      return route.fulfill({ json: filtered.slice(offset, offset + limit) })
    }
    if (key === 'profiles/me') {
      if (request.method() === 'PUT') Object.assign(profile, request.postDataJSON())
      return route.fulfill({ json: profile })
    }
    return route.fulfill({ json: responses[key] })
  })
  await page.goto('/')
  await page.locator('[name=email]').fill('user@example.com')
  await page.locator('[name=password]').fill('example-password')
  await page.locator('[name=password]').press('Enter')
  const button = name => page.getByRole('button', { name, exact: true })
  await button('Мои жалобы').waitFor()
  await button('Поиск').click()
  await expect(page.getByText(/Сохранены старые настройки/)).toBeVisible()
  await button('Моя анкета').click()
  await expect(page.getByLabel('Ищу тиммейтов')).toHaveCount(0)
  await page.locator('[name=bio]').fill('Новое описание')
  await button('Сохранить анкету').click()
  await expect(page.getByText('Анкета сохранена.')).toBeVisible()
  expect(profile.is_searching).toBe(false)
  expect(profile.preferences.mmr_max).toBe(0)
  await page.getByLabel('Сбросить старые настройки поиска').check()
  await button('Сохранить анкету').click()
  await expect(page.getByText('Анкета сохранена.')).toBeVisible()
  expect(profile.preferences.mmr_max).toBeNull()
  await button('Поиск').click()
  await expect(page.getByText(/Сохранены старые настройки/)).toHaveCount(0)
  const mic = page.getByRole('combobox', { name: 'Микрофон' })
  const names = page.locator('article h3')
  await mic.selectOption({ label: 'С микрофоном' })
  await expect(names.first()).toHaveText('Игрок 102')
  await expect(names).toHaveCount(12)
  const next = page.waitForRequest('**/discovery?*')
  await button('Далее').click()
  const params = new URL((await next).url()).searchParams
  expect(params.get('has_microphone')).toBe('true')
  expect(params.get('offset')).toBe('12')
  expect(params.get('limit')).toBe('25')
  await expect(names).toHaveText(['Игрок 114'])
  await expect(button('Далее')).toBeDisabled()
  await expect(button('Страница 3')).toHaveCount(0)
  await mic.selectOption({ label: 'Без микрофона' })
  await expect(names.first()).toHaveText('Игрок 1')
  await button('Страница 3').click()
  await expect(names.first()).toHaveText('Игрок 25')
  await expect(button('Страница 3')).toHaveAttribute('aria-current', 'page')
  await button('Страница 5').click()
  await expect(names.first()).toHaveText('Игрок 49')
  await page.setViewportSize({ width: 320, height: 640 })
  await checkScreen(page, 'Номера страниц')
  await button('Страница 1').click()
  await expect(names.first()).toHaveText('Игрок 1')
  await expect(mic).toHaveValue('false')
  await expect(button('Назад')).toBeDisabled()
  await button('Сбросить фильтры').click()
  await expect(names.first()).toHaveText('Игрок 0')

  profile.preferences = { mic_required: true }
  await page.reload()
  await button('Мои жалобы').waitFor()
  await button('Поиск').click()
  await expect(mic).toHaveValue('true')
  await expect(names.first()).toHaveText('Игрок 102')
  await mic.selectOption('false')
  await expect(names.first()).toHaveText('Игрок 1')
  await mic.selectOption('all')
  await expect(names.first()).toHaveText('Игрок 0')
})
