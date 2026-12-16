import { useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError } from '../shared/api/client'
import { ageInMoscow, authenticate, termsVersion } from '../features/auth/auth'
import type { Session } from '../features/auth/auth'
import { steamProfileError, steamProfileLink } from '../shared/steamProfile'

type Props = {
  onLogin: (session: Session, steamUrl: string) => void
  notice: string
}

export default function AuthPage({ onLogin, notice }: Props) {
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

    const steamUrl = String(data.get('steamUrl') ?? '').trim()
    const credentials = {
      email: String(data.get('email')).trim(),
      password: String(data.get('password')),
    }
    const birthDate = String(data.get('birthDate') ?? '')
    const accepted = data.has('terms')
    if (register) {
      const age = ageInMoscow(birthDate)
      if (!birthDate || age < 18 || age > 120) {
        setError('Регистрация доступна с 18 до 120 лет по московской дате.')
        return
      }
      if (!accepted) {
        setError('Для регистрации нужно принять соглашение.')
        return
      }
      if (Array.from(credentials.password).length < 15) {
        setError('Пароль должен содержать минимум 15 символов.')
        return
      }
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
      const session = await authenticate(register ? {
        ...credentials,
        birth_date: birthDate,
        terms_version: termsVersion,
        terms_accepted: accepted,
      } : credentials)
      onLogin(session, steamUrl)
    } catch (error) {
      if (register && error instanceof ApiError && error.status === 422 && Array.isArray(error.detail)
        && error.detail.some((issue) => issue.loc?.includes('birth_date'))) {
        setError('Проверь дату рождения. Регистрация доступна с 18 до 120 лет по московской дате.')
      } else if (error instanceof ApiError && error.status === 401) {
        setError('Неверная почта или пароль.')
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
              Дата рождения
              <input className="field" type="date" name="birthDate" autoComplete="bday" required disabled={pending} />
              <span className="text-sm text-muted">18+ по московской дате. Изменить дату нельзя. Другим игрокам виден только возраст.</span>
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
            <div className="flex items-start gap-2 text-sm">
              <input className="mt-1" type="checkbox" name="terms" id="terms" aria-labelledby="accept terms-link" required disabled={pending} />
              <div>
                <label id="accept" htmlFor="terms">Принимаю </label>
                <a id="terms-link" className="text-accent underline" href={`/terms-${termsVersion}.html`} target="_blank" rel="noopener noreferrer">
                  пользовательское соглашение (версия {termsVersion})
                </a>
              </div>
            </div>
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
