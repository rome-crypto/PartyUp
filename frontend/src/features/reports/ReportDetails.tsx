import type { AdminReport } from './reports'

export default function ReportDetails({ report }: { report: AdminReport }) {
  return (
    <div className="space-y-3 wrap-anywhere">
      <h2>На игрока {report.reported_nickname}</h2>
      <p className="text-sm text-muted">
        От {report.reporter_nickname} · {new Date(report.created_at).toLocaleString('ru-RU')}
      </p>
      <p className="whitespace-pre-wrap rounded-lg bg-black/20 p-4">{report.reason}</p>
      <p>Steam ID игрока · <strong>{report.reported_steam_id || 'Не указан'}</strong></p>
      <p className="text-sm text-muted">Если жалоба касается чужого Steam ID, проверь сведения перед решением. Количество жалоб не доказывает нарушение.</p>
    </div>
  )
}
