import { useState } from 'react'
import { Heart, LogIn, Search, UserRound } from 'lucide-react'
import { players } from '../features/discovery/players'
import type { Player } from '../features/discovery/players'
import ReportDialog from '../features/reports/ReportDialog'
import { demoReports } from '../features/reports/reports'
import type { Decision, Report } from '../features/reports/reports'
import AdminPage from '../pages/AdminPage'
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
  const [reports, setReports] = useState<Report[]>(import.meta.env.DEV ? demoReports : [])
  const [blockedIds, setBlockedIds] = useState<string[]>([])
  const visiblePlayers = players.filter((player) => !blockedIds.includes(player.id))
  const myReports = reports.filter((report) => report.mine)
  const openReport = myReports.find((report) => report.playerId === reportTarget?.id && !report.decision)
  const likedPlayers: Player[] = []

  for (const id of likedIds) {
    const player = visiblePlayers.find((player) => player.id === id)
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

  function addReport(reason: string) {
    if (!reportTarget || openReport) return
    const report: Report = {
      id: reports.length + 1,
      playerId: reportTarget.id,
      nickname: reportTarget.nickname,
      author: profile.nickname || 'Демо-игрок',
      mine: true,
      reason,
      createdAt: Date.now(),
    }
    setReports([report, ...reports])
  }

  function resolveReport(id: number, decision: Decision, reply: string, block: boolean) {
    const target = reports.find((report) => report.id === id)
    if (!target || target.decision) return
    setReports(reports.map((report) =>
      report.id === id ? { ...report, decision, reply, unread: report.mine } : report,
    ))
    if (block && decision === 'Нарушение подтверждено') {
      setBlockedIds([...blockedIds, target.playerId])
    }
  }

  function markRead() {
    setReports(reports.map((report) => report.unread ? { ...report, unread: false } : report))
  }

  if (import.meta.env.DEV && page === 'admin') {
    return (
      <AdminPage
        reports={reports}
        blockedIds={blockedIds}
        onResolve={resolveReport}
        onUnblock={(id) => setBlockedIds(blockedIds.filter((blockedId) => blockedId !== id))}
        onLogout={() => setPage('profile')}
      />
    )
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
          players={visiblePlayers}
          likedIds={likedIds}
          matches={matches}
          onToggleLike={toggleLike}
          onReport={setReportTarget}
        />
      )}
      {page === 'likes' && (
        <LikesPage
          players={visiblePlayers}
          matches={matches}
          likedPlayers={likedPlayers}
          onToggleLike={toggleLike}
          onReport={setReportTarget}
          onOpenSearch={() => setPage('discovery')}
        />
      )}
      {page === 'profile' && (
        <ProfilePage profile={profile} onSave={setProfile} reports={myReports} onRead={markRead} />
      )}
      {page === 'auth' && (
        <AuthPage
          onAdminLogin={() => setPage('admin')}
          onRegister={(steamUrl) => setProfile((previous) => ({ ...previous, steamUrl }))}
        />
      )}
      {reportTarget && (
        <ReportDialog
          nickname={reportTarget.nickname}
          savedReason={openReport?.reason}
          onSave={addReport}
          onClose={() => setReportTarget(null)}
        />
      )}
    </>
  )
}
