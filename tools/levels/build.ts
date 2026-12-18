// Builds the shipped level set: seeded candidates -> full solver analysis -> difficulty-sorted picks per chapter.
// Run: node tools/levels/build.ts [journey|docks] [chapter]   (writes tools/levels/out/<mode>-<chapter>.json)
//      node tools/levels/build.ts merge                       (weaves Docks into the Journey; writes src/content/levels.json + docs/game/LEVELS.md)
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { parseCells, type Level } from '../../src/game/logic/rules.ts'
import { analyse, type Analysis } from '../../src/game/logic/solver.ts'
import { docksCandidate, journeyCandidate, laneBends, type DocksSpec, type JourneySpec } from '../../src/game/logic/generate.ts'
import { seeded } from '../../src/game/logic/random.ts'
import { naiveRuns } from '../../src/game/logic/naive.ts'
import { weave } from '../../src/content/weave.ts'
import { smartPar } from '../../src/game/logic/par.ts'

const OUT = new URL('./out/', import.meta.url)
const CAP = 600_000

type J = Omit<JourneySpec, 'choke'> & { choke?: number }
const j = (w: number, h: number, walls: number, cargo: number, railsH = 0, railsV = 0, choke = 0.85): J => ({ w, h, walls, cargo, railsH, railsV, choke })
const d = (w: number, h: number, walls: number, colours: number, bends = 1): DocksSpec => ({ w, h, walls, colours, bends })

interface Chapter<S> {
  specs: S[]
  pool: number
  /** Level positions (1-based within the chapter) that get a move limit. */
  limited?: (pos: number) => boolean
  minTraps?: number
  minOpt?: number
  maxOpt?: number
  /** Least share of dead positions in the state graph. */
  minDead?: number
  /** Most share of delivery orders the naive smart-move player completes (below 1 = an ordering decision). */
  maxNaive?: number
  /** Rails must cost moves: the same tray with plain tiles is solved faster. */
  railsMatter?: boolean
}

const ORDER = 0.99
const JOURNEY: Chapter<J>[] = [
  // 1 First steps: hand-made 1-3, then two cargo with a real ordering decision on every board.
  { specs: [j(5, 4, 2, 2, 0, 0, 1), j(6, 4, 2, 2, 0, 0, 1), j(5, 4, 1, 2, 0, 0, 1), j(4, 4, 1, 2, 0, 0, 1)], pool: 40, maxOpt: 26, maxNaive: ORDER, minDead: 0.03, minTraps: 1 },
  // 2 Passages: walls, two traps on the route, three cargo in the second half.
  { specs: [j(6, 4, 3, 2), j(5, 5, 4, 2), j(6, 4, 3, 3), j(5, 4, 2, 3)], pool: 50, minTraps: 2, maxNaive: ORDER, minDead: 0.04 },
  // 3 Rails that matter.
  { specs: [j(6, 4, 2, 2, 1, 1, 1), j(5, 5, 3, 2, 1, 1, 1), j(6, 4, 3, 3, 1, 0, 1), j(5, 4, 2, 2, 1, 0, 1)], pool: 40, maxNaive: ORDER, railsMatter: true, minDead: 0.03 },
  // 4 Three cargo: at least half of the six delivery orders fail.
  { specs: [j(5, 4, 1, 3), j(6, 4, 3, 3), j(5, 5, 4, 3)], pool: 45, maxNaive: 0.5, minTraps: 1, minDead: 0.03 },
  // 5 Counted moves.
  { specs: [j(6, 4, 3, 2), j(5, 5, 4, 3), j(6, 4, 2, 2, 1, 0), j(5, 4, 2, 3)], pool: 45, minTraps: 1, maxNaive: ORDER, minDead: 0.04, limited: (p) => p % 5 !== 1 },
  // 6 Rails and passages.
  { specs: [j(6, 4, 4, 2, 1, 1, 1), j(5, 5, 4, 3, 1, 0, 1), j(6, 5, 5, 2, 1, 1, 1), j(6, 4, 3, 2, 1, 1, 1)], pool: 30, minTraps: 1, maxNaive: ORDER, railsMatter: true, minDead: 0.04 },
  // 7 Detours: delivering straight to the pads fails in every order.
  { specs: [j(6, 4, 3, 2, 0, 0, 1), j(5, 5, 4, 2, 0, 0, 1), j(6, 4, 3, 3, 0, 0, 1), j(5, 4, 2, 2, 0, 0, 1)], pool: 35, maxNaive: 0, minDead: 0.04 },
  // 8 Heavy load: three cargo and rails.
  { specs: [j(5, 4, 3, 3, 1, 0), j(4, 4, 0, 3, 0, 1), j(6, 4, 4, 3, 0, 1)], pool: 40, maxNaive: 0.5, railsMatter: true, minDead: 0.04 },
  // 9 Tight budget.
  { specs: [j(6, 4, 3, 3), j(5, 5, 4, 2, 1, 1), j(6, 5, 5, 2), j(5, 4, 2, 3)], pool: 45, minTraps: 2, maxNaive: ORDER, minDead: 0.05, limited: (p) => p % 5 !== 1 },
  // 10 Masters.
  { specs: [j(6, 4, 3, 3), j(5, 5, 4, 3), j(7, 5, 6, 2, 1, 1), j(5, 4, 3, 3, 1, 0)], pool: 45, minTraps: 2, maxNaive: 0.5, minDead: 0.05, limited: (p) => p % 2 === 0 },
]

