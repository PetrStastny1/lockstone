// "Naive player": delivers cargo one at a time with smart moves along the tile's shortest route, in every order.
// A level where every order works has no ordering decision.
import { DIRS, isWon, lockedMask, neighbour, parseCells, play, smartMoves, type Cells, type Level } from './rules.ts'

/** BFS over (tile position) using smart moves; returns the board after delivery or null. */
export function deliver(level: Level, cells: Cells, colour: number): Cells | null {
  const pad = level.targets![colour]
  const seen = new Map<string, number>()
  const queue: Cells[] = [cells]
  seen.set(cells.join(','), 0)
  for (let qi = 0; qi < queue.length && qi < 4000; qi++) {
    const cur = queue[qi]
    const at = cur.indexOf(8 + colour)
    if (at === pad) return cur
    for (const d of DIRS) {
      const route = smartMoves(level, cur, at, d)
      if (!route) continue
      const next = play(level, cur, route)
      if (!next) continue
      // Locking another cargo on the way is not allowed in this probe.
      const key = next.join(',')
      if (seen.has(key)) continue
      seen.set(key, 1)
      if (neighbour(level.w, level.h, at, d) === pad || lockedMask(level, next).reduce((a, b) => a + b, 0) === lockedMask(level, cur).reduce((a, b) => a + b, 0)) queue.push(next)
    }
  }
  return null
}

export function orders(n: number): number[][] {
  if (n === 1) return [[0]]
  const out: number[][] = []
  for (const rest of orders(n - 1)) for (let i = 0; i <= rest.length; i++) out.push([...rest.slice(0, i), n - 1, ...rest.slice(i)])
  return out
}


/** Share of delivery orders the naive player completes (1 = no ordering decision). */
export function naiveShare(level: Level): number {
  const all = orders(level.targets!.length)
  let ok = 0
  for (const order of all) {
    let cells: Cells | null = parseCells(level)
    for (const c of order) {
      if (!cells) break
      cells = deliver(level, cells, c)
    }
    if (cells && isWon(level, cells)) ok++
  }
  return ok / all.length
}
