import { ArrowLeft } from 'lucide-react'
import PlayerCard from '../features/discovery/PlayerCard'
import { players } from '../features/discovery/players'
import type { Player } from '../features/discovery/players'

type Props = {
  matches: Player[]
  likedPlayers: Player[]
  onToggleLike: (id: string) => void
  onReport: (player: Player) => void
  onOpenSearch: () => void
}

export default function LikesPage({ matches, likedPlayers, onToggleLike, onReport, onOpenSearch }: Props) {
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
    <main className="wrapper">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1>Лайки и мэтчи</h1>
        <button
          type="button"
          className="secondary"
          onClick={onOpenSearch}
        >
          <ArrowLeft size={17} /> К поиску
        </button>
      </div>

      {sections.map((section) => (
        <section key={section.title} aria-label={section.title} className="mt-8">
          <h2>{section.title} <span className="count">{section.players.length}</span></h2>
          {section.players.length > 0 ? (
            <ul className="players mt-4">
              {section.players.map((player) => (
                <li key={player.id}>
                  <PlayerCard
                    player={player}
                    liked={section.liked}
                    steamUrl={section.showSteam ? player.steamUrl : undefined}
                    onToggleLike={onToggleLike}
                    onReport={onReport}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <p className="panel mt-4 text-sm text-muted">
              {section.empty}
            </p>
          )}
        </section>
      ))}
    </main>
  )
}
