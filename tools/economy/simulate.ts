// Coin economy simulation: three player profiles through the campaign (Journey with Docks woven in) at the shipped prices.
// Usage: node tools/economy/simulate.ts
import { COINS_PER_STAR, DAILY_COINS, DAILY_STREAK_BONUS, DAILY_STREAK_MAX, FINISHES, FIRST_CLEAR_COINS, HINT_PRICE, START_COINS, THEMES } from '../../src/game/logic/progress.ts'
import { seeded } from '../../src/game/logic/random.ts'

interface Profile { name: string; stars: [number, number, number]; hintWish: number; levelsPerDay: number; dailyShare: number }
const PROFILES: Profile[] = [
  { name: 'careful', stars: [0.05, 0.3, 0.65], hintWish: 0.08, levelsPerDay: 15, dailyShare: 0.6 },
  { name: 'average', stars: [0.15, 0.45, 0.4], hintWish: 0.2, levelsPerDay: 12, dailyShare: 0.4 },
  { name: 'struggling', stars: [0.35, 0.45, 0.2], hintWish: 0.4, levelsPerDay: 8, dailyShare: 0.2 },
]

export function simulate(p: Profile, levels = 195, seed = 1) {
  const rng = seeded(seed)
  let coins = START_COINS
  let streak = 0
  let wished = 0
  let hints = 0
  let free = 0
  let freeLeft = 0
  const at: Record<number, number> = {}
  for (let n = 1; n <= levels; n++) {
    // One free hint per campaign chapter (10 chapters of 18-20 levels), see src/game/logic/assist.ts.
    if ((n - 1) % 20 === 0) freeLeft = 1
    const r = rng()
    const stars = r < p.stars[0] ? 1 : r < p.stars[0] + p.stars[1] ? 2 : 3
    if (rng() < p.hintWish) {
      wished++
      if (freeLeft > 0) {
        freeLeft--
        free++
      } else if (coins >= HINT_PRICE) {
        coins -= HINT_PRICE
        hints++
      }
    }
    coins += FIRST_CLEAR_COINS + stars * COINS_PER_STAR
    if (n % p.levelsPerDay === 0) {
      if (rng() < p.dailyShare) {
        streak++
        coins += DAILY_COINS + Math.min(DAILY_STREAK_MAX, DAILY_STREAK_BONUS * (streak - 1))
      } else streak = 0
    }
    if ([15, 50, 100, 150, 195].includes(n)) at[n] = coins
  }
  return { at, hints, free, wished }
}

const collection = FINISHES.reduce((n, f) => n + f.price, 0) + THEMES.reduce((n, t) => n + t.price, 0)
console.log(`hint ${HINT_PRICE}, level max ${FIRST_CLEAR_COINS + 3 * COINS_PER_STAR}, whole collection ${collection} coins`)
console.log('| profile | coins after 15 | 50 | 100 | 150 | 195 (no purchases) | hints free + bought / wanted |')
console.log('|---|---|---|---|---|---|---|')
for (const p of PROFILES) {
  const s = simulate(p)
  console.log(`| ${p.name} | ${s.at[15]} | ${s.at[50]} | ${s.at[100]} | ${s.at[150]} | ${s.at[195]} | ${s.free} + ${s.hints} / ${s.wished} |`)
}
