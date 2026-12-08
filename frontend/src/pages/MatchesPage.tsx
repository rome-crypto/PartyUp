import PlayerCard from '../features/discovery/PlayerCard'
import type { Player } from '../features/discovery/players'

type Props = {
  matches: Player[]
  onToggleLike: (id: string) => void
  onOpenSearch: () => void
}

export default function MatchesPage({ matches, onToggleLike, onOpenSearch }: Props) {
  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-8 sm:py-14">
      <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">Мэтчи</h1>

      {matches.length > 0 ? (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {matches.map((player) => (
            <li key={player.id}>
              <PlayerCard player={player} liked onToggleLike={onToggleLike} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-8 rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center">
          <p role="status" className="text-slate-300">Пока нет мэтчей. Они появятся, когда лайки будут взаимными.</p>
          <button
            type="button"
            className="mt-4 rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium hover:border-orange-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
            onClick={onOpenSearch}
          >
            Вернуться к поиску
          </button>
        </div>
      )}
    </main>
  )
}
