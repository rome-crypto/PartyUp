import { useState } from 'react'
import type { FormEvent } from 'react'
import { steamProfileError, steamProfileLink } from '../shared/steamProfile'

const fieldClass = 'mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400'

export default function AuthPage({ onRegister }: { onRegister: (steamUrl: string) => void }) {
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
    <main className="mx-auto max-w-md px-4 py-10 sm:px-8 sm:py-14">
      <h1 className="text-3xl font-bold tracking-tight">{register ? 'Регистрация' : 'Вход'}</h1>
      <p className="mt-3 text-sm text-slate-300">Пока это демо. Для проверки формы используй тестовые данные.</p>

      <form
        key={register ? 'register' : 'login'}
        className="mt-6 space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5"
        onSubmit={submitForm}
        onChange={clearMessage}
      >
        <label className="block">
          Email
          <input name="email" type="email" autoComplete="email" className={fieldClass} required />
        </label>

        <label className="block">
          Пароль
          <input
            name="password"
            type="password"
            autoComplete={register ? 'new-password' : 'current-password'}
            minLength={register ? 8 : undefined}
            aria-describedby={register ? 'password-hint' : undefined}
            className={fieldClass}
            required
          />
        </label>

        {register && (
          <>
            <p id="password-hint" className="text-sm text-slate-400">Минимум 8 символов.</p>
            <label className="block">
              Повтори пароль
              <input
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'password-error' : undefined}
                className={fieldClass}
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
                className={fieldClass}
                required
              />
            </label>
          </>
        )}

        {error && <p id="password-error" role="alert" className="text-sm text-orange-300">{error}</p>}
        {steamError && <p id="steam-error" role="alert" className="break-words text-sm text-orange-300">{steamError}</p>}
        {checked && <p role="status" className="text-sm text-emerald-300">Форма прошла проверку. Отправка станет доступна после подключения API.</p>}

        <button type="submit" className="w-full rounded-lg bg-orange-400 px-4 py-2 font-semibold text-slate-950 hover:bg-orange-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400">
          {register ? 'Зарегистрироваться' : 'Войти'}
        </button>
      </form>

      <button type="button" onClick={switchForm} className="mt-5 rounded text-sm font-medium text-orange-300 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400">
        {register ? 'Уже есть аккаунт? Войти' : 'Нет аккаунта? Зарегистрироваться'}
      </button>
    </main>
  )
}
