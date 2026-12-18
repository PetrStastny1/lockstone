import type { Level } from '../game/logic/rules.ts'
import levels from './levels.json'

const all = levels as Level[]
export const JOURNEY: readonly Level[] = all.filter((l) => l.mode === 'journey')
export const DOCKS: readonly Level[] = all.filter((l) => l.mode === 'docks')

export function chaptersOf(list: readonly Level[]): Level[][] {
  const out: Level[][] = []
  for (const level of list) (out[level.chapter - 1] ??= []).push(level)
  return out
}
