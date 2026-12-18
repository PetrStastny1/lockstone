// Player progress and rewards: stars, coins, finishes, chapter seals, daily streak. Pure data in, data out.
import { previousDay } from './daily.ts'
import { parOf } from './par.ts'
import { stars, type Level } from './rules.ts'

// Economy (simulated in tools/economy/simulate.ts): a level pays 5 + 3 per star (max 14), a hint costs 50, so a hint
// is worth about four levels and the collection is a goal for the whole game.
export const FINISHES = [
  { id: 'ivory', price: 0 },
  { id: 'slate', price: 80 },
  { id: 'walnut', price: 160 },
  { id: 'terrazzo', price: 250 },
  { id: 'jade', price: 350 },
  { id: 'obsidian', price: 450 },
  { id: 'brass', price: 550 },
  { id: 'marble', price: 700 },
] as const
export type FinishId = (typeof FINISHES)[number]['id']

/** Board themes: Atelier (free, default) and Noir (dark, bought with coins). */
export const THEMES = [
  { id: 'atelier', price: 0 },
  { id: 'noir', price: 400 },
] as const
export type ThemeId = (typeof THEMES)[number]['id']

export const HINT_PRICE = 50
export const START_COINS = 60
export const FIRST_CLEAR_COINS = 5
export const COINS_PER_STAR = 3
export const DAILY_COINS = 25
export const DAILY_STREAK_BONUS = 5
export const DAILY_STREAK_MAX = 25
export const DAILY_UNLOCK = 'j5'

export interface Settings {
  sound: boolean
  vibration: boolean
  /** null = follow the portal or browser language. */
  lang: 'en' | 'cs' | null
}

export interface Progress {
  version: 3
  coins: number
  stars: Record<string, 1 | 2 | 3>
  best: Record<string, number>
  owned: FinishId[]
  finish: FinishId
  /** Finishes whose "ready to collect" prompt was already shown once. */
  prompted: FinishId[]
  themes: ThemeId[]
  theme: ThemeId
  /** Chapters whose free hint was used (`chapter-3`; see assist.ts). */
  freeHints: string[]
  /** Hints earned by a video on a board the player had left before it ended: the next hint anywhere is free. */
  bankedHints: number
  /**
   * Levels open regardless of order: what a version 2 save had unlocked in the old separate Journey and Docks lists
   * (see save.ts), so merging the two into one campaign never locks a level the player could already play.
   */
  opened: string[]
  daily: { last: string | null; streak: number; best: number }
  settings: Settings
}

export function freshProgress(): Progress {
  return {
    version: 3,
    coins: START_COINS,
    stars: {},
    best: {},
    owned: ['ivory'],
    finish: 'ivory',
    prompted: [],
    themes: ['atelier'],
    theme: 'atelier',
    freeHints: [],
    bankedHints: 0,
    opened: [],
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
  /** Solved in the absolute fewest moves (below or at the solver optimum). */
  perfect: boolean
}

export function completeLevel(progress: Progress, level: Level, moves: number): { progress: Progress; reward: Reward } {
  const earned = stars(moves, parOf(level))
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
    reward: { stars: earned, newStars, firstClear, coins, best, perfect: moves <= level.opt },
  }
}

/**
 * The puzzle of day `key` is already settled: that day or a later one was claimed. True for a clock turned back too,
 * so every screen treats such a day as claimed, never as a fresh offer.
 */
export const dailySettled = (progress: Progress, key: string): boolean => progress.daily.last !== null && key <= progress.daily.last

/**
 * Daily solve: coins only for the first solve of the day; the streak continues from yesterday. A day older than the
 * last claimed one pays nothing and changes nothing (a clock turned back and forth must not pay a day twice).
 */
