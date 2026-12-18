// The daily puzzle: one seeded, solver-checked level per UTC day. Same date -> same puzzle for everyone.
import { journeyCandidate, type JourneySpec } from './generate.ts'
import { hashString, seeded } from './random.ts'
import { parseCells, type Level } from './rules.ts'
import { solve } from './solver.ts'
import { naiveBest } from './naive.ts'
import { smartPar } from './par.ts'

const SPECS: JourneySpec[] = [
  { w: 6, h: 4, walls: 3, cargo: 2, railsH: 0, railsV: 0, choke: 1 },
  { w: 5, h: 5, walls: 4, cargo: 2, railsH: 0, railsV: 0, choke: 1 },
  { w: 6, h: 4, walls: 2, cargo: 2, railsH: 1, railsV: 0, choke: 0.9 },
  { w: 6, h: 4, walls: 3, cargo: 2, railsH: 0, railsV: 1, choke: 0.9 },
]

/** `YYYY-MM-DD` of the UTC day containing `ms`. */
export function dayKey(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10)
}

export function previousDay(key: string): string {
  return dayKey(Date.parse(`${key}T00:00:00Z`) - 86_400_000)
}

export function dailyLevel(key: string): Level {
  const rng = seeded(hashString(`lockstone-daily-${key}`))
  for (let attempt = 0; attempt < 200; attempt++) {
    const spec = SPECS[Math.floor(rng() * SPECS.length)]
    const level = journeyCandidate(spec, rng)
    if (!level) continue
    const result = solve(level, parseCells(level), 150_000)
    if (result.status !== 'solved') continue
    const opt = result.path.length
    if (opt < 16 || opt > 40) continue
    const out: Level = { ...level, id: `daily-${key}`, opt, solution: result.path, chapter: 0 }
    // Par as in the shipped levels: the smart-move player's best order, else the smart-move optimum.
    const naive = naiveBest(out)
    const par = Number.isFinite(naive) ? naive : (smartPar(out, parseCells(out), 200_000)?.par ?? opt)
    return { ...out, par: Math.max(opt, par) }
  }
  throw new Error(`No daily puzzle for ${key}`)
}

/** The UTC day a daily puzzle belongs to: a solve is settled with this date, not with the clock at the finish. */
export const dailyDayOf = (level: Level): string => level.id.slice('daily-'.length)
