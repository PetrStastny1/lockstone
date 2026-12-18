// "Naive player": delivers cargo one at a time with smart moves along the tile's cheapest route, in every order.
// A level where every order works has no ordering decision.
import { DIRS, isWon, lockedMask, neighbour, parseCells, play, smartMoves, type Cells, type Level } from './rules.ts'

const lockCount = (level: Level, cells: Cells) => lockedMask(level, cells).reduce((a, b) => a + b, 0)

/** Cheapest smart-move delivery (in slides) of one cargo colour without locking any other cargo on the way. */
export function deliverCount(level: Level, cells: Cells, colour: number): { cells: Cells; slides: number } | null {
  const pad = level.targets![colour]
  const before = lockCount(level, cells)
  const dist = new Map<string, number>()
  const buckets: Cells[][] = [[cells]]
  dist.set(cells.join(','), 0)
  let expanded = 0
  for (let d = 0; d < buckets.length; d++) {
    for (const cur of buckets[d] ?? []) {
      if (dist.get(cur.join(',')) !== d) continue
      const at = cur.indexOf(8 + colour)
      if (at === pad) return { cells: cur, slides: d }
      if (++expanded > 6000) return null
      for (const dir of DIRS) {
        const route = smartMoves(level, cur, at, dir)
        if (!route) continue
        const next = play(level, cur, route)
        if (!next) continue
        if (neighbour(level.w, level.h, at, dir) !== pad && lockCount(level, next) !== before) continue
        const key = next.join(',')
        const nd = d + route.length
        if ((dist.get(key) ?? Infinity) <= nd) continue
        dist.set(key, nd)
        ;(buckets[nd] ??= []).push(next)
      }
    }
  }
  return null
}

export function deliver(level: Level, cells: Cells, colour: number): Cells | null {
  return deliverCount(level, cells, colour)?.cells ?? null
}

export function orders(n: number): number[][] {
  if (n === 1) return [[0]]
  const out: number[][] = []
  for (const rest of orders(n - 1)) for (let i = 0; i <= rest.length; i++) out.push([...rest.slice(0, i), n - 1, ...rest.slice(i)])
  return out
}

/** Slides the naive player needs in each delivery order (Infinity when that order gets stuck). */
export function naiveRuns(level: Level): number[] {
  return orders(level.targets!.length).map((order) => {
    let cells: Cells | null = parseCells(level)
    let total = 0
    for (const c of order) {
      const r: { cells: Cells; slides: number } | null = cells && deliverCount(level, cells, c)
      if (!r) return Infinity
      cells = r.cells
      total += r.slides
    }
    return cells && isWon(level, cells) ? total : Infinity
  })
}

/** Share of delivery orders the naive player completes (1 = no ordering decision). */
export function naiveShare(level: Level): number {
  const runs = naiveRuns(level)
  return runs.filter(Number.isFinite).length / runs.length
}

/** Slides of the naive player in the best working order (Infinity when no order works). */
export function naiveBest(level: Level): number {
  return Math.min(...naiveRuns(level))
}
