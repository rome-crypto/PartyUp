// Ориентировочные пороги MMR из таблицы сообщества Dota 2.
// https://liquipedia.net/dota2/Matchmaking/Seasonal_Rankings
const medals = [
  { name: 'Immortal', minMmr: 5620, icon: 8, pointsPerStar: 0 },
  { name: 'Divine', minMmr: 4620, icon: 7, pointsPerStar: 200 },
  { name: 'Ancient', minMmr: 3850, icon: 6, pointsPerStar: 154 },
  { name: 'Legend', minMmr: 3080, icon: 5, pointsPerStar: 154 },
  { name: 'Archon', minMmr: 2310, icon: 4, pointsPerStar: 154 },
  { name: 'Crusader', minMmr: 1540, icon: 3, pointsPerStar: 154 },
  { name: 'Guardian', minMmr: 770, icon: 2, pointsPerStar: 154 },
  { name: 'Herald', minMmr: 0, icon: 1, pointsPerStar: 154 },
]

const divisions = ['I', 'II', 'III', 'IV', 'V']

export function getRankMedal(mmr: number) {
  if (!Number.isFinite(mmr)) {
    return null
  }

  const medal = medals.find((item) => mmr >= item.minMmr)
  if (!medal) {
    return null
  }

  if (medal.pointsPerStar === 0) {
    return { name: medal.name, icon: medal.icon, stars: 0 }
  }

  const division = Math.floor((mmr - medal.minMmr) / medal.pointsPerStar)
  return {
    name: `${medal.name} ${divisions[division]}`,
    icon: medal.icon,
    stars: division + 1,
  }
}
