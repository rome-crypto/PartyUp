import steamIcon from '../../shared/ui/steam.svg'
import type { Player } from './players'

type Props = {
  player: Player
  liked: boolean
  showMatch?: boolean
  steamUrl?: string
  onToggleLike: (id: string) => void
}

export default function PlayerCard({ player, liked, showMatch, steamUrl, onToggleLike }: Props) {
  return (
    <article className="flex h-full flex-col gap-5 rounded-2xl border border-slate-800 bg-slate-900 p-5">
      <header className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className={`grid size-12 shrink-0 place-items-center rounded-xl font-mono text-lg font-bold ${player.avatarStyle}`}
        >
          {player.nickname.slice(0, 2).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="break-words text-lg font-semibold text-slate-50">{player.nickname}</h3>
          <p className="text-sm text-slate-300">
            {player.medal} · {player.mmr.toLocaleString('ru-RU')} MMR
          </p>
        </div>
        {steamUrl && (
          <a
            href={steamUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Профиль Steam игрока ${player.nickname}`}
            title="Открыть профиль Steam"
            className="grid size-12 shrink-0 place-items-center rounded-lg border border-slate-700 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-orange-400"
          >
            <img src={steamIcon} alt="" className="size-8" />
          </a>
        )}
      </header>

      <p className="flex-1 text-sm leading-6 text-slate-300">{player.bio}</p>

      <ul className="flex flex-wrap gap-2" aria-label="Игровые позиции">
        {player.positions.map((position) => (
          <li key={position} className="rounded-full bg-slate-800 px-3 py-1 text-xs font-medium text-slate-100">
            {position}
          </li>
        ))}
      </ul>

      <dl className="grid grid-cols-2 gap-3 border-t border-slate-800 pt-4 text-sm">
        <div>
          <dt className="text-slate-400">Регион</dt>
          <dd className="mt-1 text-slate-100">{player.region}</dd>
        </div>
        <div>
          <dt className="text-slate-400">Язык</dt>
          <dd className="mt-1 text-slate-100">{player.language}</dd>
        </div>
      </dl>

      <footer className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => onToggleLike(player.id)}
          data-liked={liked}
          className="rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium hover:border-orange-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 data-[liked=true]:border-orange-400 data-[liked=true]:text-orange-300"
        >
          {liked ? 'Снять лайк' : 'Поставить лайк'}
        </button>
        <span role="status" className="text-sm font-medium text-emerald-300">
          {showMatch && 'У вас мэтч'}
        </span>
      </footer>
    </article>
  )
}
