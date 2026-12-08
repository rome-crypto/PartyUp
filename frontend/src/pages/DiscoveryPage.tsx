import { useState } from 'react'
import PlayerCard from '../features/discovery/PlayerCard'
import { players } from '../features/discovery/players'
import type { Player } from '../features/discovery/players'
import { languages, positions, regions } from '../shared/profileOptions'

const fieldClass = 'mt-2 h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400'

type Props = {
  likedIds: string[]
  matches: Player[]
  onToggleLike: (id: string) => void
}

export default function DiscoveryPage({ likedIds, matches, onToggleLike }: Props) {
  const [nickname, setNickname] = useState('')
  const [position, setPosition] = useState('')
  const [region, setRegion] = useState('')
  const [language, setLanguage] = useState('')
  const [steamOnly, setSteamOnly] = useState(false)
  const search = nickname.trim().toLowerCase()

  const results = players.filter((player) =>
    player.nickname.toLowerCase().includes(search)
    && (!position || player.positions.includes(position))
    && (!region || player.region === region)
    && (!language || player.language === language)
    && (!steamOnly || player.steamUrl),
  )

  function resetFilters() {
    setNickname('')
    setPosition('')
    setRegion('')
    setLanguage('')
    setSteamOnly(false)
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-8 sm:py-14">
      <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">Поиск тиммейтов</h1>
      <p className="mt-3 text-slate-300">Найди игроков в Dota 2 по позиции, региону и языку общения.</p>

      <fieldset className="mt-8 rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5">
        <legend className="px-2 text-sm font-semibold">Фильтры</legend>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="min-w-0 text-sm font-medium">
            Никнейм
            <input
              type="search"
              placeholder="Поиск по никнейму"
              className={fieldClass}
              value={nickname}
              onChange={(event) => setNickname(event.target.value)}
            />
          </label>

          <label className="min-w-0 text-sm font-medium">
            Позиция
            <select className={fieldClass} value={position} onChange={(event) => setPosition(event.target.value)}>
              <option value="">Любая позиция</option>
              {positions.map((option) => <option key={option}>{option}</option>)}
            </select>
          </label>

          <label className="min-w-0 text-sm font-medium">
            Регион
            <select className={fieldClass} value={region} onChange={(event) => setRegion(event.target.value)}>
              <option value="">Любой регион</option>
              {regions.map((option) => <option key={option}>{option}</option>)}
            </select>
          </label>

          <label className="min-w-0 text-sm font-medium">
            Язык общения
            <select className={fieldClass} value={language} onChange={(event) => setLanguage(event.target.value)}>
              <option value="">Любой язык</option>
              {languages.map((option) => <option key={option}>{option}</option>)}
            </select>
          </label>
        </div>
        <label className="mt-4 flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={steamOnly} onChange={(event) => setSteamOnly(event.target.checked)} />
          Только со Steam
        </label>
      </fieldset>

      <section className="mt-8" aria-labelledby="results-heading">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="results-heading" className="text-xl font-semibold">Анкеты игроков</h2>
            <p role="status" className="mt-1 text-sm text-slate-400">Найдено: {results.length}</p>
          </div>
          <button
            type="button"
            onClick={resetFilters}
            className="rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium hover:border-orange-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
          >
            Сбросить фильтры
          </button>
        </div>

        {results.length > 0 ? (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {results.map((player) => (
              <li key={player.id}>
                <PlayerCard
                  player={player}
                  liked={likedIds.includes(player.id)}
                  showMatch={matches.some((match) => match.id === player.id)}
                  onToggleLike={onToggleLike}
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center text-slate-300">
            По этим фильтрам никого не нашли. Попробуй изменить условия поиска.
          </p>
        )}
      </section>
    </main>
  )
}
