import { useState } from 'react'
import type { FormEvent } from 'react'
import { languages, positions, regions } from '../shared/profileOptions'
import { steamProfileError, steamProfileLink } from '../shared/steamProfile'
import RankMedal from '../shared/ui/RankMedal'

export type Profile = {
  nickname: string
  avatar: string
  steamUrl: string
  age: number | null
  region: string
  bio: string
  mmr: number
  positions: string[]
  language: string
  playStyle: string
  looking: boolean
}

type Props = {
  profile: Partial<Profile>
  onSave: (profile: Profile) => void
}

const fieldClass = 'mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400'

export default function ProfilePage({ profile, onSave }: Props) {
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [mmr, setMmr] = useState(profile.mmr?.toString() ?? '')
  const rating = Number(mmr)
  const validMmr = mmr !== '' && Number.isInteger(rating) && rating >= 0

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
    const age = readField('age')
    const steamUrl = readField('steamUrl')
    const selectedPositions = data.getAll('positions').map(String)

    if (!nickname) {
      setError('Введи никнейм.')
      return
    }
    if (!steamProfileLink.test(steamUrl)) {
      setError(steamProfileError)
      return
    }
    if (!validMmr) {
      setError('Укажи MMR целым числом от 0.')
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
      mmr: rating,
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
              <input name="nickname" className={fieldClass} defaultValue={profile.nickname} maxLength={40} required />
            </label>
            <label>
              Регион
              <select name="region" className={fieldClass} defaultValue={profile.region ?? ''} required>
                <option value="">Выбери регион</option>
                {regions.map((region) => <option key={region}>{region}</option>)}
              </select>
            </label>
            <label>
              Ссылка на аватар (необязательно)
              <input name="avatar" type="url" className={fieldClass} defaultValue={profile.avatar} />
            </label>
            <label>
              Возраст (необязательно)
              <input name="age" type="number" min={1} className={fieldClass} defaultValue={profile.age ?? ''} />
            </label>
            <label className="min-w-0 sm:col-span-2">
              Ссылка на Steam
              <input
                name="steamUrl"
                type="url"
                className={fieldClass}
                placeholder="https://steamcommunity.com/id/your_name"
                defaultValue={profile.steamUrl}
                required
              />
            </label>
            <label className="sm:col-span-2">
              О себе (необязательно)
              <textarea name="bio" rows={3} className={fieldClass} defaultValue={profile.bio} maxLength={500} />
            </label>
          </div>
        </fieldset>

        <fieldset className="min-w-0 rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5">
          <legend className="px-2 font-semibold">Игровой профиль</legend>
          <p id="rank-hint" className="mb-4 text-sm text-slate-400">Медаль рассчитывается по MMR автоматически.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              MMR
              <input
                name="mmr"
                type="number"
                min={0}
                step={1}
                aria-describedby="rank-hint"
                className={fieldClass}
                value={mmr}
                onChange={(event) => setMmr(event.target.value)}
                required
              />
            </label>
            <div role="status">
              Медаль
              <div className="mt-2">
                {validMmr ? <RankMedal mmr={rating} /> : <p className="text-sm text-slate-400">Укажи MMR</p>}
              </div>
            </div>
            <label>
              Язык общения
              <select name="language" className={fieldClass} defaultValue={profile.language ?? ''} required>
                <option value="">Выбери язык</option>
                {languages.map((language) => <option key={language}>{language}</option>)}
              </select>
            </label>
            <label>
              Стиль игры
              <input name="playStyle" className={fieldClass} placeholder="Например, игра через командные драки" defaultValue={profile.playStyle} maxLength={100} />
            </label>
          </div>

          <fieldset className="mt-5">
            <legend>Игровые позиции</legend>
            <div className="mt-2 flex flex-wrap gap-3">
              {positions.map((position) => (
                <label key={position} className="flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm">
                  <input type="checkbox" name="positions" value={position} defaultChecked={profile.positions?.includes(position)} />
                  {position}
                </label>
              ))}
            </div>
          </fieldset>

          <label className="mt-5 flex items-center gap-2">
            <input type="checkbox" name="looking" defaultChecked={profile.looking ?? true} />
            Ищу тиммейтов
          </label>
        </fieldset>

        <button type="submit" className="rounded-lg bg-orange-400 px-4 py-2 font-semibold text-slate-950 hover:bg-orange-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400">
          Сохранить анкету
        </button>
        {error && <p role="alert" className="break-words text-orange-300">{error}</p>}
        {saved && <p role="status" className="text-emerald-300">Анкета сохранена до обновления страницы.</p>}
      </form>
    </main>
  )
}
