// Par for stars: the fewest single slides a player needs when every action is a smart move (swipe a tile one cell,
// the gap routes itself). Stars are counted in slides, the unit the move counter shows, but the target is reachable
// with the controls the game teaches instead of the absolute optimum, which needs hand-steering the gap.
import { COLOUR, DIRS, isWon, lockedMask, play, smartMoves, type Cells, type Level } from './rules.ts'
import { codecFor } from './solver.ts'

export interface ParResult {
  par: number
  /** Smart actions of the par route, each as its list of slides. */
  actions: number[][]
  states: number
}

/** Tiles a smart-move player steers: cargo in Journey (all tiles as a fallback), every coloured tile in Docks. */
function steerable(cells: Cells, locked: Uint8Array, all: boolean): number[] {
  const out: number[] = []
  for (let i = 0; i < cells.length; i++) {
    if (locked[i]) continue
    const v = cells[i]
    if (v >= COLOUR || (all && v > 0 && v !== 4)) out.push(i)
  }
  return out
}

/** Dijkstra (bucket queue) over positions reachable by smart moves; cost = slides. Null when over `cap` or unsolvable. */
export function smartPar(level: Level, cells: Cells, cap = 400_000, all = false): ParResult | null {
  const codec = codecFor(level, cells)
  const dist = new Map<number, number>()
  const parent = new Map<number, { from: number; slides: number[] }>()
  const buckets: number[][] = []
  const start = codec.encode(cells)
  dist.set(start, 0)
  buckets[0] = [start]
  const cur = new Int8Array(cells.length)
  for (let d = 0; d < buckets.length; d++) {
    const bucket = buckets[d]
    if (!bucket) continue
    for (let bi = 0; bi < bucket.length; bi++) {
      const key = bucket[bi]
      if (dist.get(key) !== d) continue
      codec.decode(key, cur)
      if (isWon(level, cur)) {
        const actions: number[][] = []
        for (let k = key; k !== start; ) {
          const p = parent.get(k)!
          actions.push(p.slides)
          k = p.from
        }
        return { par: d, actions: actions.reverse(), states: dist.size }
      }
      if (dist.size > cap) return null
      const locked = lockedMask(level, cur)
      for (const tile of steerable(cur, locked, all)) {
        for (const dir of DIRS) {
          const route = smartMoves(level, cur, tile, dir)
          if (!route) continue
          const next = play(level, cur, route)
          if (!next) continue
          const nk = codec.encode(next)
          const nd = d + route.length
          const old = dist.get(nk)
          if (old !== undefined && old <= nd) continue
          dist.set(nk, nd)
          parent.set(nk, { from: key, slides: route })
          ;(buckets[nd] ??= []).push(nk)
        }
      }
    }
  }
  if (!all && level.mode === 'journey') return smartPar(level, cells, cap, true)
  return null
}

/** The par stars are measured against: the smart-move optimum, never below the absolute optimum. */
export function parOf(level: Pick<Level, 'opt'> & { par?: number }): number {
  return Math.max(level.opt, level.par ?? level.opt)
}
