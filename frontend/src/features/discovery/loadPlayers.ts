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

export async function loadPlayers(token: string, cachedPlayers?: Player[]) {
  const [players, likes, matches] = await Promise.all([
    cachedPlayers ?? loadDiscovery(token),
    loadLikes(token),
    apiRequest<Match[]>('/matches', { token }),
  ])
  if (!matches) throw new Error('Не удалось загрузить мэтчи.')

  // Партнёр может выключить поиск или не попасть под текущие фильтры.
  const partners: Player[] = []
  for (const match of matches) {
    const id = match.partner_profile_id
    let player = players.find((item) => item.id === id)
    if (!player) {
      try {
        const profile = await apiRequest<PublicProfile>('/profiles/' + id, { token })
        if (!profile) continue
        player = toPlayer(profile)
      } catch (error) {
        // Между запросами партнёр мог заблокировать игрока или удалить анкету.
        if (error instanceof ApiError && error.status === 404) continue
        throw error
      }
    }
    partners.push({ ...player, steamUrl: steamLink(match.partner_steam_id) })
  }
  return { players, ...likes, partners }
}

async function loadDiscovery(token: string) {
  const profiles = await apiRequest<PublicProfile[]>('/discovery?limit=100', { token })
  if (!profiles) throw new Error('Не удалось загрузить игроков.')
  return profiles.map(toPlayer)
}