const DOCKS: Chapter<DocksSpec>[] = [
  { specs: [d(3, 3, 0, 2, 1), d(4, 3, 0, 2, 2), d(4, 4, 0, 2, 2), d(5, 2, 0, 2, 0)], pool: 45 },
  { specs: [d(4, 3, 0, 3, 0), d(4, 3, 0, 3, 1), d(5, 3, 2, 3, 1), d(4, 4, 3, 3, 1)], pool: 45 },
  { specs: [d(5, 3, 2, 3, 2), d(4, 4, 3, 3, 2), d(5, 4, 6, 3, 2), d(5, 4, 5, 3, 1)], pool: 40 },
]

interface Scored {
  level: Level
  a: Analysis
  naive: number[]
  score: number
}

const railCount = (level: Level) => level.rows.join('').replace(/[^-|]/g, '').length
const share = (runs: number[]) => (runs.length ? runs.filter(Number.isFinite).length / runs.length : 1)

function difficulty(level: Level, a: Analysis, runs: number[]): number {
  const tiles = level.mode === 'journey' ? (level.targets?.length ?? 0) : (level.lanes?.length ?? 0)
  return a.opt * 0.05 + a.trapMoves * 0.8 + a.deadShare * 12 + (1 - share(runs)) * 5 + tiles * 0.8 + railCount(level) * 0.4 - a.firstOptimalMoves * 0.3
}

function railsMatter(level: Level, a: Analysis): boolean {
  const plain: Level = { ...level, rows: level.rows.map((r) => r.replace(/[-|]/g, '.')) }
  const b = analyse(plain, parseCells(plain), CAP)
  return !b || b.opt <= a.opt - 2 || b.deadShare < a.deadShare - 0.02
}

function hand(rows: string[], targets: [number, number][]): Level {
  const w = rows[0].length
  return { id: '', mode: 'journey', w, h: rows.length, rows, targets: targets.map(([x, y]) => y * w + x), opt: 0, solution: [], chapter: 1 }
}

/** Par for stars: what a smart-move player needs in the best delivery order, or the smart-move optimum when no direct order works. */
function parFor(level: Level, a: Analysis, runs: number[]): number {
  if (level.mode === 'docks') return a.opt
  const naive = Math.min(...runs)
  if (Number.isFinite(naive)) return Math.max(a.opt, naive)
  const smart = smartPar(level, parseCells(level), 1_500_000)
  if (!smart) throw new Error(`${level.id}: no smart-move solution`)
  return Math.max(a.opt, smart.par)
}

