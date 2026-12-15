import { useState } from 'react'
import type { FormEvent } from 'react'
import { LogOut, ShieldCheck } from 'lucide-react'
import { players } from '../features/discovery/players'
import ReportDetails from '../features/reports/ReportDetails'
import { demoReports } from '../features/reports/reports'
import type { Decision, Report } from '../features/reports/reports'

type Props = {
  reports: Report[]
  blockedIds: string[]
  onResolve: (id: number, decision: Decision, reply: string, block: boolean) => void
  onUnblock: (id: string) => void
  onLogout: () => void
}

function ReviewForm({ report, blocked, onResolve }: {
  report: Report
  blocked: boolean
  onResolve: Props['onResolve']
}) {
  const [decision, setDecision] = useState<Decision>()
  const [reply, setReply] = useState('')

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!decision || !reply.trim()) return
    const block = new FormData(event.currentTarget).has('block')
    onResolve(report.id, decision, reply.trim(), block)
  }

  return (
    <form onSubmit={submit} className="mt-5 space-y-4 border-t border-line pt-4">
      <fieldset className="flex flex-wrap gap-3">
        <legend className="mb-2 text-muted">Решение</legend>
        <label className="flex items-center gap-2">
          <input type="radio" name="decision" onChange={() => setDecision('Нарушение подтверждено')} />
          Нарушение подтверждено
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" name="decision" onChange={() => setDecision('Отклонена')} />
          Отклонена
        </label>
      </fieldset>
      {blocked && <p className="text-orange-300">Игрок уже заблокирован</p>}
      {!blocked && decision === 'Нарушение подтверждено' && (
        <label className="flex items-center gap-2 text-orange-300">
          <input type="checkbox" name="block" /> Заблокировать игрока {report.nickname}
        </label>
      )}
      <label className="block">
        Ответ автору жалобы
        <textarea className="field" rows={3} value={reply} required
          placeholder="Объясни решение. После отправки изменить ответ нельзя."
          onChange={(event) => setReply(event.target.value)} />
      </label>
      <button type="submit" className="primary disabled:cursor-not-allowed disabled:opacity-50" disabled={!decision || !reply.trim()}>
        Ответить и закрыть
      </button>
    </form>
  )
}

function DemoQueue({ reports, blockedIds, onResolve, onUnblock, onLogout }: Props) {
  const [tab, setTab] = useState('Открытые')
  const [notice, setNotice] = useState('')
  const open = reports.filter((report) => !report.decision)
  const closed = reports.filter((report) => report.decision)
  const blocked = players.filter((player) => blockedIds.includes(player.id))
  const tabs = [
    { name: 'Открытые', count: open.length },
    { name: 'Закрытые', count: closed.length },
    { name: 'Блокировки', count: blocked.length },
  ]
  const visible = tab === 'Открытые' ? open : closed

  return (
    <main className="wrapper max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-sm font-bold text-accent">
          <ShieldCheck size={20} /> Администратор · Демо
        </span>
        <button type="button" className="secondary" onClick={onLogout}><LogOut size={16} /> Выйти</button>
      </div>
      <h1 className="mt-6">Жалобы игроков</h1>
      <div className="my-5 flex flex-wrap gap-2">
        {tabs.map(({ name, count }) => (
          <button type="button" key={name} aria-pressed={tab === name}
            className="secondary px-3 aria-pressed:border-accent/50 aria-pressed:text-accent"
            onClick={() => {
              setTab(name)
              setNotice('')
            }}>
            {name} <span className="count">{count}</span>
          </button>
        ))}
      </div>
      {notice && <p role="status" className="mb-4 text-sm text-accent">{notice}</p>}
      {tab === 'Блокировки' ? (
        <ul className="space-y-3">
          {!blocked.length && <li className="panel text-muted">Заблокированных игроков нет.</li>}
          {blocked.map((player) => (
            <li key={player.id} className="panel flex flex-wrap items-center justify-between gap-3">
              <strong>{player.nickname}</strong>
              <button type="button" className="secondary" onClick={() => {
                onUnblock(player.id)
                setNotice(`Блокировка снята с ${player.nickname}`)
              }}>Разблокировать</button>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="space-y-4">
          {!visible.length && <li className="panel text-muted">Здесь пока нет жалоб.</li>}
          {visible.map((report) => (
            <li key={report.id} className="panel">
              <ReportDetails report={report} />
              {!report.decision && (
                <ReviewForm report={report} blocked={blockedIds.includes(report.playerId)}
                  onResolve={(id, decision, reply, block) => {
                    onResolve(id, decision, reply, block)
                    setNotice(`Жалоба на ${report.nickname} закрыта. Ответ отправлен автору.`)
                  }} />
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}

export default function DemoAdmin({ onLogout }: { onLogout: () => void }) {
  const [reports, setReports] = useState<Report[]>(demoReports)
  const [blockedIds, setBlockedIds] = useState<string[]>([])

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

  return (
    <DemoQueue
      reports={reports}
      blockedIds={blockedIds}
      onResolve={resolveReport}
      onUnblock={(id) => setBlockedIds(blockedIds.filter((blockedId) => blockedId !== id))}
      onLogout={onLogout}
    />
  )
}
