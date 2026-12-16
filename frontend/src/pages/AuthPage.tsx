import { useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError } from '../shared/api/client'
import { authenticate } from '../features/auth/auth'
import type { Session } from '../features/auth/auth'
import { steamProfileError, steamProfileLink } from '../shared/steamProfile'

const adminEmail = 'admin@partyup.test'
const adminPassword = 'PartyUpDemo1'

type Props = {
  onLogin: (session: Session, steamUrl: string) => void
  notice: string
  onAdminLogin: () => void
}

export default function AuthPage({ onLogin, onAdminLogin, notice }: Props) {
  const [register, setRegister] = useState(false)
  const [error, setError] = useState('')
  const [steamError, setSteamError] = useState('')
  const [pending, setPending] = useState(false)

  function clearMessage() {
    setError('')
    setSteamError('')
  }

  function switchForm() {
    setRegister(!register)
    clearMessage()
  }

  async function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const form = event.currentTarget
    const data = new FormData(form)

    if (import.meta.env.DEV && String(data.get('email')).trim().toLowerCase() === adminEmail) {
      if (register) {
        setError('Этот адрес занят тестовым администратором.')
      } else if (data.get('password') === adminPassword) {
        onAdminLogin()
      } else {
        setError('Неверный пароль администратора.')
      }
      return
    }

    const steamUrl = String(data.get('steamUrl') ?? '').trim()
    if (register) {
      if (data.get('password') !== data.get('confirmPassword')) {
        setError('Пароли не совпадают.')
        return
      }

      if (!steamProfileLink.test(steamUrl)) {
        setSteamError(steamProfileError)
        return
      }
    }

    setPending(true)
    clearMessage()
    try {
      const session = await authenticate({
        email: String(data.get('email')).trim(),
        password: String(data.get('password')),
        ...(register && {
          birth_date: String(data.get('birthDate')),
          terms_version: '1.0',
          terms_accepted: data.has('terms'),
        }),
      }, register)
      onLogin(session, steamUrl)
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setError('Неверная почта или пароль.')
      } else if (register && error instanceof ApiError && Array.isArray(error.detail)
        && error.detail.some((field) => field.loc?.includes('birth_date'))) {
        setError('Проверь дату рождения. Возраст должен быть от 18 до 120 лет.')
      } else if (error instanceof ApiError && error.status === 409) {
        setError('Эта почта уже зарегистрирована.')
      } else if (error instanceof ApiError && error.retryAfter) {
        setError(`Слишком много попыток. Повтори через ${error.retryAfter} сек.`)
      } else {
        setError(error instanceof Error ? error.message : 'Попробуй ещё раз.')
      }
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="wrapper auth">
      <img src="/partyup.svg" className="mx-auto mb-4 size-12" alt="" />
      <h1>{register ? 'Регистрация' : 'Вход'}</h1>
      {register && <p className="mt-3 text-sm text-muted">Ссылка Steam заполнится в анкете после регистрации.</p>}
      {notice && !error && <p role="status" className="mt-3 text-sm text-orange-300">{notice}</p>}

      {import.meta.env.DEV && !register && (
        <div className="mt-5 rounded-xl border border-accent/20 bg-accent/5 p-3 text-sm">
          <p className="font-bold text-accent">Демо-вход администратора</p>
          <p className="mt-1 flex flex-wrap justify-center gap-x-4">
            <code>{adminEmail}</code> <code>{adminPassword}</code>
          </p>
        </div>
      )}

      <form
        key={register ? 'register' : 'login'}
        className="panel mt-6 space-y-4 text-left"
        onSubmit={submitForm}
        onChange={clearMessage}
      >
        <label className="block">
          Email
          <input disabled={pending} name="email" type="email" autoComplete="email" className="field" required />
        </label>

        <label className="block">
          Пароль
          <input
            name="password"
            type="password" maxLength={128} disabled={pending}
            autoComplete={register ? 'new-password' : 'current-password'}
            minLength={register ? 15 : 8}
            aria-describedby={register ? 'password-hint' : undefined}
            className="field"
            required
          />
        </label>

        {register && (
          <>
            <p id="password-hint" className="-mt-2 text-sm text-muted">От 15 до 128 символов.</p>
            <label className="block">
              Повтори пароль
              <input
                name="confirmPassword"
                type="password" maxLength={128} disabled={pending}
                autoComplete="new-password"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'password-error' : undefined}
                className="field"
                required
              />
            </label>
            <label className="block">
              Ссылка на Steam
              <input
                name="steamUrl"
                type="url" disabled={pending}
                placeholder="https://steamcommunity.com/id/your_name"
                aria-invalid={Boolean(steamError)}
                aria-describedby={steamError ? 'steam-error' : undefined}
                className="field"
                required
              />
            </label>
            <label className="block">
              Дата рождения (18+)
              <input name="birthDate" type="date" autoComplete="bday" disabled={pending} className="field" required />
            </label>
            <details className="text-sm text-muted">
              <summary className="cursor-pointer">Соглашение PartyUp 1.0</summary>
              Сервис для игроков от 18 лет. Указывай достоверные данные и только свой Steam.
              Дату рождения изменить нельзя. За нарушения, включая чужой Steam ID,
              администратор может временно заблокировать аккаунт.
              Удаление аккаунта безвозвратно удаляет анкету, лайки, мэтчи, сообщения и связанные жалобы.
            </details>
            <label className="block">
              <input type="checkbox" name="terms" disabled={pending} required /> Принимаю соглашение PartyUp 1.0
            </label>
          </>
        )}

        {error && <p id="password-error" role="alert" className="text-sm text-orange-300">{error}</p>}
        {steamError && <p id="steam-error" role="alert" className="break-words text-sm text-orange-300">{steamError}</p>}
        <button type="submit" disabled={pending} className="primary w-full disabled:opacity-60">
          {pending ? 'Проверяем данные…' : register ? 'Зарегистрироваться' : 'Войти'}
        </button>
      </form>

      <button type="button" disabled={pending} onClick={switchForm} className="mt-5 text-sm font-bold text-accent hover:underline">
        {register ? 'Уже есть аккаунт? Войти' : 'Нет аккаунта? Зарегистрироваться'}
      </button>
    </main>
  )
}