function finish(s: Scored, id: string, chapter: number, limited: boolean): Level {
  const par = parFor(s.level, s.a, s.naive)
  const out: Level = { ...s.level, id, chapter, opt: s.a.opt, par, solution: s.a.path }
  if (limited) out.limit = par + Math.max(3, Math.ceil(par * 0.12))
  return out
}

function score(level: Level, ch: Chapter<unknown>): Scored | null {
  const a = analyse(level, parseCells(level), CAP)
  if (!a || a.opt < (ch.minOpt ?? 6)) return null
  if (ch.maxOpt && a.opt > ch.maxOpt) return null
  if (ch.minTraps && a.trapMoves < ch.minTraps) return null
  if (ch.minDead && a.deadShare < ch.minDead) return null
  const runs = level.mode === 'journey' ? naiveRuns(level) : []
  if (ch.maxNaive !== undefined && share(runs) > ch.maxNaive) return null
  if (ch.railsMatter && railCount(level) > 0 && !railsMatter(level, a)) return null
  return { level, a, naive: runs, score: difficulty(level, a, runs) }
}

function pool<S>(mode: 'journey' | 'docks', ch: Chapter<S>, seed: number): Scored[] {
  const rng = seeded(seed)
  const seen = new Set<string>()
  const out: Scored[] = []
  for (let attempt = 0; out.length < ch.pool && attempt < ch.pool * 40; attempt++) {
    const spec = ch.specs[attempt % ch.specs.length]
    const level = mode === 'journey' ? journeyCandidate({ choke: 0.85, ...(spec as J) } as JourneySpec, rng) : docksCandidate(spec as DocksSpec, rng)
    if (!level) continue
    const key = level.rows.join('/') + JSON.stringify(level.targets ?? level.lanes)
    if (seen.has(key)) continue
    seen.add(key)
    const s = score(level, ch as Chapter<unknown>)
    if (s) out.push(s)
  }
  return out.sort((x, y) => x.score - y.score)
}

/** Picks spread over the sorted pool, rising, with a breather at positions 6 and 11. */
function spread(sorted: Scored[], count: number, from = 0.08): Scored[] {
  if (sorted.length < count) throw new Error(`pool too small: ${sorted.length}`)
  const picks: Scored[] = []
  const used = new Set<number>()
  for (let i = 0; i < count; i++) {
    let q = from + (1 - from) * (i / Math.max(1, count - 1))
    if (count === 15 && (i === 5 || i === 10)) q -= 0.18
    let k = Math.min(sorted.length - 1, Math.max(0, Math.round(q * (sorted.length - 1))))
    while (used.has(k)) k = k + 1 < sorted.length ? k + 1 : 0
    used.add(k)
    picks.push(sorted[k])
  }
  return picks
}

function buildChapter(mode: 'journey' | 'docks', n: number): Level[] {
  const prefix = mode === 'journey' ? 'j' : 'd'
  const chapter = (mode === 'journey' ? JOURNEY : DOCKS)[n - 1]
  const base = (n - 1) * 15
  const seedBase = mode === 'journey' ? 17001 : 19001
  const levels: Level[] = []
  if (mode === 'journey' && n === 1) {
    // Hand-made opening: one tap locks the cargo; a short swipe; then the first lock trap. From level 4 every tray
    // has two cargo and an order that fails.
    const first = [hand(['....', '.A_.', '....'], [[2, 1]]), hand(['....', '.A..', '..._'], [[3, 1]])]
    first.forEach((level, i) => {
      const a = analyse(level, parseCells(level))
      if (!a) throw new Error('hand level unsolvable')
      levels.push(finish({ level, a, naive: naiveRuns(level), score: 0 }, `${prefix}${i + 1}`, n, false))
    })
    const trap = pool('journey', { specs: [j(5, 4, 2, 2, 0, 0, 1), j(4, 4, 1, 2, 0, 0, 1)], pool: 30, minTraps: 1, maxOpt: 16, maxNaive: 0.5, minDead: 0.04 }, 4243)
      .sort((x, y) => x.a.opt - y.a.opt || y.a.deadShare - x.a.deadShare)[0]
    levels.push(finish(trap, `${prefix}3`, n, false))
    const sorted = pool(mode, chapter as Chapter<J>, seedBase + n * 131)
    spread(sorted, 12, 0).forEach((s, i) => levels.push(finish(s, `${prefix}${i + 4}`, n, false)))
  } else if (mode === 'docks' && n === 1) {
    // First three docks: straight lanes only, two colours, small trays.
    const intro = pool('docks', { specs: [d(3, 2, 0, 2, 0), d(4, 2, 0, 2, 0), d(5, 2, 0, 2, 0)], pool: 24, minOpt: 5 }, 9101)
    const easy = [...intro].sort((x, y) => x.a.opt - y.a.opt)
    const picks = [easy.find((s) => s.level.w === 3)!, easy.find((s) => s.level.w === 4 && s.a.opt >= 8)!, easy.find((s) => s.level.w === 5 && s.a.opt >= 10)!]
    picks.forEach((s, i) => levels.push(finish(s, `${prefix}${i + 1}`, n, false)))
    spread(pool(mode, chapter as Chapter<DocksSpec>, seedBase + n * 131), 12, 0.05).forEach((s, i) => levels.push(finish(s, `${prefix}${i + 4}`, n, false)))
  } else {
    const sorted = pool(mode, chapter as Chapter<J | DocksSpec>, seedBase + n * 131)
    spread(sorted, 15).forEach((s, i) => levels.push(finish(s, `${prefix}${base + i + 1}`, n, chapter.limited?.(i + 1) ?? false)))
  }
  return levels
}

