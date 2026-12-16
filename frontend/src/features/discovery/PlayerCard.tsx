import { useState } from 'react'
import { Cross, Flag, Globe2, Heart, Languages, Mic, MicOff, CircleHelp, Shield, Sword, Swords, WandSparkles } from 'lucide-react'
import RankMedal from '../../shared/ui/RankMedal'
import steamIcon from '../../shared/ui/steam.svg'
import type { Player } from './players'

type Props = {
  player: Player
  liked: boolean
  showMatch?: boolean
  steamUrl?: string
  likePending: boolean
  onLike: (id: string) => void
  onReport: (player: Player) => void
}

const roles = {
  'Керри': { icon: Swords, style: 'bg-red-400/10 text-red-300' },
  'Мид': { icon: Sword, style: 'bg-amber-400/10 text-amber-300' },
  'Оффлейн': { icon: Shield, style: 'bg-sky-400/10 text-sky-300' },
  'Поддержка': { icon: WandSparkles, style: 'bg-violet-400/12 text-violet-300' },
  'Полная поддержка': { icon: Cross, style: 'bg-teal-400/10 text-teal-300' },
}

export default function PlayerCard({ player, liked, showMatch, steamUrl, likePending, onLike, onReport }: Props) {
  const [failedAvatar, setFailedAvatar] = useState('')
  const MicIcon = player.hasMicrophone == null ? CircleHelp : player.hasMicrophone ? Mic : MicOff
  let micLabel = 'Микрофон не указан'
  if (player.hasMicrophone === true) micLabel = 'Есть микрофон'
  if (player.hasMicrophone === false) micLabel = 'Без микрофона'

  return (
    <article className="player-card">
      <header className="relative flex items-center gap-3.5 pr-14">
        {player.avatarUrl && player.avatarUrl !== failedAvatar ? (
          <img className="size-12 shrink-0 rounded-full object-cover" alt="" src={player.avatarUrl}
            referrerPolicy="no-referrer" onError={() => setFailedAvatar(player.avatarUrl ?? '')} />
        ) : (
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-accent font-bold text-black">
            {player.nickname.slice(0, 2).toUpperCase()}
          </span>
        )}
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="min-w-0 text-xl font-extrabold tracking-tight wrap-anywhere">{player.nickname}</h3>
            <span role="img" aria-label={micLabel} title={micLabel} className={player.hasMicrophone ? 'shrink-0 text-accent' : 'shrink-0 text-muted'}>
              <MicIcon size={16} />
            </span>
            {steamUrl && (
              <a
                href={steamUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Профиль Steam игрока ${player.nickname}`}
                title="Открыть профиль Steam"
                className="shrink-0 rounded-full bg-sky-700 hover:bg-sky-500"
              >
                <img src={steamIcon} alt="" className="size-8" />
              </a>
            )}
          </div>
          {player.age != null && <p className="text-sm text-muted">Возраст · {player.age}</p>}
          {player.mmr === null ? <span className="text-sm text-muted">MMR не указан</span> : <RankMedal mmr={player.mmr} />}
        </div>
      </header>

      {showMatch && <p className="mt-3 text-sm font-bold text-accent">У вас мэтч</p>}
      <ul className="mt-4 flex flex-wrap gap-2" aria-label="Игровые позиции">
        {player.positions.map((position) => {
          const { icon: Icon, style } = roles[position]
          return (
            <li key={position} className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-bold ${style}`}>
              <Icon size={15} /> {position}
            </li>
          )
        })}
      </ul>
      <p className="my-4 flex-1 text-[15px] leading-relaxed text-zinc-300 wrap-anywhere">{player.bio}</p>

      <footer className="flex items-center justify-between gap-2 border-t border-line pt-4 max-[370px]:flex-wrap">
        <div className="flex min-w-0 flex-1 flex-wrap gap-x-4 gap-y-1 text-[13px] font-medium text-muted wrap-anywhere max-[370px]:basis-full">
          <span className="inline-flex items-center gap-1.5"><Globe2 size={16} /> {player.region}</span>
          <span className="inline-flex items-center gap-1.5"><Languages size={16} /> {player.language}</span>
        </div>
        <button
          type="button"
          className="grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-red-400/10 hover:text-red-300"
          aria-label={`Пожаловаться на ${player.nickname} или заблокировать`}
          aria-haspopup="dialog"
          title="Пожаловаться или заблокировать"
          onClick={() => onReport(player)}
        >
          <Flag size={17} />
        </button>
        <button
          type="button"
          className="like max-[370px]:flex-1 disabled:cursor-default"
          disabled={likePending}
          onClick={() => onLike(player.id)}
          aria-pressed={liked}
          aria-label={`${liked ? 'Снять лайк' : 'Поставить лайк'} — ${player.nickname}`}
          title={liked ? 'Снять лайк' : 'Поставить лайк'}
        >
          <Heart size={18} fill={liked ? 'currentColor' : 'none'} />
          <span role="status">{liked ? 'Снять лайк' : 'Лайк'}</span>
        </button>
      </footer>
    </article>
  )
}
