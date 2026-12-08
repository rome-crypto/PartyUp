import { useState } from 'react'
import { players } from '../features/discovery/players'
import type { Player } from '../features/discovery/players'
import AuthPage from '../pages/AuthPage'
import DiscoveryPage from '../pages/DiscoveryPage'
import LikesPage from '../pages/LikesPage'
import ProfilePage from '../pages/ProfilePage'
import type { Profile } from '../pages/ProfilePage'

const navButton = 'rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-slate-800 aria-pressed:bg-slate-800 aria-pressed:text-slate-50 focus-visible:outline-2 focus-visible:outline-orange-400'

export default function App() {
  const [page, setPage] = useState('discovery')
  const [profile, setProfile] = useState<Partial<Profile>>({})
  const [likedIds, setLikedIds] = useState<string[]>([])
  const likedPlayers: Player[] = []

  for (const id of likedIds) {
    const player = players.find((player) => player.id === id)
    if (player) {
      likedPlayers.push(player)
    }
  }

  const matches = likedPlayers.filter((player) => player.likedYou)

  function toggleLike(id: string) {
    setLikedIds((previous) => {
      if (previous.includes(id)) {
        return previous.filter((likedId) => likedId !== id)
      }
      return [id, ...previous]
    })
  }

  return (
    <div className="min-h-dvh bg-slate-950 text-slate-50 [color-scheme:dark]">
      <header className="border-b border-slate-800">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 sm:px-8">
          <span className="text-xl font-bold tracking-tight">
            Party<span className="text-orange-400">Up</span>
          </span>
          <nav aria-label="Разделы" className="flex flex-wrap gap-1">
            <button type="button" className={navButton} aria-pressed={page === 'discovery'} onClick={() => setPage('discovery')}>
              Поиск
            </button>
            <button type="button" className={navButton} aria-pressed={page === 'likes'} onClick={() => setPage('likes')}>
              Лайки и мэтчи ({matches.length})
            </button>
            <button type="button" className={navButton} aria-pressed={page === 'profile'} onClick={() => setPage('profile')}>
              Моя анкета
            </button>
            <button type="button" className={navButton} aria-pressed={page === 'auth'} onClick={() => setPage('auth')}>
              Войти
            </button>
          </nav>
        </div>
      </header>

      {page === 'discovery' && (
        <DiscoveryPage likedIds={likedIds} matches={matches} onToggleLike={toggleLike} />
      )}
      {page === 'likes' && (
        <LikesPage
          matches={matches}
          likedPlayers={likedPlayers}
          onToggleLike={toggleLike}
          onOpenSearch={() => setPage('discovery')}
        />
      )}
      {page === 'profile' && <ProfilePage profile={profile} onSave={setProfile} />}
      {page === 'auth' && (
        <AuthPage onRegister={(steamUrl) => setProfile((previous) => ({ ...previous, steamUrl }))} />
      )}
    </div>
  )
}
