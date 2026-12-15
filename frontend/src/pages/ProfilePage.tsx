import { useState } from 'react'
import type { FormEvent } from 'react'
import { languages, positions, regions } from '../shared/profileOptions'
import { steamLink, steamProfileError, steamProfileLink } from '../shared/steamProfile'
import MyReports from '../features/reports/MyReports'
import type { Report } from '../features/reports/reports'
import RankMedal from '../shared/ui/RankMedal'
import { ApiError } from '../shared/api/client'
import { profileError, requestProfile, roleCodes } from '../features/profile/profile'
import type { Profile } from '../features/profile/profile'

type Props = {
  reports: Report[]
  onRead: () => void
  profile: Profile | null
  token: string
  steamUrl: string
  onExpired: () => void
  onSave: (profile: Profile) => void
}

export default function ProfilePage({ profile, token, steamUrl, onExpired, onSave, reports, onRead }: Props) {
  const [saving, setSaving] = useState(false)
  const [failedAvatar, setFailedAvatar] = useState('')
  const [micChanged, setMicChanged] = useState(false)
  const preferences = profile?.preferences
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [mmr, setMmr] = useState(profile?.mmr?.toString() ?? '')
  const rating = Number(mmr)
  const validMmr = mmr !== '' && Number.isInteger(rating) && rating >= 0

  function clearMessage() {
    setError('')
    setSaved(false)
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    clearMessage()
    const data = new FormData(event.currentTarget)

    function readField(name: string) {
      return String(data.get(name) ?? '').trim()
    }

    const nickname = readField('nickname')
    function numberField(name: string) {
      const value = readField(name)
      return value === '' ? null : Number(value)
    }

    const min = numberField('mmr_min')
    const max = numberField('mmr_max')
    const steamUrl = readField('steamUrl')
    const selectedPositions = positions.filter((position) => data.getAll('positions').includes(position))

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

    if (min !== null && max !== null && min > max) {
      setError('Минимальный MMR не может быть больше максимального.')
      return
    }

    const steamId = new URL(steamUrl).pathname.split('/')[2]
    const codes = selectedPositions.map((position) => roleCodes[position])
    const sameRoles = profile && profile.preferred_roles.length === codes.length
      && profile.preferred_roles.every((role) => codes.includes(role.code))

    setSaving(true)
    try {
      const result = await requestProfile(token, profile ? 'PUT' : 'POST', {
        nickname,
        avatar_url: readField('avatar') || null,
        steam_id: steamId,
        age: numberField('age'),
        region: readField('region'),
        bio: readField('bio') || null,
        mmr: rating,
        // При передаче позиций API может вернуть 500 вместо 409 для занятого Steam ID.
        role_codes: sameRoles ? undefined : codes,
        language: readField('language'),
        play_style: readField('playStyle') || null,
        has_microphone: profile?.has_microphone === null && !micChanged ? null : data.has('hasMicrophone'),
        is_searching: data.has('looking'),
        preferences: {
          mmr_min: min,
          mmr_max: max,
          preferred_region: readField('preferred_region') || null,
          preferred_language: readField('preferred_language') || null,
          mic_required: data.has('mic_required'),
        },
      })
      onSave(result)
      setSaved(true)
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) onExpired()
      else if (profile && !sameRoles && profile.steam_id !== steamId && error instanceof ApiError
        && (error.status === 0 || error.status === 500)) {
        setError('Не удалось сохранить анкету. Проверь подключение и ссылку Steam. Этот Steam ID может быть занят.')
      } else setError(profileError(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="wrapper profile">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {profile?.avatar_url && profile.avatar_url !== failedAvatar ? (
            <img className="size-12 rounded-full object-cover" src={profile.avatar_url} alt="Аватар"
              referrerPolicy="no-referrer" onError={() => setFailedAvatar(profile.avatar_url ?? '')} />
          ) : (
            <span className="grid size-12 place-items-center rounded-full bg-accent font-bold text-black">
              {profile?.nickname.slice(0, 2).toUpperCase() || 'PU'}
            </span>
          )}
          <h1>Моя анкета</h1>
        </div>
        <MyReports reports={reports} onRead={onRead} />
      </div>
      <p className="mt-3 text-muted">{profile ? 'Измени данные анкеты и сохрани изменения.' : 'Создай анкету и расскажи, как ты играешь в Dota 2.'}</p>

      <form className="mt-8 space-y-6" onSubmit={saveProfile} onChange={clearMessage}>
        <fieldset disabled={saving} className="panel min-w-0">
          <legend className="px-2 text-lg font-extrabold">О себе</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              Никнейм
              <input name="nickname" className="field" defaultValue={profile?.nickname} maxLength={40} required />
            </label>
            <label>
              Регион
              <select name="region" className="field" defaultValue={profile?.region ?? ''} required>
                <option value="">Выбери регион</option>
                {profile?.region && !regions.includes(profile.region) && <option>{profile.region}</option>}
                {regions.map((region) => <option key={region}>{region}</option>)}
              </select>
            </label>
            <label>
              Ссылка на аватар (необязательно)
              <input name="avatar" type="url" className="field" defaultValue={profile?.avatar_url ?? ''} maxLength={2048} />
            </label>
            <label>
              Возраст (необязательно)
              <input name="age" type="number" min={1} max={120} className="field" defaultValue={profile?.age ?? ''} />
            </label>
            <label className="min-w-0 sm:col-span-2">
              Ссылка на Steam
              <input
                name="steamUrl"
                type="url"
                className="field"
                placeholder="https://steamcommunity.com/id/your_name"
                defaultValue={profile ? steamLink(profile.steam_id) : steamUrl}
                required
              />
            </label>
            <label className="sm:col-span-2">
              О себе (необязательно)
              <textarea name="bio" rows={3} className="field" defaultValue={profile?.bio ?? ''} maxLength={500} />
            </label>
          </div>
        </fieldset>

        <fieldset disabled={saving} className="panel min-w-0">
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
              <select name="language" className="field" defaultValue={profile?.language ?? ''} required>
                <option value="">Выбери язык</option>
                {profile?.language && !languages.includes(profile.language) && <option>{profile.language}</option>}
                {languages.map((language) => <option key={language}>{language}</option>)}
              </select>
            </label>
            <label>
              Стиль игры
              <input name="playStyle" className="field" placeholder="Например, игра через командные драки" defaultValue={profile?.play_style ?? ''} maxLength={100} />
            </label>
          </div>

          <fieldset className="mt-5">
            <legend>Игровые позиции</legend>
            <div className="mt-2 flex flex-wrap gap-3">
              {positions.map((position) => (
                <label key={position} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm has-checked:border-accent/50 has-checked:text-accent">
                  <input type="checkbox" name="positions" value={position} defaultChecked={profile?.preferred_roles.some((role) => role.code === roleCodes[position])} />
                  {position}
                </label>
              ))}
            </div>
          </fieldset>

          <label className="mt-5 flex items-center gap-2">
            <input type="checkbox" name="hasMicrophone" defaultChecked={profile?.has_microphone ?? false} onChange={() => setMicChanged(true)} />
            Есть микрофон {profile?.has_microphone === null && !micChanged && '(пока не указано)'}
          </label>
          <label className="mt-4 flex items-center gap-2">
            <input type="checkbox" name="looking" defaultChecked={profile?.is_searching ?? true} />
            Ищу тиммейтов
          </label>
        </fieldset>

        <fieldset disabled={saving} className="panel min-w-0">
          <legend className="px-2 text-lg font-extrabold">Кого ищу</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              MMR от
              <input name="mmr_min" type="number" min={0} className="field" defaultValue={preferences?.mmr_min ?? ''} />
            </label>
            <label>
              MMR до
              <input name="mmr_max" type="number" min={0} className="field" defaultValue={preferences?.mmr_max ?? ''} />
            </label>
            <label>
              Предпочитаемый регион
              <input name="preferred_region" className="field" maxLength={32} placeholder="Любой" defaultValue={preferences?.preferred_region ?? ''} />
            </label>
            <label>
              Предпочитаемый язык
              <input name="preferred_language" className="field" maxLength={16} placeholder="Любой" defaultValue={preferences?.preferred_language ?? ''} />
            </label>
          </div>
          <label className="mt-4 flex items-center gap-2">
            <input name="mic_required" type="checkbox" defaultChecked={preferences?.mic_required} />
            Только с микрофоном
          </label>
        </fieldset>

        <button type="submit" className="primary" disabled={saving}>
          {saving ? 'Сохраняем…' : profile ? 'Сохранить анкету' : 'Создать анкету'}
        </button>
        {error && <p role="alert" className="break-words text-orange-300">{error}</p>}
        {saved && <p role="status" className="text-emerald-300">Анкета сохранена.</p>}
      </form>
    </main>
  )
}
