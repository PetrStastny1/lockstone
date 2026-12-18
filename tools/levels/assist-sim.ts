// Naive-player simulation of the help rules (src/game/logic/assist.ts): what a wrong delivery order costs in stars.
// The naive player delivers cargo one at a time with smart moves in a random first-pick order. When an order locks a
// cargo that makes the level unwinnable for every naive continuation, the player pays per rule and then finishes in
// the best naive order from the position before that delivery.
//   old: dead end shown at once, undo free (the critic's round 2 build)
//   new: chapter 1 as old; chapter 2+ the banner comes after STUCK_GRACE moves and undone slides count for stars.
//        low = only the locking slide and the grace moves are taken back (rewind lands just before the lock);
//        likely = undo to last good move lands just before the locking slide; the player keeps the board moves up to
//                 there and finishes in the best naive order (or goes back to the start of that delivery if cheaper);
//        high = the whole wrong delivery and the grace moves are taken back.
// Levels no naive order finishes (detours needed) are counted apart: those players need a hint or a smarter route.
// Usage: node tools/levels/assist-sim.ts [--all]
import { readFileSync } from 'node:fs'
import { STUCK_GRACE, forgiving } from '../../src/game/logic/assist.ts'
import { deliverCount, orders } from '../../src/game/logic/naive.ts'
import { parOf } from '../../src/game/logic/par.ts'
import { COLOUR, GAP, gapOf, parseCells, stars, type Cells, type Level } from '../../src/game/logic/rules.ts'

const levels = (JSON.parse(readFileSync(new URL('../../src/content/levels.json', import.meta.url), 'utf8')) as Level[]).filter((l) => l.mode === 'journey')

function simulate(level: Level) {
  const memo = new Map<string, number>()
  const best = (cells: Cells, rest: number[]): number => {
    if (rest.length === 0) return 0
    const key = `${cells.join(',')}|${rest.join(',')}`
    const hit = memo.get(key)
    if (hit !== undefined) return hit
    let out = Infinity
    for (const c of rest) {
      const r = deliverCount(level, cells, c)
      if (r) out = Math.min(out, r.slides + best(r.cells, rest.filter((x) => x !== c)))
    }
    memo.set(key, out)
    return out
  }
  const n = level.targets!.length
  const start = parseCells(level)
  const par = parOf(level)
  if (!Number.isFinite(best(start, [...Array(n).keys()]))) return null
  const runs = orders(n).map((order) => {
    let cells = start
    let moves = 0
    let rest = [...order]
    for (const c of order) {
      const r = deliverCount(level, cells, c)
      const others = rest.filter((x) => x !== c)
      if (r && Number.isFinite(best(r.cells, others))) {
        cells = r.cells
        moves += r.slides
        rest = others
        continue
      }
      const finish = moves + best(cells, rest)
      if (!r) return { mistake: false, old: finish, low: finish, real: finish, high: finish }
      const costly = !forgiving(level)
      // Undo to last good move lands just before the locking slide: the cargo stands next to its pad.
      const pre = r.cells.slice()
      const pad = level.targets![c]
      pre[gapOf(r.cells)] = COLOUR + c
      pre[pad] = GAP
      const fromPre = moves + r.slides - 1 + best(pre, rest)
      const real = Number.isFinite(fromPre) ? Math.min(fromPre, finish + r.slides - 1) : finish + r.slides - 1
      return { mistake: true, old: finish, low: finish + (costly ? 1 + STUCK_GRACE : 0), real: costly ? real + 1 + STUCK_GRACE : finish, high: finish + (costly ? r.slides + STUCK_GRACE : 0) }
    }
    return { mistake: false, old: moves, low: moves, real: moves, high: moves }
  })
  return { par, runs }
}

const rows = new Map<number, { levels: number; detour: number; picks: number; wrong: number; right3: number; old: number[]; low: number[]; real: number[]; high: number[] }>()
for (const level of levels) {
  const row = rows.get(level.chapter) ?? { levels: 0, detour: 0, picks: 0, wrong: 0, right3: 0, old: [0, 0, 0, 0], low: [0, 0, 0, 0], real: [0, 0, 0, 0], high: [0, 0, 0, 0] }
  rows.set(level.chapter, row)
  row.levels++
  const sim = simulate(level)
  if (!sim) {
    row.detour++
    continue
  }
  for (const run of sim.runs) {
    row.picks++
    if (!run.mistake) {
      if (stars(run.old, sim.par) === 3) row.right3++
      continue
    }
    row.wrong++
    row.old[stars(run.old, sim.par)]++
    row.low[stars(run.low, sim.par)]++
    row.real[stars(run.real, sim.par)]++
    row.high[stars(run.high, sim.par)]++
  }
  if (process.argv.includes('--all')) console.log(level.id, sim.par, JSON.stringify(sim.runs))
}
const fmt = (a: number[], total: number) => (total ? [3, 2, 1].map((s) => `${Math.round((a[s] / total) * 100)}`).join('/') : '–')
console.log(`STUCK_GRACE = ${STUCK_GRACE}`)
console.log('| ch | levels | detour only | wrong first pick % | right pick → 3★ % | after a wrong pick, old 3/2/1★ % | new low 3/2/1★ % | new likely 3/2/1★ % | new high 3/2/1★ % |')
console.log('|---|---|---|---|---|---|---|---|---|')
for (const [ch, r] of [...rows].sort((a, b) => a[0] - b[0])) {
  const right = r.picks - r.wrong
  console.log(`| ${ch} | ${r.levels} | ${r.detour} | ${Math.round((r.wrong / Math.max(1, r.picks)) * 100)} | ${right ? Math.round((r.right3 / right) * 100) : '–'} | ${fmt(r.old, r.wrong)} | ${fmt(r.low, r.wrong)} | ${fmt(r.real, r.wrong)} | ${fmt(r.high, r.wrong)} |`)
}