const [cmd, arg] = process.argv.slice(2)
mkdirSync(OUT, { recursive: true })
if (cmd === 'merge') {
  const files = readdirSync(OUT).filter((f) => f.endsWith('.json')).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
  const all: Level[] = files.flatMap((f) => JSON.parse(readFileSync(new URL(f, OUT), 'utf8')) as Level[])
  const byNumber = (a: Level, b: Level) => Number(a.id.slice(1)) - Number(b.id.slice(1))
  // One campaign: the Docks levels woven into the Journey (src/content/weave.ts); docks take the campaign chapter.
  const levels = weave(all.filter((l) => l.mode === 'journey').sort(byNumber), all.filter((l) => l.mode === 'docks').sort(byNumber))
  writeFileSync(new URL('../../src/content/levels.json', import.meta.url), JSON.stringify(levels))
  const lines = ['# Shipped levels', '', 'Generated by `tools/levels/build.ts`. Optimum from the BFS solver; par (3★) from a smart-move player (tools/levels/build.ts `parFor`); difficulty columns from the full state graph. Depth metrics per chapter: `node tools/levels/metrics.ts`.', '', '| # | id | ch | size | tiles | rails | bends | limit | opt | par | states | dead % | traps |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|']
  for (const [n, l] of levels.entries()) {
    const a = analyse(l, parseCells(l), 2_000_000)!
    const tiles = l.mode === 'journey' ? l.targets!.length : l.lanes!.length
    const rails = l.rows.join('').replace(/[^-|]/g, '').length
    const bends = l.lanes ? Math.max(...l.lanes.map((lane) => laneBends(lane))) : ''
    lines.push(`| ${n + 1} | ${l.id} | ${l.chapter} | ${l.w}×${l.h} | ${tiles} | ${rails} | ${bends} | ${l.limit ?? ''} | ${l.opt} | ${l.par ?? l.opt} | ${a.states} | ${(a.deadShare * 100).toFixed(1)} | ${a.trapMoves} |`)
  }
  writeFileSync(new URL('../../docs/game/LEVELS.md', import.meta.url), lines.join('\n') + '\n')
  console.log(`merged ${levels.length} levels`)
} else {
  const mode = cmd === 'docks' ? 'docks' : 'journey'
  const n = Number(arg)
  const t0 = performance.now()
  const levels = buildChapter(mode, n)
  writeFileSync(new URL(`${mode}-${n}.json`, OUT), JSON.stringify(levels))
  console.log(`${mode} ${n}: ${levels.length} levels, opt ${levels.map((l) => l.opt).join(' ')} (${((performance.now() - t0) / 1000).toFixed(0)} s)`)
}
