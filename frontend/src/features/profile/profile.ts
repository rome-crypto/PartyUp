import { ApiError, apiRequest } from '../../shared/api/client'
import type { Position } from '../../shared/profileOptions'

export const roleCodes: Record<Position, string> = {
  Керри: 'carry',
  Мид: 'mid',
  Оффлейн: 'offlane',
  Поддержка: 'soft_support',
  'Полная поддержка': 'hard_support',
}

type Preferences = {
  mmr_min: number | null
  mmr_max: number | null
  preferred_language: string | null
  preferred_region: string | null
  mic_required: boolean
}

type ProfileFields = {
  nickname: string
  avatar_url: string | null
  steam_id: string | null
  region: string | null
  bio: string | null
  mmr: number | null
  language: string | null
  play_style: string | null
  has_microphone: boolean | null
  is_searching: boolean
  preferences?: Preferences | null
}

export type Profile = ProfileFields & {
  age: number | null
  preferred_roles: { code: string; name: string }[]
}

export function hasSavedFilters(profile?: Profile | null) {
  const filters = profile?.preferences
  return Boolean(filters && (filters.mmr_min != null || filters.mmr_max != null ||
    filters.preferred_region || filters.preferred_language || filters.mic_required))
}

export async function requestProfile(token: string, method: 'GET' | 'POST' | 'PUT', body?: ProfileFields & { role_codes?: string[] }) {
  const result = await apiRequest<Profile>('/profiles/me', { token, method, body })
  if (!result) throw new Error('Нет данных анкеты')
  return result
}

export function profileError(error: unknown) {
  if (!(error instanceof ApiError)) return 'Не удалось получить данные анкеты.'
  if (error.status === 409) {
    if (error.detail === 'Profile already exists') return 'Анкета уже создана. Обнови страницу.'
    if (String(error.detail).toLowerCase().includes('steam')) return 'Этот Steam ID уже привязан к другой анкете.'
  }
  if (error.status === 422) {
    if (Array.isArray(error.detail)) {
      return error.detail.map(({ loc, msg }) => [loc?.at(-1), msg].join(': ')).join(' ') || error.message
    }
    if (typeof error.detail === 'string') return error.detail
  }
  return error.message
}
