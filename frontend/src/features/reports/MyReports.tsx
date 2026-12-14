import { useRef } from 'react'
import { Flag, X } from 'lucide-react'
import ReportDetails from './ReportDetails'
import type { Report } from './reports'

type Props = {
  reports: Report[]
  onRead: () => void
}

export default function MyReports({ reports, onRead }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const unread = reports.filter((report) => report.unread).length

  function openReports() {
    dialog.current?.showModal()
    onRead()
  }

  return (
    <>
      <button type="button" className="secondary" onClick={openReports} aria-haspopup="dialog">
        <Flag size={16} /> Мои жалобы
        {unread > 0 && <span className="count text-accent" aria-label={`Новых ответов: ${unread}`}>{unread}</span>}
      </button>
      <dialog ref={dialog} aria-labelledby="history-title" className="panel m-auto w-[92%] max-w-xl text-zinc-50 backdrop:bg-black/70">
        <div className="flex items-center justify-between gap-2">
          <h2 id="history-title">Мои жалобы</h2>
          <button type="button" aria-label="Закрыть" className="rounded-lg p-2 hover:bg-white/10" onClick={() => dialog.current?.close()}>
            <X size={20} />
          </button>
        </div>
        {reports.length === 0 && <p className="mt-4 text-muted">Ты ещё не отправлял жалоб.</p>}
        <ul className="mt-3 max-h-[60dvh] divide-y divide-line overflow-auto">
          {reports.map((report) => (
            <li key={report.id} className="py-4">
              <ReportDetails report={report} />
            </li>
          ))}
        </ul>
      </dialog>
    </>
  )
}
