import type { Level } from '../game/logic/rules.ts'
import levels from './levels.json'

/** The one campaign in play order: Journey levels with the Docks levels woven in (src/content/weave.ts). */
export const LEVELS: readonly Level[] = levels as Level[]
/** The two kinds of level, for tools and covers. */
export const JOURNEY: readonly Level[] = LEVELS.filter((l) => l.mode === 'journey')
export const DOCKS: readonly Level[] = LEVELS.filter((l) => l.mode === 'docks')

export function chaptersOf(list: readonly Level[]): Level[][] {
  const out: Level[][] = []
  for (const level of list) (out[level.chapter - 1] ??= []).push(level)
  return out
}
