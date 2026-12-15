import { useEffect, useState } from 'react'
import { Heart, LogOut, Search, UserRound } from 'lucide-react'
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
import { profileError, requestProfile } from '../features/profile/profile'
import type { Profile } from '../features/profile/profile'
import { logout, restoreSession } from '../features/auth/auth'
import type { Session } from '../features/auth/auth'
import { ApiError } from '../shared/api/client'

export default function App() {
  const [session, setSession] = useState<Session | null>(restoreSession)
  const [notice, setNotice] = useState('')
  const [steamUrl, setSteamUrl] = useState('')
  const [admin, setAdmin] = useState(false)
  const [pending, setPending] = useState(false)

  useEffect(() => {
    try {
      if (session) sessionStorage.setItem('partyup.session', JSON.stringify(session))
      else sessionStorage.removeItem('partyup.session')
    } catch {
      // Если браузер запретил хранилище, вход действует до обновления страницы.
    }
  }, [session])

  function clearSession(message: string) {
    setSession(null)
    setSteamUrl('')
    setNotice(message)
  }

  useEffect(() => {
    if (!session || pending) return
    const timer = window.setTimeout(() => {
      clearSession('Сессия истекла. Войди снова.')
    }, session.expiresAt - Date.now())
    return () => window.clearTimeout(timer)
  }, [session, pending])

  async function signOut() {
    if (!session || pending) return
    setPending(true)
    try {
      await logout(session.token)
      clearSession('')
    } catch (error) {
      const expired = error instanceof ApiError && error.status === 401
      clearSession(expired ? 'Сессия истекла. Войди снова.' : 'Локальный выход выполнен. Сервер не подтвердил отзыв сессии.')
    } finally {
      setPending(false)
    }
  }

  function expire() {
    clearSession('Сессия истекла. Войди снова.')
  }

  if (import.meta.env.DEV && admin) {
    return <PlayerApp token="" onExpired={expire} steamUrl="" admin onLogout={() => setAdmin(false)} pending={false} />
  }

  if (!session) {
    return (
      <AuthPage
        notice={notice}
        onAdminLogin={() => setAdmin(true)}
        onLogin={(next, steam) => {
          setSteamUrl(steam)
          setSession(next)
          setNotice('')
        }}
      />
    )
  }

  return <PlayerApp token={session.token} onExpired={expire} steamUrl={steamUrl} onLogout={signOut} pending={pending} />
}

type PlayerProps = {
  token: string
  onExpired: () => void
  admin?: boolean
  steamUrl: string
  onLogout: () => void
  pending: boolean
}

function PlayerApp({ token, onExpired, admin, steamUrl, onLogout, pending }: PlayerProps) {
  const [page, setPage] = useState('profile')
  const [profile, setProfile] = useState<Profile | null>()
  const [loadError, setLoadError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    if (!token) return
    let active = true
    setLoadError('')
    requestProfile(token, 'GET').then((result) => {
      if (active) setProfile(result)
    }).catch((error) => {
      if (!active) return
      if (error instanceof ApiError && error.status === 401) onExpired()
      else if (error instanceof ApiError && error.status === 404) setProfile(null)
      else setLoadError(profileError(error))
    })
    return () => { active = false }
  }, [token, retry])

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
      author: profile?.nickname || 'Демо-игрок',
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

  if (import.meta.env.DEV && admin) {
    return (
      <AdminPage
        reports={reports}
        blockedIds={blockedIds}
        onResolve={resolveReport}
        onUnblock={(id) => setBlockedIds(blockedIds.filter((blockedId) => blockedId !== id))}
        onLogout={onLogout}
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
          <button type="button" className="primary" disabled={pending} onClick={onLogout}>
            <LogOut size={18} /> {pending ? 'Выходим…' : 'Выйти'}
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
        profile === undefined ? (
          <main className="wrapper profile">
            {loadError ? (
              <>
                <p role="alert">{loadError}</p>
                <button className="primary mt-4" onClick={() => setRetry(retry + 1)}>Повторить загрузку</button>
              </>
            ) : <p role="status">Загружаем анкету…</p>}
          </main>
        ) : (
          <ProfilePage
            profile={profile}
            steamUrl={steamUrl}
            token={token}
            onExpired={onExpired}
            onSave={setProfile}
            reports={myReports}
            onRead={markRead}
          />
        )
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
