import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ShieldCheck } from 'lucide-react'
import ReportDetails from '../features/reports/ReportDetails'
import type { AdminBlock, AdminReport, Decision } from '../features/reports/reports'
import { ApiError, apiRequest } from '../shared/api/client'

type ReviewProps = {
  report: AdminReport
  pending: boolean
  onResolve: (decision: Decision) => void
}

function ReviewForm({ report, pending, onResolve }: ReviewProps) {
  const [status, setStatus] = useState<Decision['status']>()
  const [reply, setReply] = useState('')
  const [hours, setHours] = useState('')

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!status || !reply.trim() || pending) return
    const decision: Decision = { status, reply: reply.trim() }
    if (status === 'approved') decision.block_hours = Number(hours)
    onResolve(decision)
  }

  return (
    <form onSubmit={submit} className="mt-5 border-t border-line pt-4">
      <fieldset disabled={pending} className="min-w-0 space-y-4">
        <legend className="mb-3 font-bold">Решение</legend>
        <div className="flex flex-wrap gap-4">
          <label className="flex items-center gap-2">
            <input type="radio" name="decision" onChange={() => setStatus('approved')} />
            Подтвердить и заблокировать
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="decision" onChange={() => setStatus('rejected')} />
            Отклонить
          </label>
        </div>
        {status === 'approved' && (
          <label className="block wrap-anywhere text-orange-300">
            Срок блокировки {report.reported_nickname} в часах (1–8760)
            <input className="field" type="number" min={1} max={8760} step={1} required
              value={hours} onChange={(event) => setHours(event.target.value)} />
          </label>
        )}
        <label className="block">
          Ответ автору жалобы
          <textarea className="field" rows={3} value={reply} required maxLength={1000}
            placeholder="Объясни решение. После отправки изменить ответ нельзя."
            onChange={(event) => setReply(event.target.value)} />
        </label>
        <button className="primary disabled:opacity-50" disabled={!status || !reply.trim()}>
          Ответить и закрыть
        </button>
      </fieldset>
    </form>
  )
}

const limit = 10

export default function AdminPage({ token, onExpired }: { token: string; onExpired: () => void }) {
  const [reports, setReports] = useState<AdminReport[]>([])
  const [blocks, setBlocks] = useState<AdminBlock[]>([])
  const [showBlocks, setShowBlocks] = useState(false)
  const [offset, setOffset] = useState(0)
  const [refresh, setRefresh] = useState(0)
  const [pending, setPending] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  function handleError(error: unknown) {
    if (error instanceof ApiError) {
      if (error.status === 401) return onExpired()
      if (error.status === 409) return setError('Жалоба уже закрыта. Обнови очередь.')
      if (error.status === 403 && error.detail === 'Administrator required') {
        setReports([])
        setBlocks([])
        return setError('Нет прав администратора.')
      }
      if (error.status === 403) return setError('Нельзя рассматривать жалобу на себя или снимать собственную блокировку.')
    }
    setError(error instanceof Error ? error.message : 'Не удалось выполнить действие.')
  }

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    setReports([])
    setBlocks([])
    async function load() {
      try {
        if (showBlocks) {
          const result = await apiRequest<AdminBlock[]>('/admin/blocks', { token })
          if (active) setBlocks(result ?? [])
        } else {
          const path = `/admin/reports?limit=${limit + 1}&offset=${offset}`
          const result = await apiRequest<AdminReport[]>(path, { token })
          if (active) setReports(result ?? [])
        }
      } catch (error) {
        if (active) handleError(error)
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [token, showBlocks, offset, refresh])

  async function submitAction(path: string, decision?: Decision) {
    if (pending) return
    setPending(true)
    setNotice('')
    setError('')
    try {
      await apiRequest(path, { token, method: decision ? 'POST' : 'DELETE', body: decision })
      if (decision) {
        setNotice('Жалоба закрыта. Ответ доступен автору.')
        if (reports.length === 1 && offset > 0) setOffset(offset - limit)
      } else {
        setNotice('Блокировка снята.')
      }
      setRefresh((value) => value + 1)
    } catch (error) {
      handleError(error)
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="wrapper max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2"><ShieldCheck className="text-accent" /> Модерация</h1>
        <button className="secondary" disabled={pending || loading} onClick={() => {
          setNotice('')
          setRefresh(refresh + 1)
        }}>Обновить</button>
      </div>
      <div className="my-5 flex flex-wrap gap-2">
        {['Открытые жалобы', 'Блокировки'].map((title, index) => (
          <button key={title} className="secondary aria-pressed:border-accent/50 aria-pressed:text-accent"
            aria-pressed={showBlocks === (index === 1)} disabled={pending}
            onClick={() => {
              setShowBlocks(index === 1)
              setOffset(0)
              setNotice('')
            }}>{title}</button>
        ))}
      </div>
      {notice && <p role="status" className="mb-4 text-accent">{notice}</p>}
      {error && <p role="alert" className="mb-4 text-orange-300">{error}</p>}
      {loading ? <p role="status">Загружаем…</p> : showBlocks ? (
        <ul className="space-y-3">
          {!error && !blocks.length && <li className="panel text-muted">Активных блокировок нет.</li>}
          {blocks.map((block) => (
            <li key={block.id} className="panel flex flex-wrap items-center justify-between gap-3">
              <div className="wrap-anywhere">
                <strong>{block.nickname}</strong>
                <p className="text-sm text-muted">До {new Date(block.blocked_until).toLocaleString('ru-RU')}</p>
              </div>
              <button className="secondary" disabled={pending}
                onClick={() => submitAction('/admin/blocks/' + block.id)}>Снять блокировку</button>
            </li>
          ))}
        </ul>
      ) : (
        <>
          <ul className="space-y-4">
            {!error && !reports.length && <li className="panel text-muted">Открытых жалоб нет.</li>}
            {reports.slice(0, limit).map((report) => (
              <li key={report.id} className="panel">
                <ReportDetails report={report} />
                <ReviewForm report={report} pending={pending}
                  onResolve={(decision) => submitAction('/admin/reports/' + report.id + '/decision', decision)} />
              </li>
            ))}
          </ul>
          {(offset > 0 || reports.length > limit) && (
            <div className="mt-4 flex justify-between">
              <button className="secondary" disabled={pending || !offset} onClick={() => setOffset(offset - limit)}>Назад</button>
              <button className="secondary" disabled={pending || reports.length <= limit} onClick={() => setOffset(offset + limit)}>Далее</button>
            </div>
          )}
        </>
      )}
    </main>
  )
}
