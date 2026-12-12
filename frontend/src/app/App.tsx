import { useState } from 'react'
import { Heart, LogIn, Search, UserRound } from 'lucide-react'
import { players } from '../features/discovery/players'
import type { Player } from '../features/discovery/players'
import ReportDialog from '../features/reports/ReportDialog'
import AuthPage from '../pages/AuthPage'
import DiscoveryPage from '../pages/DiscoveryPage'
import LikesPage from '../pages/LikesPage'
import ProfilePage from '../pages/ProfilePage'
import type { Profile } from '../pages/ProfilePage'

export default function App() {
  const [page, setPage] = useState('discovery')
  const [profile, setProfile] = useState<Partial<Profile>>({})
  const [likedIds, setLikedIds] = useState<string[]>([])
  const [reportTarget, setReportTarget] = useState<Player | null>(null)
  const [reports, setReports] = useState<Record<string, string>>({})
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
    <>
      <header className="border-b border-line bg-[#111215]">
        <div className="wrapper flex flex-wrap items-center justify-between">
          <button type="button" className="brand" onClick={() => setPage('discovery')}>
            <img src="/partyup.svg" alt="" className="size-9" />
            <span>Party<span className="text-accent">Up</span></span>
          </button>
          <nav aria-label="Разделы" className="navigation">
            <button type="button" aria-pressed={page === 'discovery'} onClick={() => setPage('discovery')}>
              <Search size={19} /> Поиск
            </button>
            <button type="button" aria-pressed={page === 'likes'} onClick={() => setPage('likes')}>
              <Heart size={19} /> Лайки и мэтчи
              {matches.length > 0 && <span className="count">{matches.length}</span>}
            </button>
            <button type="button" aria-pressed={page === 'profile'} onClick={() => setPage('profile')}>
              <UserRound size={19} /> Моя анкета
            </button>
          </nav>
          <button type="button" className="primary" aria-pressed={page === 'auth'} onClick={() => setPage('auth')}>
            <LogIn size={18} /> Войти
          </button>
        </div>
      </header>

      {page === 'discovery' && (
        <DiscoveryPage
          likedIds={likedIds}
          matches={matches}
          onToggleLike={toggleLike}
          onReport={setReportTarget}
        />
      )}
      {page === 'likes' && (
        <LikesPage
          matches={matches}
          likedPlayers={likedPlayers}
          onToggleLike={toggleLike}
          onReport={setReportTarget}
          onOpenSearch={() => setPage('discovery')}
        />
      )}
      {page === 'profile' && <ProfilePage profile={profile} onSave={setProfile} />}
      {page === 'auth' && (
        <AuthPage onRegister={(steamUrl) => setProfile((previous) => ({ ...previous, steamUrl }))} />
      )}
      {reportTarget && (
        <ReportDialog
          nickname={reportTarget.nickname}
          savedReason={reports[reportTarget.id]}
          onSave={(reason) => setReports({ ...reports, [reportTarget.id]: reason })}
          onClose={() => setReportTarget(null)}
        />
      )}
    </>
  )
}
