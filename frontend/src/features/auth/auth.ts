import { ApiError, apiRequest } from '../../shared/api/client'

type Credentials = { email: string; password: string }
type Registration = Credentials & {
  birth_date: string
  terms_version: string
  terms_accepted: boolean
}

export const termsVersion = '1.0'

export function ageInMoscow(birthDate: string) {
  // Дату рождения сравниваем как календарную дату без перевода в UTC.
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Moscow' }).format(new Date())
  const years = Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4))
  return today.slice(5) < birthDate.slice(5) ? years - 1 : years
}

type Token = { access_token: string; expires_in: number }
type Challenge = { code: string; challenge: string; expires: number; bits: number }

async function solveProof(task: Challenge) {
  const { challenge, expires, bits } = task
  if (!/^[a-f0-9]{64}$/.test(challenge) || !Number.isInteger(bits) || bits < 16 || bits > 22
    || !Number.isSafeInteger(expires) || expires * 1000 <= Date.now()) {
    throw new Error('Проверка входа недействительна. Попробуй снова.')
  }

  const worker = new Worker(new URL('./proof.worker.ts', import.meta.url), { type: 'module' })
  try {
    const nonce = await new Promise<number | null>((resolve, reject) => {
      worker.onmessage = (event) => resolve(event.data)
      worker.onerror = () => reject(new Error('Ошибка проверки входа.'))
      worker.postMessage(task)
    })
    if (nonce === null || expires * 1000 <= Date.now()) {
      throw new Error('Время проверки истекло. Попробуй снова.')
    }
    return { challenge, expires, nonce }
  } finally {
    worker.terminate()
  }
}

export async function authenticate(credentials: Credentials | Registration) {
  const register = 'birth_date' in credentials
  const path = register ? '/auth/register' : '/auth/login'
  let result: Token | undefined
  try {
    result = await apiRequest<Token>(path, { method: 'POST', body: credentials })
  } catch (error) {
    if (register || !(error instanceof ApiError) || error.status !== 403) throw error
    const task = error.detail as Challenge
    if (task?.code !== 'proof_required') throw error
    const proof = await solveProof(task)
    result = await apiRequest<Token>(path, { method: 'POST', body: { ...credentials, proof } })
  }
  if (!result?.access_token || !(result.expires_in > 0)) throw new Error('Сервер не вернул сессию.')
  return { token: result.access_token, expiresAt: Date.now() + result.expires_in * 1000 }
}

export type Session = { token: string; expiresAt: number }

export async function logout(token: string) {
  await apiRequest('/auth/logout', { method: 'POST', token })
}

export function restoreSession(): Session | null {
  try {
    const session = JSON.parse(sessionStorage.getItem('partyup.session') || 'null')
    if (typeof session?.token === 'string' && session.token && Number.isFinite(session.expiresAt)
      && session.expiresAt > Date.now()) return session
  } catch {
    return null
  }
  return null
}
