import { ApiError, apiRequest } from '../../shared/api/client'
import { positions } from '../../shared/profileOptions'
import { steamLink } from '../../shared/steamProfile'
import { roleCodes } from '../profile/profile'
import type { Profile } from '../profile/profile'
import type { Player } from './players'

type PublicProfile = Omit<Profile, 'steam_id' | 'preferences'> & { id: string }
type LikePage = { items: PublicProfile[]; total: number }
type Likes = { incoming: LikePage; outgoing: LikePage }
type Match = { partner_profile_id: string; partner_steam_id: string | null }

function toPlayer(profile: PublicProfile): Player {
  return {
    id: profile.id,
    nickname: profile.nickname,
    age: profile.age,
    avatarUrl: profile.avatar_url,
    mmr: profile.mmr,
    hasMicrophone: profile.has_microphone,
    positions: positions.filter((position) => profile.preferred_roles.some((role) => role.code === roleCodes[position])),
    region: profile.region || 'Регион не указан',
    language: profile.language || 'Язык не указан',
    bio: profile.bio || '',
  }
}

async function loadLikes(token: string) {
  const incoming: Player[] = []
  const outgoing: Player[] = []
  const limit = 100
  let offset = 0

  // Сервер возвращает обе страницы за один запрос. Списки могут быть разной длины.
  while (true) {
    const page = await apiRequest<Likes>(`/matches/likes?limit=${limit}&offset=${offset}`, { token })
    if (!page) throw new Error('Не удалось загрузить лайки.')
    incoming.push(...page.incoming.items.map(toPlayer))
    outgoing.push(...page.outgoing.items.map(toPlayer))
    offset += limit
    if (offset >= page.incoming.total && offset >= page.outgoing.total) break
  }
  return { incoming, outgoing }
}

export async function loadConnections(token: string) {
  const [likes, matches] = await Promise.all([
    loadLikes(token),
    apiRequest<Match[]>('/matches', { token }),
  ])
  if (!matches) throw new Error('Не удалось загрузить мэтчи.')

  // Мэтч остаётся доступен, даже если партнёр выключил поиск.
  const partners: Player[] = []
  for (const match of matches) {
    try {
      const profile = await apiRequest<PublicProfile>('/profiles/' + match.partner_profile_id, { token })
      if (profile) partners.push({ ...toPlayer(profile), steamUrl: steamLink(match.partner_steam_id) })
    } catch (error) {
      // Между запросами партнёр мог заблокировать игрока или удалить анкету.
      if (error instanceof ApiError && error.status === 404) continue
      throw error
    }
  }
  return { ...likes, partners }
}

export const pageSize = 12
export const initialSearch = {
  nickname: '', role: '', region: '', language: '', microphone: '', minMmr: '', maxMmr: '', sort: '', page: 1,
}

export async function loadDiscovery(token: string, search: typeof initialSearch, isActive: () => boolean) {
  const params = new URLSearchParams()
  if (search.nickname.trim()) params.set('nickname', search.nickname.trim())
  if (search.role) params.set('role', search.role)
  if (search.region) params.set('region', search.region)
  if (search.language) params.set('language', search.language)
  if (search.minMmr) params.set('mmr_min', search.minMmr)
  if (search.maxMmr) params.set('mmr_max', search.maxMmr)
  params.set('sort', search.sort === 'low' ? 'mmr_asc' : search.sort === 'high' ? 'mmr_desc' : 'recent')
  // До поддержки фильтра в API (#54) набираем страницу из нескольких порций.
  if (search.microphone) {
    const start = (search.page - 1) * pageSize
    const players: Player[] = []
    let skipped = 0
    params.set('limit', '100')
    for (let offset = 0; isActive(); offset += 100) {
      params.set('offset', String(offset))
      const batch = await apiRequest<PublicProfile[]>('/discovery?' + params, { token })
      if (!batch) throw new Error('Не удалось загрузить игроков.')
      for (const profile of batch) {
        if (profile.has_microphone !== (search.microphone === 'yes')) continue
        if (skipped < start) {
          skipped++
          continue
        }
        if (players.length === pageSize) return { players, hasNext: true }
        players.push(toPlayer(profile))
      }
      if (batch.length < 100) break
    }
    return { players, hasNext: false }
  }

  // API не возвращает общее число анкет. Лишняя запись показывает, есть ли следующая страница.
  params.set('limit', String(pageSize + 1))
  params.set('offset', String((search.page - 1) * pageSize))

  const profiles = await apiRequest<PublicProfile[]>('/discovery?' + params, { token })
  if (!profiles) throw new Error('Не удалось загрузить игроков.')
  return { players: profiles.slice(0, pageSize).map(toPlayer), hasNext: profiles.length > pageSize }
}
