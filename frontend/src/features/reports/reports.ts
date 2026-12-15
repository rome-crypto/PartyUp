export type MyReport = {
  id: string
  reported_profile_id: string
  reason: string
  status: string
  created_at: string
}

export const statuses: Record<string, string> = {
  open: 'На рассмотрении',
  rejected: 'Отклонена',
  confirmed: 'Нарушение подтверждено',
  resolved: 'Рассмотрена',
  closed: 'Закрыта',
}

export type Decision = 'Нарушение подтверждено' | 'Отклонена'

export type Report = {
  id: number
  playerId: string
  nickname: string
  author: string
  mine: boolean
  reason: string
  createdAt: number
  decision?: Decision
  reply?: string
  unread?: boolean
}

export const demoReports: Report[] = [
  {
    id: 2,
    playerId: 'iron',
    nickname: 'IronLane',
    author: 'MintWard',
    mine: false,
    reason: 'Игрок рассылает рекламу вместо приглашения в пати.',
    createdAt: Date.now() - 15 * 60_000,
  },
  {
    id: 1,
    playerId: 'ember',
    nickname: 'EmberEcho',
    author: 'NorthStar',
    mine: false,
    reason: 'В анкете указан чужой рейтинг. Прошу проверить.',
    createdAt: Date.now() - 60 * 60_000,
  },
]
