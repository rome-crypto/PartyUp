import { useRef, useState } from 'react'
import { Flag, X } from 'lucide-react'
import { statuses } from './reports'
import type { MyReport } from './reports'

type Props = {
  reports: MyReport[]
  blockedIds: string[]
  names: Record<string, string>
  onUnblock: (id: string) => Promise<void>
  onRefresh: () => void
  loading: boolean
  error: string
}

export default function MyReports({ reports, blockedIds, names, onUnblock, onRefresh, loading, error }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [blocks, setBlocks] = useState(false)
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')

  function open(showBlocks: boolean) {
    setBlocks(showBlocks)
    setMessage('')
    dialog.current?.showModal()
    onRefresh()
  }

  async function unblock(id: string) {
    setPending(true)
    setMessage('')
    try {
      await onUnblock(id)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Не удалось снять блокировку.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" className="secondary" onClick={() => open(false)} aria-haspopup="dialog">
        <Flag size={16} /> Мои жалобы
      </button>
      <button type="button" className="secondary" onClick={() => open(true)} aria-haspopup="dialog">
        Мои блокировки
      </button>
      <dialog ref={dialog} aria-labelledby="history-title" className="panel m-auto w-[92%] max-w-xl text-zinc-50 backdrop:bg-black/70">
        <div className="flex items-center justify-between gap-2">
          <h2 id="history-title">{blocks ? 'Мои блокировки' : 'Мои жалобы'}</h2>
          <button type="button" aria-label="Закрыть" className="rounded-lg p-2 hover:bg-white/10" onClick={() => dialog.current?.close()}>
            <X size={20} />
          </button>
        </div>
        {loading && <p role="status">Обновляем список…</p>}
        {(message || error) && <p role="alert" className="text-orange-300">{message || error}</p>}
        {!loading && !error && (blocks ? blockedIds : reports).length === 0 && (
          <p className="mt-4 text-muted">{blocks ? 'Ты никого не заблокировал.' : 'Ты ещё не отправлял жалоб.'}</p>
        )}
        <ul className="mt-3 max-h-[60dvh] divide-y divide-line overflow-auto wrap-anywhere">
          {blocks ? blockedIds.map((id) => (
            <li key={id} className="flex flex-wrap items-center justify-between gap-3 py-4">
              <span>{names[id] || id}</span>
              <button className="secondary" disabled={pending || loading} onClick={() => unblock(id)}>Разблокировать</button>
            </li>
          )) : reports.map((report) => (
            <li key={report.id} className="space-y-2 py-4">
              <h3 className="font-bold">На игрока {names[report.reported_profile_id] || report.reported_profile_id}</h3>
              <p className="text-sm text-accent">{statuses[report.status] ?? report.status}</p>
              <p className="text-xs text-muted">{new Date(report.created_at).toLocaleString('ru-RU')}</p>
              <p className="whitespace-pre-wrap">{report.reason}</p>
              {report.reply && (
                <div className="space-y-2 rounded-lg bg-black/20 p-3">
                  <strong>Ответ администратора</strong>
                  {report.resolved_at && <p className="text-xs text-muted">{new Date(report.resolved_at).toLocaleString('ru-RU')}</p>}
                  <p className="whitespace-pre-wrap">{report.reply}</p>
                </div>
              )}
            </li>
          ))}
        </ul>
      </dialog>
    </div>
  )
}
