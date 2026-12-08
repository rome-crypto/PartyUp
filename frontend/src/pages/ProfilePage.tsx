import { useState } from 'react'
import type { FormEvent } from 'react'
import { languages, positions, regions } from '../shared/profileOptions'

export type Profile = {
  nickname: string
  avatar: string
  steamUrl: string
  age: number | null
  region: string
  bio: string
  mmr: number | null
  medal: string
  positions: string[]
  language: string
  playStyle: string
  looking: boolean
}

type Props = {
  profile: Profile | null
  onSave: (profile: Profile) => void
}

const fieldClass = 'mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400'
const steamProfileLink = /^https:\/\/steamcommunity\.com\/(id\/[\w-]+|profiles\/\d{17})\/?(?:[?#][^\s]*)?$/i

export default function ProfilePage({ profile, onSave }: Props) {
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  function clearMessage() {
    setError('')
    setSaved(false)
  }

  function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)

    function readField(name: string) {
      return String(data.get(name) ?? '').trim()
    }

    const nickname = readField('nickname')
    const mmr = readField('mmr')
    const medal = readField('medal')
    const age = readField('age')
    const steamUrl = readField('steamUrl')
    const selectedPositions = data.getAll('positions').map(String)

    if (!nickname) {
      setError('Введи никнейм.')
      return
    }
    if (steamUrl && !steamProfileLink.test(steamUrl)) {
      setError('Вставь ссылку на профиль Steam, которая начинается с https://steamcommunity.com/id/ или https://steamcommunity.com/profiles/.')
      return
    }
    if (!mmr && !medal) {
      setError('Укажи MMR или медаль.')
      return
    }
    if (selectedPositions.length === 0) {
      setError('Выбери хотя бы одну игровую позицию.')
      return
    }

    onSave({
      nickname,
      avatar: readField('avatar'),
      steamUrl,
      age: age === '' ? null : Number(age),
      region: readField('region'),
      bio: readField('bio'),
      mmr: mmr === '' ? null : Number(mmr),
      medal,
      positions: selectedPositions,
      language: readField('language'),
      playStyle: readField('playStyle'),
      looking: data.has('looking'),
    })
    setError('')
    setSaved(true)
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-8 sm:py-14">
      <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">Моя анкета</h1>
      <p className="mt-3 text-slate-300">Расскажи о себе и о том, как ты играешь в Dota 2.</p>

      <form className="mt-8 space-y-6" onSubmit={saveProfile} onChange={clearMessage}>
        <fieldset className="min-w-0 rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5">
          <legend className="px-2 font-semibold">О себе</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              Никнейм
              <input name="nickname" className={fieldClass} defaultValue={profile?.nickname} maxLength={40} required />
            </label>
            <label>
              Регион
              <select name="region" className={fieldClass} defaultValue={profile?.region ?? ''} required>
                <option value="">Выбери регион</option>
                {regions.map((region) => <option key={region}>{region}</option>)}
              </select>
            </label>
            <label>
              Ссылка на аватар (необязательно)
              <input name="avatar" type="url" className={fieldClass} defaultValue={profile?.avatar} />
            </label>
            <label>
              Возраст (необязательно)
              <input name="age" type="number" min={1} className={fieldClass} defaultValue={profile?.age ?? ''} />
            </label>
            <label className="min-w-0 sm:col-span-2">
              Ссылка на Steam (необязательно)
              <input
                name="steamUrl"
                type="url"
                className={fieldClass}
                placeholder="https://steamcommunity.com/id/your_name"
                defaultValue={profile?.steamUrl}
              />
            </label>
            <label className="sm:col-span-2">
              О себе (необязательно)
              <textarea name="bio" rows={3} className={fieldClass} defaultValue={profile?.bio} maxLength={500} />
            </label>
          </div>
        </fieldset>

        <fieldset className="min-w-0 rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5">
          <legend className="px-2 font-semibold">Игровой профиль</legend>
          <p id="rank-hint" className="mb-4 text-sm text-slate-400">Заполни хотя бы одно поле: MMR или медаль.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              MMR
              <input name="mmr" type="number" min={0} aria-describedby="rank-hint" className={fieldClass} defaultValue={profile?.mmr ?? ''} />
            </label>
            <label>
              Медаль
              <input name="medal" aria-describedby="rank-hint" className={fieldClass} placeholder="Например, Legend IV" defaultValue={profile?.medal} maxLength={40} />
            </label>
            <label>
              Язык общения
              <select name="language" className={fieldClass} defaultValue={profile?.language ?? ''} required>
                <option value="">Выбери язык</option>
                {languages.map((language) => <option key={language}>{language}</option>)}
              </select>
            </label>
            <label>
              Стиль игры
              <input name="playStyle" className={fieldClass} placeholder="Например, игра через командные драки" defaultValue={profile?.playStyle} maxLength={100} />
            </label>
          </div>

          <fieldset className="mt-5">
            <legend>Игровые позиции</legend>
            <div className="mt-2 flex flex-wrap gap-3">
              {positions.map((position) => (
                <label key={position} className="flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm">
                  <input type="checkbox" name="positions" value={position} defaultChecked={profile?.positions.includes(position)} />
                  {position}
                </label>
              ))}
            </div>
          </fieldset>

          <label className="mt-5 flex items-center gap-2">
            <input type="checkbox" name="looking" defaultChecked={profile?.looking ?? true} />
            Ищу тиммейтов
          </label>
        </fieldset>

        <button type="submit" className="rounded-lg bg-orange-400 px-4 py-2 font-semibold text-slate-950 hover:bg-orange-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400">
          Сохранить анкету
        </button>
        {error && <p role="alert" className="text-orange-300">{error}</p>}
        {saved && <p role="status" className="text-emerald-300">Анкета сохранена до обновления страницы.</p>}
      </form>
    </main>
  )
}
