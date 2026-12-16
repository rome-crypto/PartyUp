import type { Position } from '../../shared/profileOptions'

export type Player = {
  id: string
  nickname: string
  age?: number | null
  likedYou?: boolean
  steamUrl?: string
  hasMicrophone?: boolean | null
  mmr: number | null
  positions: Position[]
  region: string
  language: string
  bio: string
  avatarUrl?: string | null
  avatarPosition?: string
}

const demoPlayers: Player[] = [
  {
    id: 'mira',
    hasMicrophone: true,
    nickname: 'MiraBloom',
    likedYou: true,
    steamUrl: 'https://steamcommunity.com/id/partyup-demo-mirabloom/',
    mmr: 3450,
    positions: ['Поддержка', 'Полная поддержка'],
    region: 'СНГ',
    language: 'Русский',
    bio: 'Играю по вечерам. Люблю сейвить команду и драться за Рошана под смоками.',
    avatarPosition: 'left top',
  },
  {
    id: 'iron',
    hasMicrophone: false,
    nickname: 'IronLane',
    steamUrl: 'https://steamcommunity.com/id/partyup-demo-ironlane/',
    mmr: 4080,
    positions: ['Оффлейн', 'Поддержка'],
    region: 'Европа',
    language: 'Английский',
    bio: 'Ищу постоянную пати для рейтинга. Могу инициировать и вести командные драки.',
    avatarPosition: 'center top',
  },
  {
    id: 'ember',
    hasMicrophone: true,
    nickname: 'EmberEcho',
    likedYou: true,
    steamUrl: 'https://steamcommunity.com/id/partyup-demo-emberecho/',
    mmr: 2960,
    positions: ['Мид', 'Керри'],
    region: 'СНГ',
    language: 'Русский',
    bio: 'Чаще всего на миду. Ищу игроков, которые дают инфу и готовы обсуждать ошибки.',
    avatarPosition: 'right top',
  },
  {
    id: 'mint',
    hasMicrophone: null,
    nickname: 'MintWard',
    steamUrl: 'https://steamcommunity.com/id/partyup-demo-mintward/',
    mmr: 3220,
    positions: ['Полная поддержка'],
    region: 'Европа',
    language: 'Английский',
    bio: 'Люблю играть через вижен. Обычно свободна по выходным.',
    avatarPosition: 'left bottom',
  },
  {
    id: 'river',
    hasMicrophone: false,
    nickname: 'RiverRune',
    likedYou: true,
    steamUrl: 'https://steamcommunity.com/id/partyup-demo-riverrune/',
    mmr: 4430,
    positions: ['Мид', 'Оффлейн'],
    region: 'Юго-Восточная Азия',
    language: 'Английский',
    bio: 'Люблю активную игру и ранние перемещения. Ищу пати на несколько игр подряд.',
    avatarPosition: 'center bottom',
  },
  {
    id: 'north',
    hasMicrophone: true,
    nickname: 'NorthStar',
    steamUrl: 'https://steamcommunity.com/id/partyup-demo-northstar/',
    mmr: 2650,
    positions: ['Керри'],
    region: 'СНГ',
    language: 'Русский',
    bio: 'Ищу саппорта на линию. Обычно играю после учёбы, есть микрофон.',
    avatarPosition: 'right bottom',
  },
]

export const players = demoPlayers.filter((player) => player.steamUrl)
