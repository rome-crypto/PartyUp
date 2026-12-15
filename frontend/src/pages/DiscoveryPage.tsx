import { ArrowDownUp, ChevronDown, Globe2, Languages, Mic, RotateCcw, Search, SearchX, Swords } from 'lucide-react'
import { useState } from 'react'
import PlayerCard from '../features/discovery/PlayerCard'
import type { Player } from '../features/discovery/players'
import { languages, positions, regions } from '../shared/profileOptions'

type Props = {
  players: Player[]
  likedIds: string[]
  matches: Player[]
  likePending: boolean
  onLike: (id: string) => void
  onReport: (player: Player) => void
}

export default function DiscoveryPage({ players, likedIds, matches, likePending, onLike, onReport }: Props) {
  const [nickname, setNickname] = useState('')
  const [position, setPosition] = useState('')
  const [region, setRegion] = useState('')
  const [language, setLanguage] = useState('')
  const [minMmr, setMinMmr] = useState('')
  const [maxMmr, setMaxMmr] = useState('')
  const [microphone, setMicrophone] = useState('')
  const [sort, setSort] = useState('')
  const search = nickname.trim().toLowerCase()

  let mmrError = ''
  if (!/^\d*$/.test(minMmr) || !/^\d*$/.test(maxMmr)) {
    mmrError = 'Введи MMR целыми числами от 0.'
  } else if (minMmr && maxMmr && Number(minMmr) > Number(maxMmr)) {
    mmrError = 'Минимальный MMR не может быть больше максимального.'
  }

  const results = players.filter((player) =>
    player.nickname.toLowerCase().includes(search)
    && (!position || player.positions.some((role) => role === position))
    && (!region || player.region === region)
    && (!language || player.language === language)
    && (!microphone || player.hasMicrophone === (microphone === 'yes'))
    && (!minMmr || player.mmr !== null && player.mmr >= Number(minMmr))
    && (!maxMmr || player.mmr !== null && player.mmr <= Number(maxMmr)),
  )

  if (sort === 'high') results.sort((a, b) => (b.mmr ?? -1) - (a.mmr ?? -1))
  if (sort === 'low') results.sort((a, b) => (a.mmr ?? Infinity) - (b.mmr ?? Infinity))

  function resetFilters() {
    setNickname('')
    setPosition('')
    setRegion('')
    setLanguage('')
    setMicrophone('')
    setMinMmr('')
    setMaxMmr('')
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
            aria-label="Никнейм"
            placeholder="Никнейм"
            value={nickname}
            onChange={(event) => setNickname(event.target.value)}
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
            onChange={(event) => setMinMmr(event.target.value)}
          />
          <span aria-hidden="true">–</span>
          <input
            inputMode="numeric"
            aria-label="Максимальный MMR"
            aria-invalid={Boolean(mmrError)}
            aria-describedby={mmrError ? 'mmr-error' : undefined}
            placeholder="До"
            value={maxMmr}
            onChange={(event) => setMaxMmr(event.target.value)}
          />
        </div>
        <label className="control">
          <Swords />
          <select aria-label="Позиция" value={position} onChange={(event) => setPosition(event.target.value)}>
            <option value="">Позиция</option>
            {positions.map((option) => <option key={option}>{option}</option>)}
          </select>
          <ChevronDown />
        </label>
        <label className="control">
          <Globe2 />
          <select aria-label="Регион" value={region} onChange={(event) => setRegion(event.target.value)}>
            <option value="">Регион</option>
            {regions.map((option) => <option key={option}>{option}</option>)}
          </select>
          <ChevronDown />
        </label>
        <label className="control">
          <Languages />
          <select aria-label="Язык общения" value={language} onChange={(event) => setLanguage(event.target.value)}>
            <option value="">Язык</option>
            {languages.map((option) => <option key={option}>{option}</option>)}
          </select>
          <ChevronDown />
        </label>
        <label className="control">
          <Mic />
          <select aria-label="Микрофон" value={microphone} onChange={(event) => setMicrophone(event.target.value)}>
            <option value="">Микрофон · Все</option>
            <option value="yes">С микрофоном</option>
            <option value="no">Без микрофона</option>
          </select>
          <ChevronDown />
        </label>
        <button type="button" className="control justify-center max-lg:col-span-2" onClick={resetFilters} title="Сбросить фильтры" aria-label="Сбросить фильтры">
          <RotateCcw />
          <span className="lg:hidden">Сбросить</span>
        </button>
      </fieldset>

      {mmrError && (
        <p id="mmr-error" role="alert" className="text-sm text-orange-300">{mmrError}</p>
      )}
      <section hidden={Boolean(mmrError)} aria-labelledby="results-heading">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 id="results-heading">
            Анкеты игроков <span className="count" role="status">{results.length}</span>
          </h2>
          <label className="sort">
            <ArrowDownUp size={16} />
            <select aria-label="Сортировка" value={sort} onChange={(event) => setSort(event.target.value)}>
              <option value="">По умолчанию</option>
              <option value="high">Сначала выше MMR</option>
              <option value="low">Сначала ниже MMR</option>
            </select>
            <ChevronDown size={16} />
          </label>
        </div>

        {results.length > 0 ? (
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
            <p>По этим фильтрам никого не нашли.</p>
            <button type="button" onClick={resetFilters} className="primary">Сбросить фильтры</button>
          </div>
        )}
      </section>
    </main>
  )
}
