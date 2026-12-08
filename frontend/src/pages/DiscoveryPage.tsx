import { useState } from 'react'
import PlayerCard from '../features/discovery/PlayerCard'
import { languages, players, positions, regions } from '../features/discovery/players'

const initialFilters = { nickname: '', position: '', region: '', language: '' }

const dropdowns = [
  { field: 'position', label: 'Позиция', placeholder: 'Любая позиция', options: positions },
  { field: 'region', label: 'Регион', placeholder: 'Любой регион', options: regions },
  { field: 'language', label: 'Язык общения', placeholder: 'Любой язык', options: languages },
] as const

const fieldClass = 'mt-2 h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400'

export default function DiscoveryPage() {
  const [filters, setFilters] = useState(initialFilters)
  const nickname = filters.nickname.trim().toLowerCase()

  const results = players.filter((player) =>
    (!nickname || player.nickname.toLowerCase().includes(nickname))
    && (!filters.position || player.positions.some((position) => position === filters.position))
    && (!filters.region || player.region === filters.region)
    && (!filters.language || player.language === filters.language),
  )

  return (
    <div className="min-h-dvh bg-slate-950 text-slate-50 [color-scheme:dark]">
      <header className="border-b border-slate-800">
        <div className="mx-auto max-w-6xl px-4 py-4 sm:px-8">
          <span className="text-xl font-bold tracking-tight">
            Party<span className="text-orange-400">Up</span>
          </span>
        </div>
      </header>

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
                value={filters.nickname}
                onChange={(event) => setFilters({ ...filters, nickname: event.target.value })}
              />
            </label>

            {dropdowns.map(({ field, label, placeholder, options }) => (
              <label className="min-w-0 text-sm font-medium" key={field}>
                {label}
                <select
                  className={fieldClass}
                  value={filters[field]}
                  onChange={(event) => setFilters({ ...filters, [field]: event.target.value })}
                >
                  <option value="">{placeholder}</option>
                  {options.map((option) => <option key={option}>{option}</option>)}
                </select>
              </label>
            ))}
          </div>
        </fieldset>

        <section className="mt-8" aria-labelledby="results-heading">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="results-heading" className="text-xl font-semibold">Анкеты игроков</h2>
              <p role="status" className="mt-1 text-sm text-slate-400">Найдено: {results.length}</p>
            </div>
            <button
              type="button"
              onClick={() => setFilters(initialFilters)}
              className="rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium hover:border-orange-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
            >
              Сбросить фильтры
            </button>
          </div>

          {results.length > 0 ? (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {results.map((player) => (
                <li key={player.id}><PlayerCard player={player} /></li>
              ))}
            </ul>
          ) : (
            <p className="rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center text-slate-300">
              По этим фильтрам никого не нашли. Попробуй изменить условия поиска.
            </p>
          )}
        </section>
      </main>
    </div>
  )
}
