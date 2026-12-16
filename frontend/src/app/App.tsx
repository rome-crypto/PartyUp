import { useEffect, useState } from 'react'
import { Heart, LogOut, Search, UserRound } from 'lucide-react'
import { initialSearch, loadConnections } from '../features/discovery/loadPlayers'
import MyReports from '../features/reports/MyReports'
import type { MyReport } from '../features/reports/reports'
import type { Player } from '../features/discovery/players'
import ReportDialog from '../features/reports/ReportDialog'
import AdminPage from '../pages/AdminPage'
import AuthPage from '../pages/AuthPage'
import DiscoveryPage from '../pages/DiscoveryPage'
import LikesPage from '../pages/LikesPage'
import ProfilePage from '../pages/ProfilePage'
import { profileError, requestProfile } from '../features/profile/profile'
import type { Profile } from '../features/profile/profile'
import DeleteAccount from '../features/auth/DeleteAccount'
import { logout, restoreSession } from '../features/auth/auth'
import type { Session } from '../features/auth/auth'
import { apiRequest, ApiError } from '../shared/api/client'

export default function App() {
  const [session, setSession] = useState<Session | null>(restoreSession)
  const [notice, setNotice] = useState('')
  const [steamUrl, setSteamUrl] = useState('')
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

  if (!session) {
    return (
      <AuthPage
        notice={notice}
        onLogin={(next, steam) => {
          setSteamUrl(steam)
          setSession(next)
          setNotice('')
        }}
      />
    )
  }

  return (
    <PlayerApp
      token={session.token}
      steamUrl={steamUrl}
      pending={pending}
      onLogout={signOut}
      onExpired={expire}
      onDeleted={() => clearSession('Аккаунт удалён. Можно зарегистрироваться заново.')}
    />
  )
}

type PlayerProps = {
  onDeleted: () => void
  token: string
  onExpired: () => void
  steamUrl: string
  onLogout: () => void
  pending: boolean
}

