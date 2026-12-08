export const positions = ['Керри', 'Мид', 'Оффлейн', 'Поддержка', 'Полная поддержка'] as const
export const regions = ['Европа', 'СНГ', 'Юго-Восточная Азия'] as const
export const languages = ['Русский', 'Английский'] as const

export type Player = {
  id: string
  nickname: string
  medal: string
  mmr: number
  positions: readonly (typeof positions)[number][]
  region: (typeof regions)[number]
  language: (typeof languages)[number]
  bio: string
  avatarStyle: string
}

export const players: readonly Player[] = [
  {
    id: 'mira',
    nickname: 'MiraBloom',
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
    medal: 'Archon III',
    mmr: 2650,
    positions: ['Керри'],
    region: 'СНГ',
    language: 'Русский',
    bio: 'Ищу саппорта на линию. Обычно играю после учёбы, есть микрофон.',
    avatarStyle: 'bg-teal-950 text-teal-200',
  },
]
