// Player progress and rewards: stars, coins, finishes, chapter seals, daily streak. Pure data in, data out.
import { previousDay } from './daily.ts'
import { stars, type Level } from './rules.ts'

export const FINISHES = [
  { id: 'ivory', price: 0 },
  { id: 'slate', price: 50 },
  { id: 'walnut', price: 100 },
  { id: 'terrazzo', price: 150 },
  { id: 'jade', price: 200 },
  { id: 'obsidian', price: 300 },
  { id: 'brass', price: 400 },
  { id: 'marble', price: 500 },
] as const
export type FinishId = (typeof FINISHES)[number]['id']

export const HINT_PRICE = 20
export const START_COINS = 40
export const FIRST_CLEAR_COINS = 10
export const COINS_PER_STAR = 5
export const DAILY_COINS = 30
export const DOCKS_UNLOCK = 'j30'
export const DAILY_UNLOCK = 'j5'

export interface Settings {
  sound: boolean
  vibration: boolean
  /** null = follow the portal or browser language. */
  lang: 'en' | 'cs' | null
}

export interface Progress {
  version: 1
  coins: number
  stars: Record<string, 1 | 2 | 3>
  best: Record<string, number>
  owned: FinishId[]
  finish: FinishId
  daily: { last: string | null; streak: number; best: number }
  settings: Settings
}

export function freshProgress(): Progress {
  return {
    version: 1,
    coins: START_COINS,
    stars: {},
    best: {},
    owned: ['ivory'],
    finish: 'ivory',
    daily: { last: null, streak: 0, best: 0 },
    settings: { sound: true, vibration: true, lang: null },
  }
}

export interface Reward {
  stars: 1 | 2 | 3
  newStars: number
  firstClear: boolean
  coins: number
  best: boolean
}

export function completeLevel(progress: Progress, level: Level, moves: number): { progress: Progress; reward: Reward } {
  const earned = stars(moves, level.opt)
  const before: number = progress.stars[level.id] ?? 0
  const firstClear = before === 0
  const newStars = Math.max(0, earned - before)
  const coins = (firstClear ? FIRST_CLEAR_COINS : 0) + newStars * COINS_PER_STAR
  const prevBest = progress.best[level.id]
  const best = prevBest === undefined || moves < prevBest
  return {
    progress: {
      ...progress,
      coins: progress.coins + coins,
      stars: { ...progress.stars, [level.id]: Math.max(before, earned) as 1 | 2 | 3 },
      best: best ? { ...progress.best, [level.id]: moves } : progress.best,
    },
    reward: { stars: earned, newStars, firstClear, coins, best },
  }
}

/** Daily solve: coins only for the first solve of the day; the streak continues from yesterday. */
export function completeDaily(progress: Progress, key: string): { progress: Progress; coins: number; streak: number } {
  const { daily } = progress
  if (daily.last === key) return { progress, coins: 0, streak: daily.streak }
  const streak = daily.last === previousDay(key) ? daily.streak + 1 : 1
  const coins = DAILY_COINS + Math.min(50, 5 * (streak - 1))
  return {
    progress: { ...progress, coins: progress.coins + coins, daily: { last: key, streak, best: Math.max(daily.best, streak) } },
    coins,
    streak,
  }
}

/** The streak shown today: it is broken when neither today nor yesterday was solved. */
export function liveStreak(progress: Progress, today: string): number {
  const { last, streak } = progress.daily
  return last === today || last === previousDay(today) ? streak : 0
}

export function spend(progress: Progress, amount: number): Progress | null {
  return progress.coins >= amount ? { ...progress, coins: progress.coins - amount } : null
}

export function addCoins(progress: Progress, amount: number): Progress {
  return { ...progress, coins: progress.coins + amount }
}

export function buyFinish(progress: Progress, id: FinishId): Progress | null {
  const item = FINISHES.find((f) => f.id === id)
  if (!item || progress.owned.includes(id)) return null
  const paid = spend(progress, item.price)
  return paid && { ...paid, owned: [...paid.owned, id], finish: id }
}

export function equipFinish(progress: Progress, id: FinishId): Progress {
  return progress.owned.includes(id) ? { ...progress, finish: id } : progress
}

/** The cheapest finish not yet owned, for the "next reward" bar. */
export function nextFinish(progress: Progress): { id: FinishId; price: number } | null {
  return FINISHES.find((f) => !progress.owned.includes(f.id)) ?? null
}

export const isCleared = (progress: Progress, id: string): boolean => (progress.stars[id] ?? 0) > 0

/** Levels open in order: the first, and each one after a cleared level. */
export function isUnlocked(progress: Progress, levels: readonly Level[], index: number): boolean {
  if (index === 0) return true
  const prev = levels[index - 1]
  return prev !== undefined && isCleared(progress, prev.id)
}

export interface Seal {
  chapter: number
  mode: Level['mode']
  cleared: boolean
  perfect: boolean
}

export function seals(progress: Progress, levels: readonly Level[]): Seal[] {
  const groups = new Map<string, Level[]>()
  for (const l of levels) {
    const key = `${l.mode}-${l.chapter}`
    groups.set(key, [...(groups.get(key) ?? []), l])
  }
  return [...groups.values()].map((group) => ({
    chapter: group[0].chapter,
    mode: group[0].mode,
    cleared: group.every((l) => isCleared(progress, l.id)),
    perfect: group.every((l) => progress.stars[l.id] === 3),
  }))
}

export function totalStars(progress: Progress): number {
  return Object.values(progress.stars).reduce((n, s) => n + s, 0)
}
