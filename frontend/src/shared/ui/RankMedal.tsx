import { getRankMedal } from '../rankMedals'

// Изображения из https://www.opendota.com/assets/images/dota2/rank_icons
export default function RankMedal({ mmr }: { mmr: number }) {
  const medal = getRankMedal(mmr)
  if (!medal) return null

  return (
    <div className="rank" title="Ориентировочный ранг по MMR">
      <span className="font-bold text-zinc-200">{mmr.toLocaleString('ru-RU')} MMR</span>
      <span aria-hidden="true">·</span>
      <span>{medal.name}</span>
      <div className="medal">
        <img src={`/ranks/rank_icon_${medal.icon}.png`} alt="" />
        {medal.stars > 0 && <img src={`/ranks/rank_star_${medal.stars}.png`} alt="" />}
      </div>
    </div>
  )
}
