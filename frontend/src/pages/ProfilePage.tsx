import { useState } from 'react'
import type { FormEvent } from 'react'
import { languages, positions, regions } from '../shared/profileOptions'
import { steamProfileError, steamProfileLink } from '../shared/steamProfile'
import MyReports from '../features/reports/MyReports'
import type { Report } from '../features/reports/reports'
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
  hasMicrophone: boolean
  looking: boolean
}

type Props = {
  reports: Report[]
  onRead: () => void
  profile: Partial<Profile>
  onSave: (profile: Profile) => void
}

export default function ProfilePage({ profile, onSave, reports, onRead }: Props) {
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
      hasMicrophone: data.has('hasMicrophone'),
      looking: data.has('looking'),
    })
    setError('')
    setSaved(true)
  }

  return (
    <main className="wrapper profile">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1>Моя анкета</h1>
        <MyReports reports={reports} onRead={onRead} />
      </div>
      <p className="mt-3 text-muted">Расскажи о себе и о том, как ты играешь в Dota 2.</p>

      <form className="mt-8 space-y-6" onSubmit={saveProfile} onChange={clearMessage}>
        <fieldset className="panel min-w-0">
          <legend className="px-2 text-lg font-extrabold">О себе</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              Никнейм
              <input name="nickname" className="field" defaultValue={profile.nickname} maxLength={40} required />
            </label>
            <label>
              Регион
              <select name="region" className="field" defaultValue={profile.region ?? ''} required>
                <option value="">Выбери регион</option>
                {regions.map((region) => <option key={region}>{region}</option>)}
              </select>
            </label>
            <label>
              Ссылка на аватар (необязательно)
              <input name="avatar" type="url" className="field" defaultValue={profile.avatar} />
            </label>
            <label>
              Возраст (необязательно)
              <input name="age" type="number" min={1} className="field" defaultValue={profile.age ?? ''} />
            </label>
            <label className="min-w-0 sm:col-span-2">
              Ссылка на Steam
              <input
                name="steamUrl"
                type="url"
                className="field"
                placeholder="https://steamcommunity.com/id/your_name"
                defaultValue={profile.steamUrl}
                required
              />
            </label>
            <label className="sm:col-span-2">
              О себе (необязательно)
              <textarea name="bio" rows={3} className="field" defaultValue={profile.bio} maxLength={500} />
            </label>
          </div>
        </fieldset>

        <fieldset className="panel min-w-0">
          <legend className="px-2 text-lg font-extrabold">Игровой профиль</legend>
          <p id="rank-hint" className="mb-4 text-sm text-muted">Медаль рассчитывается по MMR автоматически.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              MMR
              <input
                name="mmr"
                type="number"
                min={0}
                step={1}
                aria-describedby="rank-hint"
                className="field"
                value={mmr}
                onChange={(event) => setMmr(event.target.value)}
                required
              />
            </label>
            <div role="status">
              Медаль
              <div className="relative mt-2 flex min-h-11 items-center">
                {validMmr ? <RankMedal mmr={rating} /> : <p className="text-sm text-muted">Укажи MMR</p>}
              </div>
            </div>
            <label>
              Язык общения
              <select name="language" className="field" defaultValue={profile.language ?? ''} required>
                <option value="">Выбери язык</option>
                {languages.map((language) => <option key={language}>{language}</option>)}
              </select>
            </label>
            <label>
              Стиль игры
              <input name="playStyle" className="field" placeholder="Например, игра через командные драки" defaultValue={profile.playStyle} maxLength={100} />
            </label>
          </div>

          <fieldset className="mt-5">
            <legend>Игровые позиции</legend>
            <div className="mt-2 flex flex-wrap gap-3">
              {positions.map((position) => (
                <label key={position} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm has-checked:border-accent/50 has-checked:text-accent">
                  <input type="checkbox" name="positions" value={position} defaultChecked={profile.positions?.includes(position)} />
                  {position}
                </label>
              ))}
            </div>
          </fieldset>

          <label className="mt-5 flex items-center gap-2">
            <input type="checkbox" name="hasMicrophone" defaultChecked={profile.hasMicrophone ?? false} />
            Есть микрофон
          </label>
          <label className="mt-4 flex items-center gap-2">
            <input type="checkbox" name="looking" defaultChecked={profile.looking ?? true} />
            Ищу тиммейтов
          </label>
        </fieldset>

        <button type="submit" className="primary">
          Сохранить анкету
        </button>
        {error && <p role="alert" className="break-words text-orange-300">{error}</p>}
        {saved && <p role="status" className="text-emerald-300">Анкета сохранена до обновления страницы.</p>}
      </form>
    </main>
  )
}
