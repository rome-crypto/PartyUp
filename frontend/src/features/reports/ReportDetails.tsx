import type { Report } from './reports'

export default function ReportDetails({ report }: { report: Report }) {
  return (
    <div className="space-y-3 text-sm wrap-anywhere">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-extrabold">На игрока {report.nickname}</h3>
        <span className={report.decision ? 'text-muted' : 'text-accent'}>
          {report.decision ?? 'На рассмотрении'}
        </span>
      </div>
      <p className="text-xs text-muted">
        Автор — {report.author} · {new Date(report.createdAt).toLocaleString('ru-RU')}
      </p>
      <p className="whitespace-pre-wrap">{report.reason}</p>
      {report.reply && (
        <div className="rounded-lg bg-black/20 p-4">
          <p className="mb-1 font-bold text-accent">Ответ администратора</p>
          <p className="whitespace-pre-wrap">{report.reply}</p>
        </div>
      )}
    </div>
  )
}
