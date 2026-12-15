export const steamProfileLink = /^https:\/\/steamcommunity\.com\/(id\/[\w-]{1,32}|profiles\/\d{17})\/?(?:[?#][^\s]*)?$/i
export const steamProfileError = 'Вставь ссылку на профиль Steam, которая начинается с https://steamcommunity.com/id/ или https://steamcommunity.com/profiles/. Максимум 32 символа в идентификаторе.'

export function steamLink(id: string | null) {
  if (!id) return ''
  const path = /^\d{17}$/.test(id) ? 'profiles' : 'id'
  return 'https://steamcommunity.com/' + path + '/' + id
}
