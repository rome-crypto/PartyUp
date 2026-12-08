import type { Player } from './players'

const mmrFormat = new Intl.NumberFormat('ru-RU')

export default function PlayerCard({ player }: { player: Player }) {
  return (
    <article className="flex h-full flex-col gap-5 rounded-2xl border border-slate-800 bg-slate-900 p-5">
      <header className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className={`grid size-12 shrink-0 place-items-center rounded-xl font-mono text-lg font-bold ${player.avatarStyle}`}
        >
          {player.nickname.slice(0, 2).toUpperCase()}
        </span>
        <div className="min-w-0">
          <h3 className="break-words text-lg font-semibold text-slate-50">{player.nickname}</h3>
          <p className="text-sm text-slate-300">
            {player.medal} · {mmrFormat.format(player.mmr)} MMR
          </p>
        </div>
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
    </article>
  )
}
