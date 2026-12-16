import type { Position } from '../../shared/profileOptions'

export type Player = {
  id: string
  nickname: string
  age?: number | null
  steamUrl?: string
  hasMicrophone?: boolean | null
  mmr: number | null
  positions: Position[]
  region: string
  language: string
  bio: string
  avatarUrl?: string | null
}
