export type MyReport = {
  id: string
  reported_profile_id: string
  reason: string
  status: 'open' | 'approved' | 'rejected' | 'duplicate'
  reply: string | null
  resolved_at: string | null
  created_at: string
}

export const statuses = {
  open: 'На рассмотрении',
  rejected: 'Отклонена',
  approved: 'Нарушение подтверждено',
  duplicate: 'Повторная жалоба',
}

export type AdminReport = MyReport & {
  reporter_nickname: string
  reported_nickname: string
  reported_steam_id: string | null
}

export type AdminBlock = {
  id: string
  nickname: string
  blocked_until: string
}

export type Decision = {
  status: 'approved' | 'rejected'
  reply: string
  block_hours?: number
}
