import { DIRS, COLOUR, lockedMask, parseCells, play, smartMoves, stars, type Level } from '../../src/game/logic/rules.ts'
import { analyse } from '../../src/game/logic/solver.ts'
import { smartPar } from '../../src/game/logic/par.ts'
import { naiveBest, naiveShare } from '../../src/game/logic/naive.ts'

export interface Metrics {
  opt: number
  par: number
  dead: number
  traps: number
  /** Positions on the par route where some smart move leads into a dead end. */
  decisions: number
  /** Mean count of smart moves along the par route that keep the level winnable. */
  branching: number
  naiveShare: number
  naiveMoves: number
  naiveStars: number
}

export function measure(l: Level, cap = 2_000_000): Metrics {
  const start = parseCells(l)
  const a = analyse(l, start, cap)!
  const p = smartPar(l, start)
  const par = l.par ?? (p ? Math.max(p.par, l.opt) : -1)
  let cells = start
  let decisions = 0
  let options = 0
  let steps = 0
  for (const action of p?.actions ?? []) {
    const locked = lockedMask(l, cells)
    let live = 0
    let trap = false
    for (let i = 0; i < cells.length; i++) {
      if (locked[i] || cells[i] < COLOUR) continue
      for (const d of DIRS) {
        const r = smartMoves(l, cells, i, d)
        if (!r) continue
        const next = play(l, cells, r)
        if (!next) continue
        if (a.toGoal(next) < 0) trap = true
        else live++
      }
    }
    if (trap) decisions++
    options += live
    steps++
    cells = play(l, cells, action)!
  }
  const journey = l.mode === 'journey'
  const share = journey ? naiveShare(l) : 1
  const naive = journey ? naiveBest(l) : Infinity
  const target = l.par ?? par
  return {
    opt: a.opt,
    par,
    dead: a.deadShare,
    traps: a.trapMoves,
    decisions,
    branching: steps ? options / steps : 0,
    naiveShare: share,
    naiveMoves: naive,
    naiveStars: Number.isFinite(naive) ? stars(naive, target) : 0,
  }
}
