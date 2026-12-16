import { ArrowDownUp, ChevronDown, ChevronLeft, ChevronRight, Globe2, Languages, Mic, RotateCcw, Search, SearchX, Swords } from 'lucide-react'
import { Fragment, useEffect, useState } from 'react'
import { initialSearch, loadDiscovery } from '../features/discovery/loadPlayers'
import { roleCodes } from '../features/profile/profile'
import { ApiError } from '../shared/api/client'
import PlayerCard from '../features/discovery/PlayerCard'
import type { Player } from '../features/discovery/players'
import { languages, MAX_MMR, positions, regions } from '../shared/profileOptions'

type Props = {
  token: string
  search: typeof initialSearch
  onSearch: (search: typeof initialSearch) => void
  onExpired: () => void
  hasOldFilters: boolean
  micRequired: boolean
  likedIds: string[]
  matches: Player[]
  likePending: boolean
  onLike: (id: string) => void
  onReport: (player: Player) => void
}

export default function DiscoveryPage({
  token, search, onSearch, onExpired, hasOldFilters, micRequired, likedIds, matches, likePending, onLike, onReport,
}: Props) {
  const { nickname, role, region, language, minMmr, maxMmr, sort, page } = search
  const [results, setResults] = useState<Player[]>([])
  const [pagesAhead, setPagesAhead] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  let mmrError = ''
  if (!/^\d*$/.test(minMmr) || !/^\d*$/.test(maxMmr)) {
    mmrError = 'Введи MMR целыми числами от 0.'
  } else if (Number(minMmr) > MAX_MMR || Number(maxMmr) > MAX_MMR) {
    mmrError = 'MMR не может превышать 15 000.'
  } else if (minMmr && maxMmr && Number(minMmr) > Number(maxMmr)) {
    mmrError = 'Минимальный MMR не может быть больше максимального.'
  }

  useEffect(() => {
    if (mmrError) return
    let active = true
    setLoading(true)
    setError('')

    // Ждём паузу во вводе и игнорируем ответы для старых фильтров.
    const timer = window.setTimeout(async () => {
      try {
        const result = await loadDiscovery(token, search)
        if (!active) return
        setResults(result.players)
        setPagesAhead(result.pagesAhead)
      } catch (error) {
        if (!active) return
        if (error instanceof ApiError && error.status === 401) onExpired()
        else setError(error instanceof Error ? error.message : 'Не удалось загрузить игроков.')
      } finally {
        if (active) setLoading(false)
      }
    }, 300)

    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [token, search, mmrError, retry, onExpired])

  function changeFilter(field: keyof Omit<typeof initialSearch, 'page'>, value: string) {
    onSearch({ ...search, [field]: value, page: 1 })
  }

  function resetFilters() {
    onSearch(initialSearch)
  }

  const pageNumbers = [1]
  for (let number = Math.max(2, page - 1); number <= page + pagesAhead; number++) {
    pageNumbers.push(number)
  }

  function changePage(next: number) {
    onSearch({ ...search, page: next })
    document.getElementById('results-heading')?.scrollIntoView()
  }

  return (
    <main className="wrapper">
      <div className="banner">
        <div className="flex items-center gap-2 text-sm font-extrabold tracking-[0.18em]">
          <img src="/dota.svg" alt="" className="size-5" /> DOTA 2
        </div>
        <h1 className="my-3">Поиск тиммейтов</h1>
        <p>Найди игроков по MMR, позиции, региону и языку общения.</p>
      </div>

      <fieldset className="filters">
        <legend className="sr-only">Фильтры</legend>
        <label className="control">
          <Search />
          <input
            type="search"
            maxLength={40}
            aria-label="Никнейм"
            placeholder="Никнейм"
            value={nickname}
            onChange={(event) => changeFilter('nickname', event.target.value)}
          />
        </label>
        <div className="control mmr-filter" role="group" aria-label="Диапазон MMR">
          <span>MMR</span>
          <input
            inputMode="numeric"
            aria-label="Минимальный MMR"
            aria-invalid={Boolean(mmrError)}
            aria-describedby={mmrError ? 'mmr-error' : undefined}
            placeholder="От"
            value={minMmr}
            onChange={(event) => changeFilter('minMmr', event.target.value)}
          />
          <span aria-hidden="true">–</span>
          <input
            inputMode="numeric"
            aria-label="Максимальный MMR"
            aria-invalid={Boolean(mmrError)}
            aria-describedby={mmrError ? 'mmr-error' : undefined}
            placeholder="До"
            value={maxMmr}
            onChange={(event) => changeFilter('maxMmr', event.target.value)}
          />
        </div>
        <label className="control">
          <Swords />
          <select aria-label="Позиция" value={role} onChange={(event) => changeFilter('role', event.target.value)}>
            <option value="">Позиция</option>
            {positions.map((option) => <option key={option} value={roleCodes[option]}>{option}</option>)}
          </select>
          <ChevronDown />
        </label>
        <label className="control">
          <Globe2 />
          <select aria-label="Регион" value={region} onChange={(event) => changeFilter('region', event.target.value)}>
            <option value="">Регион</option>
            {regions.map((option) => <option key={option}>{option}</option>)}
          </select>
          <ChevronDown />
        </label>
        <label className="control">
          <Languages />
          <select aria-label="Язык общения" value={language} onChange={(event) => changeFilter('language', event.target.value)}>
            <option value="">Язык</option>
            {languages.map((option) => <option key={option}>{option}</option>)}
          </select>
          <ChevronDown />
        </label>
        <label className="control">
          <Mic />
          <select aria-label="Микрофон" value={search.microphone} onChange={(event) => changeFilter('microphone', event.target.value)}>
            <option value="all">Микрофон · Все</option>
            <option value="true">С микрофоном</option>
            <option value="false">Без микрофона</option>
          </select>
          <ChevronDown />
        </label>
        <button type="button" className="control justify-center max-lg:col-span-2" onClick={resetFilters} title="Сбросить фильтры" aria-label="Сбросить фильтры">
          <RotateCcw />
          <span className="lg:hidden">Сбросить</span>
        </button>
      </fieldset>

      {hasOldFilters && (
        <p className="mb-4 text-sm text-muted">
          Сохранены старые настройки поиска. {micRequired && 'По умолчанию выбран поиск с микрофоном. '}
          В «Моей анкете» отметь «Сбросить старые настройки поиска» и сохрани анкету.
        </p>
      )}
      {mmrError && (
        <p id="mmr-error" role="alert" className="text-sm text-orange-300">{mmrError}</p>
      )}
      <section hidden={Boolean(mmrError)} aria-labelledby="results-heading">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 id="results-heading">
            Анкеты игроков
          </h2>
          <label className="sort">
            <ArrowDownUp size={16} />
            <select aria-label="Сортировка" value={sort} onChange={(event) => changeFilter('sort', event.target.value)}>
              <option value="">По умолчанию</option>
              <option value="high">Сначала выше MMR</option>
              <option value="low">Сначала ниже MMR</option>
            </select>
            <ChevronDown size={16} />
          </label>
        </div>

        {loading ? (
          <p role="status" className="panel text-muted">Ищем игроков…</p>
        ) : error ? (
          <div className="panel space-y-3">
            <p role="alert" className="text-orange-300">{error}</p>
            <button type="button" className="secondary" onClick={() => setRetry(retry + 1)}>Повторить поиск</button>
          </div>
        ) : results.length > 0 ? (
          <ul className="players">
            {results.map((player) => (
              <li key={player.id}>
                <PlayerCard
                  player={player}
                  liked={likedIds.includes(player.id)}
                  showMatch={matches.some((match) => match.id === player.id)}
                  likePending={likePending}
                  onLike={onLike}
                  onReport={onReport}
                />
              </li>
            ))}
          </ul>
        ) : (
          <div className="panel flex flex-col items-center gap-4 py-10 text-center">
            <SearchX size={32} className="text-muted" />
            <p>{page > 1 ? 'На этой странице больше нет анкет.' : 'По этим фильтрам никого не нашли.'}</p>
            <button type="button" onClick={resetFilters} className="primary">Сбросить фильтры</button>
          </div>
        )}
        {!loading && !error && (page > 1 || pagesAhead > 0) && (
          <nav aria-label="Страницы поиска" className="mt-6 flex flex-wrap items-center justify-center gap-1 sm:gap-2">
            <button className="secondary px-1.5 disabled:opacity-50 sm:px-4" aria-label="Назад" disabled={page === 1} onClick={() => changePage(page - 1)}>
              <ChevronLeft size={16} />
              <span className="hidden sm:inline">Назад</span>
            </button>
            {pageNumbers.map((number) => (
              <Fragment key={number}>
                {number === page - 1 && page > 3 && <span aria-hidden="true" className="text-muted">…</span>}
                <button
                  className="secondary min-w-8 px-1 aria-[current=page]:bg-accent aria-[current=page]:text-black sm:min-w-10"
                  aria-label={`Страница ${number}`}
                  aria-current={number === page ? 'page' : undefined}
                  disabled={number === page}
                  onClick={() => changePage(number)}
                >
                  {number}
                </button>
              </Fragment>
            ))}
            <button className="secondary px-1.5 disabled:opacity-50 sm:px-4" aria-label="Далее" disabled={!pagesAhead} onClick={() => changePage(page + 1)}>
              <span className="hidden sm:inline">Далее</span>
              <ChevronRight size={16} />
            </button>
          </nav>
        )}
      </section>
    </main>
  )
}
