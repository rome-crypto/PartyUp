export type Player = {
  id: string
  nickname: string
  likedYou?: boolean
  steamUrl?: string
  medal: string
  mmr: number
  positions: string[]
  region: string
  language: string
  bio: string
  avatarStyle: string
}

const demoPlayers: Player[] = [
  {
    id: 'mira',
    nickname: 'MiraBloom',
    likedYou: true,
    steamUrl: 'https://steamcommunity.com/id/partyup-demo-mirabloom/',
    medal: 'Legend IV',
    mmr: 3450,
    positions: ['Поддержка', 'Полная поддержка'],
    region: 'СНГ',
    language: 'Русский',
    bio: 'Играю по вечерам. Люблю сейвить команду и драться за Рошана под смоками.',
    avatarStyle: 'bg-violet-950 text-violet-200',
  },
  {
    id: 'iron',
    nickname: 'IronLane',
    steamUrl: 'https://steamcommunity.com/id/partyup-demo-ironlane/',
    medal: 'Ancient II',
    mmr: 4080,
    positions: ['Оффлейн', 'Поддержка'],
    region: 'Европа',
    language: 'Английский',
    bio: 'Ищу постоянную пати для рейтинга. Могу инициировать и вести командные драки.',
    avatarStyle: 'bg-amber-950 text-amber-200',
  },
  {
    id: 'ember',
    nickname: 'EmberEcho',
    likedYou: true,
    steamUrl: 'https://steamcommunity.com/id/partyup-demo-emberecho/',
    medal: 'Archon V',
    mmr: 2960,
    positions: ['Мид', 'Керри'],
    region: 'СНГ',
    language: 'Русский',
    bio: 'Чаще всего на миду. Ищу игроков, которые дают инфу и готовы обсуждать ошибки.',
    avatarStyle: 'bg-rose-950 text-rose-200',
  },
  {
    id: 'mint',
    nickname: 'MintWard',
    steamUrl: 'https://steamcommunity.com/id/partyup-demo-mintward/',
    medal: 'Legend II',
    mmr: 3220,
    positions: ['Полная поддержка'],
    region: 'Европа',
    language: 'Английский',
    bio: 'Люблю играть через вижен. Обычно свободна по выходным.',
    avatarStyle: 'bg-emerald-950 text-emerald-200',
  },
  {
    id: 'river',
    nickname: 'RiverRune',
    likedYou: true,
    steamUrl: 'https://steamcommunity.com/id/partyup-demo-riverrune/',
    medal: 'Ancient IV',
    mmr: 4430,
    positions: ['Мид', 'Оффлейн'],
    region: 'Юго-Восточная Азия',
    language: 'Английский',
    bio: 'Люблю активную игру и ранние перемещения. Ищу пати на несколько игр подряд.',
    avatarStyle: 'bg-sky-950 text-sky-200',
  },
  {
    id: 'north',
    nickname: 'NorthStar',
    steamUrl: 'https://steamcommunity.com/id/partyup-demo-northstar/',
    medal: 'Archon III',
    mmr: 2650,
    positions: ['Керри'],
    region: 'СНГ',
    language: 'Русский',
    bio: 'Ищу саппорта на линию. Обычно играю после учёбы, есть микрофон.',
    avatarStyle: 'bg-teal-950 text-teal-200',
  },
]

export const players = demoPlayers.filter((player) => player.steamUrl)
