import { getRankMedal } from '../rankMedals'

const iconPath = 'https://www.opendota.com/assets/images/dota2/rank_icons'

export default function RankMedal({ mmr }: { mmr: number }) {
  const medal = getRankMedal(mmr)
  if (!medal) {
    return <p className="text-sm text-slate-400">Ранг не указан</p>
  }

  let backgroundImage = `url(${iconPath}/rank_icon_${medal.icon}.png)`
  if (medal.stars > 0) {
    backgroundImage = `url(${iconPath}/rank_star_${medal.stars}.png), ${backgroundImage}`
  }

  return (
    <div className="flex items-center gap-1.5" title="Ориентировочный ранг по MMR">
      <span
        aria-hidden="true"
        className="size-10 shrink-0 bg-contain bg-center bg-no-repeat"
        style={{ backgroundImage }}
      />
      <div className="text-xs leading-4 text-slate-300">
        <p className="font-semibold text-slate-100">{medal.name}</p>
        <p>{mmr.toLocaleString('ru-RU')} MMR</p>
      </div>
    </div>
  )
}