function PlayerApp({ onDeleted, token, onExpired, steamUrl, onLogout, pending }: PlayerProps) {
  const [page, setPage] = useState('profile')
  const [admin, setAdmin] = useState(false)
  const [roleError, setRoleError] = useState(false)

  useEffect(() => {
    let active = true
    apiRequest<{ role: string }>('/accounts/me', { token }).then((account) => {
      if (active) setAdmin(account?.role === 'admin')
    }).catch((error) => {
      if (!active) return
      if (error instanceof ApiError && error.status === 401) onExpired()
      else setRoleError(true)
    })
    return () => { active = false }
  }, [token])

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

  const [reportTarget, setReportTarget] = useState<Player | null>(null)
  const [reports, setReports] = useState<MyReport[]>([])
  const [blockedIds, setBlockedIds] = useState<string[]>([])
  const [names, setNames] = useState<Record<string, string>>({})
  const [lists, setLists] = useState<Awaited<ReturnType<typeof loadConnections>>>()
  const [search, setSearch] = useState(initialSearch)
  const [refresh, setRefresh] = useState(0)
  const [historyVersion, setHistoryVersion] = useState(0)
  const [historyLoading, setHistoryLoading] = useState(true)
  const [historyError, setHistoryError] = useState('')
  const [playersError, setPlayersError] = useState('')
  const [likePending, setLikePending] = useState(false)
  const [likeError, setLikeError] = useState('')

  function errorMessage(error: unknown) {
    if (error instanceof ApiError && error.status === 401) onExpired()
    if (error instanceof ApiError && error.detail === 'Temporarily blocked') return 'Аккаунт временно заблокирован.'
    return error instanceof Error ? error.message : 'Не удалось получить данные.'
  }

  useEffect(() => {
    if (!profile) return
    let active = true
    setHistoryLoading(true)
    setHistoryError('')
    Promise.all([
      apiRequest<MyReport[]>('/reports/mine', { token }),
      apiRequest<string[]>('/blocks', { token }),
    ]).then(([history, blocks]) => {
      if (!active) return
      setReports(history ?? [])
      setBlockedIds(blocks ?? [])
    }).catch((error) => {
      if (active) setHistoryError(errorMessage(error))
    }).finally(() => {
      if (active) setHistoryLoading(false)
    })
    return () => { active = false }
  }, [profile, token, historyVersion])

  useEffect(() => {
    if (!profile) return
    let active = true
    setPlayersError('')
    setLists(undefined)
    loadConnections(token).then((result) => {
      if (!active) return
      setLists(result)
      const known = [...result.incoming, ...result.outgoing, ...result.partners]
      setNames((previous) => ({ ...previous, ...Object.fromEntries(known.map((player) => [player.id, player.nickname])) }))
    }).catch((error) => {
      if (active) setPlayersError(errorMessage(error))
    })
    return () => { active = false }
  }, [profile, token, refresh])

  const listsReady = lists && !historyError && !historyLoading
  const openReport = reports.find((report) => report.reported_profile_id === reportTarget?.id && report.status === 'open')
  const visible = (player: Player) => !blockedIds.includes(player.id)
  const matches = lists?.partners.filter(visible) ?? []
  const outgoing = lists?.outgoing.filter(visible) ?? []
  const likedIds = [...matches, ...outgoing].map((player) => player.id)

  async function addReport(reason: string) {
    if (!reportTarget || openReport) return
    try {
      const report = await apiRequest<MyReport>('/reports', {
        method: 'POST', token, body: { profile_id: reportTarget.id, reason },
      })
      if (!report) throw new Error('Сервер не подтвердил отправку жалобы.')
      setReports((previous) => [report, ...previous])
    } catch (error) {
      if (error instanceof ApiError && error.status === 409 && error.detail === 'Report already open') {
        setHistoryVersion((value) => value + 1)
        throw new Error('Жалоба на этого игрока уже рассматривается.')
      }
      throw new Error(errorMessage(error))
    }
  }

  async function changeBlock(id: string, block: boolean) {
    try {
      await apiRequest('/blocks/' + id, { token, method: block ? 'PUT' : 'DELETE' })
      setLists(undefined)
      setBlockedIds((previous) => block ? [id, ...previous] : previous.filter((item) => item !== id))
      setReportTarget(null)
      setHistoryVersion((value) => value + 1)
      setRefresh((value) => value + 1)
    } catch (error) {
      throw new Error(errorMessage(error))
    }
  }

  function openLikes() {
    setLikeError('')
    setLists(undefined)
    setRefresh((value) => value + 1)
    setPage('likes')
  }

  async function sendLike(id: string) {
    if (likePending || likedIds.includes(id)) return
    setLikePending(true)
    setLikeError('')
    try {
      const result = await apiRequest<{ liked: boolean }>('/matches/likes/' + id, { token, method: 'POST' })
      if (!result?.liked) throw new Error('Сервер не подтвердил лайк.')
      setLists(undefined)
      setRefresh((value) => value + 1)
    } catch (error) {
      setLikeError(errorMessage(error))
    } finally {
      setLikePending(false)
    }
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
            <button type="button" aria-pressed={page === 'likes'} onClick={openLikes}>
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

      {page === 'profile' && admin && (
        <div className="wrapper pt-4">
          <button className="secondary" onClick={() => setPage('admin')}>Модерация</button>
        </div>
      )}
      {page === 'profile' && roleError && (
        <p role="alert" className="wrapper text-orange-300">Не удалось проверить роль. Обнови страницу.</p>
      )}
      {page === 'admin' && admin && <AdminPage token={token} onExpired={onExpired} />}
      {page !== 'profile' && page !== 'admin' && !listsReady && (
        <main className="wrapper">
          {profile === null ? <p>Сначала создай анкету в разделе «Моя анкета».</p> :
            loadError || historyError || playersError ? (
              <>
                <p role="alert">{loadError || historyError || playersError}</p>
                <button className="secondary mt-3" onClick={() => {
                  if (loadError) setRetry(retry + 1)
                  if (historyError) setHistoryVersion(historyVersion + 1)
                  if (playersError) setRefresh(refresh + 1)
                }}>Повторить загрузку</button>
              </>
            ) : <p role="status">Загружаем игроков…</p>}
        </main>
      )}
      {page !== 'profile' && page !== 'admin' && likeError && <p role="alert" className="wrapper text-orange-300">{likeError}</p>}
      {page === 'discovery' && listsReady && (
        <DiscoveryPage
          token={token}
          search={search}
          onSearch={setSearch}
          onExpired={onExpired}
          micRequired={profile?.preferences?.mic_required ?? false}
          likedIds={likedIds}
          matches={matches}
          likePending={likePending}
          onLike={sendLike}
          onReport={(player) => {
            setNames((previous) => ({ ...previous, [player.id]: player.nickname }))
            setReportTarget(player)
          }}
        />
      )}
      {page === 'likes' && listsReady && (
        <LikesPage
          incomingLikes={lists.incoming.filter(visible)}
          matches={matches}
          outgoingLikes={outgoing}
          likePending={likePending}
          onLike={sendLike}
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
            onSave={(saved) => {
              setProfile(saved)
              setSearch(initialSearch)
            }}
          >
            {profile && (
              <MyReports
                reports={reports}
                blockedIds={blockedIds}
                names={names}
                loading={historyLoading}
                error={historyError}
                onRefresh={() => setHistoryVersion(historyVersion + 1)}
                onUnblock={(id) => changeBlock(id, false)}
              />
            )}
          </ProfilePage>
        )
      )}
      {page === 'profile' && <DeleteAccount token={token} onDeleted={onDeleted} onExpired={onExpired} />}
      {reportTarget && (
        <ReportDialog
          nickname={reportTarget.nickname}
          savedReason={openReport?.reason}
          onSave={addReport}
          onBlock={() => changeBlock(reportTarget.id, true)}
          onClose={() => setReportTarget(null)}
        />
      )}
    </>
  )
}
