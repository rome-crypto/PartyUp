import PlayerCard from '../features/discovery/PlayerCard'
import { players } from '../features/discovery/players'
import type { Player } from '../features/discovery/players'

type Props = {
  matches: Player[]
  likedPlayers: Player[]
  onToggleLike: (id: string) => void
  onOpenSearch: () => void
}

export default function LikesPage({ matches, likedPlayers, onToggleLike, onOpenSearch }: Props) {
  const incomingLikes = players.filter((player) =>
    player.likedYou && !likedPlayers.some((likedPlayer) => likedPlayer.id === player.id),
  )
  const outgoingLikes = likedPlayers.filter((player) => !player.likedYou)

  const sections = [
    { title: 'Мэтчи', players: matches, liked: true, showSteam: true, empty: 'Пока нет взаимных лайков.' },
    { title: 'Лайки тебе', players: incomingLikes, liked: false, showSteam: false, empty: 'Пока нет новых лайков.' },
    { title: 'Лайкнутые тобой', players: outgoingLikes, liked: true, showSteam: false, empty: 'Здесь появятся игроки, которым ты поставил лайк и ещё ждёшь ответа.' },
  ]

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-8 sm:py-14">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">Лайки и мэтчи</h1>
        <button
          type="button"
          className="rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium hover:border-orange-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
          onClick={onOpenSearch}
        >
          Вернуться к поиску
        </button>
      </div>

      {sections.map((section) => (
        <section key={section.title} aria-label={section.title} className="mt-8">
          <h2 className="text-xl font-semibold">{section.title} ({section.players.length})</h2>
          {section.players.length > 0 ? (
            <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {section.players.map((player) => (
                <li key={player.id}>
                  <PlayerCard
                    player={player}
                    liked={section.liked}
                    steamUrl={section.showSteam ? player.steamUrl : undefined}
                    onToggleLike={onToggleLike}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 rounded-xl border border-slate-800 bg-slate-900 p-4 text-sm text-slate-300">
              {section.empty}
            </p>
          )}
        </section>
      ))}
    </main>
  )
}
