import { useState } from 'react'
import type { FormEvent } from 'react'
import { steamProfileError, steamProfileLink } from '../shared/steamProfile'

const adminEmail = 'admin@partyup.test'
const adminPassword = 'PartyUpDemo1'

type Props = {
  onRegister: (steamUrl: string) => void
  onAdminLogin: () => void
}

export default function AuthPage({ onRegister, onAdminLogin }: Props) {
  const [register, setRegister] = useState(false)
  const [error, setError] = useState('')
  const [steamError, setSteamError] = useState('')
  const [checked, setChecked] = useState(false)

  function clearMessage() {
    setError('')
    setSteamError('')
    setChecked(false)
  }

  function switchForm() {
    setRegister(!register)
    clearMessage()
  }

  function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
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

    if (register) {
      if (data.get('password') !== data.get('confirmPassword')) {
        setError('Пароли не совпадают.')
        return
      }

      const steamUrl = String(data.get('steamUrl') ?? '').trim()
      if (!steamProfileLink.test(steamUrl)) {
        setSteamError(steamProfileError)
        return
      }
      onRegister(steamUrl)
    }

    form.reset()
    setError('')
    setSteamError('')
    setChecked(true)
  }

  return (
    <main className="wrapper auth">
      <img src="/partyup.svg" className="mx-auto mb-4 size-12" alt="" />
      <h1>{register ? 'Регистрация' : 'Вход'}</h1>
      <p className="mt-3 text-sm text-muted">Пока это демо. Для проверки формы используй тестовые данные.</p>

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
          <input name="email" type="email" autoComplete="email" className="field" required />
        </label>

        <label className="block">
          Пароль
          <input
            name="password"
            type="password"
            autoComplete={register ? 'new-password' : 'current-password'}
            minLength={register ? 8 : undefined}
            aria-describedby={register ? 'password-hint' : undefined}
            className="field"
            required
          />
        </label>

        {register && (
          <>
            <p id="password-hint" className="-mt-2 text-sm text-muted">Минимум 8 символов.</p>
            <label className="block">
              Повтори пароль
              <input
                name="confirmPassword"
                type="password"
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
                type="url"
                placeholder="https://steamcommunity.com/id/your_name"
                aria-invalid={Boolean(steamError)}
                aria-describedby={steamError ? 'steam-error' : undefined}
                className="field"
                required
              />
            </label>
          </>
        )}

        {error && <p id="password-error" role="alert" className="text-sm text-orange-300">{error}</p>}
        {steamError && <p id="steam-error" role="alert" className="break-words text-sm text-orange-300">{steamError}</p>}
        {checked && <p role="status" className="text-sm text-emerald-300">Форма прошла проверку. Отправка станет доступна после подключения API.</p>}

        <button type="submit" className="primary w-full">
          {register ? 'Зарегистрироваться' : 'Войти'}
        </button>
      </form>

      <button type="button" onClick={switchForm} className="mt-5 text-sm font-bold text-accent hover:underline">
        {register ? 'Уже есть аккаунт? Войти' : 'Нет аккаунта? Зарегистрироваться'}
      </button>
    </main>
  )
}
