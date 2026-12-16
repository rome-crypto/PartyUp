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
