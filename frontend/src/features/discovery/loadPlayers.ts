import { apiRequest } from '../../shared/api/client'
import { positions } from '../../shared/profileOptions'
import { steamLink } from '../../shared/steamProfile'
import { roleCodes } from '../profile/profile'
import type { Profile } from '../profile/profile'
import type { Player } from './players'

type PublicProfile = Omit<Profile, 'steam_id' | 'preferences'> & { id: string }
type Likes = { incoming: { items: PublicProfile[] }; outgoing: { items: PublicProfile[] } }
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

export async function loadPlayers(token: string) {
  const [profiles, likes, matches] = await Promise.all([
    apiRequest<PublicProfile[]>('/discovery?limit=100', { token }),
    apiRequest<Likes>('/matches/likes?limit=100', { token }),
    apiRequest<Match[]>('/matches', { token }),
  ])
  if (!profiles || !likes || !matches) throw new Error('Не удалось загрузить игроков.')

  const players = profiles.map(toPlayer)
  const incoming = likes.incoming.items.map(toPlayer)
  const outgoing = likes.outgoing.items.map(toPlayer)
  // Партнёр может выключить поиск или не попасть под текущие фильтры.
  const partners: Player[] = []
  for (const match of matches) {
    const id = match.partner_profile_id
    let player = players.find((item) => item.id === id)
    if (!player) {
      const profile = await apiRequest<PublicProfile>('/profiles/' + id, { token })
      if (!profile) continue
      player = toPlayer(profile)
    }
    partners.push({ ...player, steamUrl: steamLink(match.partner_steam_id) })
  }
  return { players, incoming, outgoing, partners }
}