export function completeDaily(progress: Progress, key: string): { progress: Progress; coins: number; streak: number } {
  const { daily } = progress
  if (dailySettled(progress, key)) return { progress, coins: 0, streak: daily.streak }
  const streak = daily.last === previousDay(key) ? daily.streak + 1 : 1
  const coins = DAILY_COINS + Math.min(DAILY_STREAK_MAX, DAILY_STREAK_BONUS * (streak - 1))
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

/** Marks the chapter's free hint as used. */
export function useFreeHint(progress: Progress, key: string): Progress {
  return progress.freeHints.includes(key) ? progress : { ...progress, freeHints: [...progress.freeHints, key] }
}

/** Upper bound of banked hints kept in a save (one per watched video, so far above any real use). */
export const MAX_BANKED_HINTS = 99

/** Banks one hint earned by a video that could no longer be shown on the board it was asked on. */
export function bankHint(progress: Progress): Progress {
  return { ...progress, bankedHints: Math.min(MAX_BANKED_HINTS, progress.bankedHints + 1) }
}

/** Takes one banked hint; null when there is none. */
export function useBankedHint(progress: Progress): Progress | null {
  return progress.bankedHints > 0 ? { ...progress, bankedHints: progress.bankedHints - 1 } : null
}

export const hasFreeHint = (progress: Progress, key: string | null): boolean => key !== null && !progress.freeHints.includes(key)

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

export function buyTheme(progress: Progress, id: ThemeId): Progress | null {
  const item = THEMES.find((f) => f.id === id)
  if (!item || progress.themes.includes(id)) return null
  const paid = spend(progress, item.price)
  return paid && { ...paid, themes: [...paid.themes, id], theme: id }
}

export function equipTheme(progress: Progress, id: ThemeId): Progress {
  return progress.themes.includes(id) ? { ...progress, theme: id } : progress
}

/** The "ready to collect" prompt shows once per finish; returns the finish to announce (and marks it), or null. */
export function collectPrompt(progress: Progress): { progress: Progress; finish: FinishId | null } {
  const next = nextFinish(progress)
  if (!next || progress.coins < next.price || progress.prompted.includes(next.id)) return { progress, finish: null }
  return { progress: { ...progress, prompted: [...progress.prompted, next.id] }, finish: next.id }
}

/** The cheapest finish not yet owned, for the "next reward" bar. */
export function nextFinish(progress: Progress): { id: FinishId; price: number } | null {
  return FINISHES.find((f) => !progress.owned.includes(f.id)) ?? null
}

export const isCleared = (progress: Progress, id: string): boolean => (progress.stars[id] ?? 0) > 0

/**
 * Levels open in order: the first, each one after a cleared level, every cleared level, and the levels a migrated
 * save had open before the campaign was merged (`opened`).
 */
export function isUnlocked(progress: Progress, levels: readonly Level[], index: number): boolean {
  const level = levels[index]
  if (!level) return false
  if (index === 0 || isCleared(progress, level.id) || progress.opened.includes(level.id)) return true
  const prev = levels[index - 1]
  return prev !== undefined && isCleared(progress, prev.id)
}

/**
 * The level Continue opens: the first open, uncleared level after the furthest cleared one (a migrated player goes
 * on from where they were, not from a woven-in dock they never had), else the first open uncleared level, else the last.
 */
export function continueIndex(progress: Progress, levels: readonly Level[]): number {
  let last = -1
  levels.forEach((l, i) => {
    if (isCleared(progress, l.id)) last = i
  })
  const open = (i: number) => !isCleared(progress, levels[i].id) && isUnlocked(progress, levels, i)
  for (let i = last + 1; i < levels.length; i++) if (open(i)) return i
  for (let i = 0; i < levels.length; i++) if (open(i)) return i
  return levels.length - 1
}

export interface Seal {
  chapter: number
  cleared: boolean
  perfect: boolean
}

export function seals(progress: Progress, levels: readonly Level[]): Seal[] {
  const groups = new Map<number, Level[]>()
  for (const l of levels) groups.set(l.chapter, [...(groups.get(l.chapter) ?? []), l])
  return [...groups.values()].map((group) => ({
    chapter: group[0].chapter,
    cleared: group.every((l) => isCleared(progress, l.id)),
    perfect: group.every((l) => progress.stars[l.id] === 3),
  }))
}

export function totalStars(progress: Progress): number {
  return Object.values(progress.stars).reduce((n, s) => n + s, 0)
}
