// Builds the shipped level set: seeded candidates -> full solver analysis -> difficulty-sorted picks per chapter.
// Run: node tools/levels/build.ts [journey|docks] [chapter]   (writes tools/levels/out/<mode>-<chapter>.json)
//      node tools/levels/build.ts merge                       (writes src/content/levels.json + docs/game/LEVELS.md)
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { parseCells, type Level } from '../../src/game/logic/rules.ts'
import { analyse, type Analysis } from '../../src/game/logic/solver.ts'
import { docksCandidate, journeyCandidate, type DocksSpec, type JourneySpec } from '../../src/game/logic/generate.ts'
import { seeded } from '../../src/game/logic/random.ts'
import { naiveShare } from '../../src/game/logic/naive.ts'

const OUT = new URL('./out/', import.meta.url)
const CAP = 600_000

type J = Omit<JourneySpec, 'choke'> & { choke?: number }
const j = (w: number, h: number, walls: number, cargo: number, railsH = 0, railsV = 0, choke = 0.85): J => ({ w, h, walls, cargo, railsH, railsV, choke })
const d = (w: number, h: number, walls: number, colours: number): DocksSpec => ({ w, h, walls, colours })

interface Chapter<S> {
  specs: S[]
  pool: number
  /** Level positions (1-based within the chapter) that get a move limit. */
  limited?: (pos: number) => boolean
  minTraps?: number
  minOpt?: number
  /** Every pick with two or more cargo must have an ordering decision (the naive player fails in some order). */
  requireOrder?: boolean
  maxOpt?: number
}

const JOURNEY: Chapter<J>[] = [
  { specs: [j(4, 3, 0, 1), j(5, 4, 1, 1), j(5, 4, 2, 2, 0, 0, 1), j(6, 4, 2, 2, 0, 0, 1), j(5, 4, 1, 2, 0, 0, 1)], pool: 45, maxOpt: 30, requireOrder: true },
  { specs: [j(6, 4, 3, 2), j(5, 5, 4, 2), j(6, 4, 4, 2), j(5, 4, 2, 2, 0, 0, 1)], pool: 70, minTraps: 1 },
  { specs: [j(6, 4, 2, 2, 1, 1, 1), j(5, 5, 3, 2, 1, 1, 1), j(6, 4, 3, 2, 2, 0, 1), j(5, 4, 2, 2, 1, 0, 1)], pool: 45, requireOrder: true },
  { specs: [j(5, 4, 1, 3), j(6, 4, 3, 3), j(5, 5, 4, 3)], pool: 60 },
  { specs: [j(6, 4, 3, 2), j(5, 5, 4, 2), j(6, 4, 2, 2, 1, 0)], pool: 70, minTraps: 1, limited: (p) => p % 5 !== 1 },
  { specs: [j(6, 4, 4, 2, 1, 1), j(5, 5, 4, 2, 1, 1), j(6, 5, 5, 2, 1, 1)], pool: 70, minTraps: 1 },
  { specs: [j(7, 5, 6, 2, 0, 0, 1), j(6, 5, 5, 2, 0, 0, 1), j(7, 5, 7, 2, 1, 0, 1)], pool: 30, minOpt: 14, requireOrder: true },
  { specs: [j(5, 4, 3, 3, 1, 0), j(4, 4, 0, 3, 0, 1), j(6, 4, 4, 3, 0, 1)], pool: 60 },
  { specs: [j(6, 4, 3, 3), j(5, 5, 4, 2, 1, 1), j(6, 5, 5, 2)], pool: 70, minTraps: 1, minOpt: 14, limited: (p) => p % 5 !== 1 },
  { specs: [j(6, 4, 3, 3), j(5, 5, 4, 3), j(7, 5, 6, 2, 1, 1), j(5, 4, 3, 3, 1, 0)], pool: 80, minTraps: 1, limited: (p) => p % 2 === 0 },
]

const DOCKS: Chapter<DocksSpec>[] = [
  { specs: [d(3, 3, 0, 2), d(4, 3, 0, 2), d(4, 4, 0, 2)], pool: 60 },
  { specs: [d(4, 3, 0, 3), d(4, 4, 3, 3), d(4, 4, 0, 2)], pool: 55 },
  { specs: [d(5, 3, 2, 3), d(4, 4, 3, 3), d(5, 4, 6, 3)], pool: 45 },
]

interface Scored {
  level: Level
  a: Analysis
  score: number
}

function difficulty(level: Level, a: Analysis): number {
  const tiles = level.mode === 'journey' ? (level.targets?.length ?? 0) : (level.lanes?.length ?? 0)
  const rails = level.rows.join('').replace(/[^-|]/g, '').length
  return a.opt * 0.08 + a.trapMoves * 1.1 + a.deadShare * 10 + tiles * 0.7 + rails * 0.4 - a.firstOptimalMoves * 0.3
}

function hand(rows: string[], targets: [number, number][]): Level {
  const w = rows[0].length
  return { id: '', mode: 'journey', w, h: rows.length, rows, targets: targets.map(([x, y]) => y * w + x), opt: 0, solution: [], chapter: 1 }
}

function finish(level: Level, a: Analysis, id: string, chapter: number, limited: boolean): Level {
  const out: Level = { ...level, id, chapter, opt: a.opt, solution: a.path }
  if (limited) out.limit = a.opt + Math.max(6, Math.ceil(a.opt * 0.3))
  return out
}

function pool<S>(mode: 'journey' | 'docks', ch: Chapter<S>, seed: number): Scored[] {
  const rng = seeded(seed)
  const seen = new Set<string>()
  const out: Scored[] = []
  for (let attempt = 0; out.length < ch.pool && attempt < ch.pool * 12; attempt++) {
    const spec = ch.specs[attempt % ch.specs.length]
    const level = mode === 'journey' ? journeyCandidate({ choke: 0.85, ...(spec as J) } as JourneySpec, rng) : docksCandidate(spec as DocksSpec, rng)
    if (!level) continue
    const key = level.rows.join('/') + JSON.stringify(level.targets ?? level.lanes)
    if (seen.has(key)) continue
    seen.add(key)
    const a = analyse(level, parseCells(level), CAP)
    if (!a || a.opt < (ch.minOpt ?? 6)) continue
    if (ch.maxOpt && a.opt > ch.maxOpt) continue
    if (ch.minTraps && a.trapMoves < ch.minTraps) continue
    if (ch.requireOrder && (level.targets?.length ?? 0) > 1 && naiveShare(level) === 1) continue
    out.push({ level, a, score: difficulty(level, a) })
  }
  return out.sort((x, y) => x.score - y.score)
}

/** 15 picks spread over the sorted pool, rising, with a breather at positions 6 and 11. */
function spread(sorted: Scored[], count: number, from = 0.08): Scored[] {
  if (sorted.length < count) throw new Error(`pool too small: ${sorted.length}`)
  const picks: Scored[] = []
  const used = new Set<number>()
  for (let i = 0; i < count; i++) {
    let q = from + (1 - from) * (i / (count - 1))
    if (i === 5 || i === 10) q -= 0.18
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
  const sorted = pool(mode, chapter as Chapter<J | DocksSpec>, (mode === 'journey' ? 7001 : 9001) + n * 131)
  const levels: Level[] = []
  if (mode === 'journey' && n === 1) {
    // Hand-made opening: one tap locks the cargo; then a short loop; then the first lock trap.
    const first = [hand(['....', '.A_.', '....'], [[2, 1]]), hand(['....', '.A..', '..._'], [[3, 1]])]
    first.forEach((level, i) => {
      const a = analyse(level, parseCells(level))
      if (!a) throw new Error('hand level unsolvable')
      levels.push(finish(level, a, `${prefix}${i + 1}`, n, false))
    })
    const trap = pool('journey', { specs: [j(5, 4, 2, 2, 0, 0, 1), j(6, 4, 2, 2, 0, 0, 1)], pool: 40, minTraps: 1, maxOpt: 22 }, 4242)
      .sort((x, y) => y.a.trapMoves - x.a.trapMoves || x.a.opt - y.a.opt)[0]
    levels.push(finish(trap.level, trap.a, `${prefix}3`, n, false))
    const rest = spread(sorted, 12, 0)
    rest.forEach((s, i) => levels.push(finish(s.level, s.a, `${prefix}${i + 4}`, n, false)))
  } else {
    spread(sorted, 15).forEach((s, i) => levels.push(finish(s.level, s.a, `${prefix}${base + i + 1}`, n, chapter.limited?.(i + 1) ?? false)))
  }
  return levels
}

const [cmd, arg] = process.argv.slice(2)
mkdirSync(OUT, { recursive: true })
if (cmd === 'merge') {
  const files = readdirSync(OUT).filter((f) => f.endsWith('.json')).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
  const levels: Level[] = files.flatMap((f) => JSON.parse(readFileSync(new URL(f, OUT), 'utf8')) as Level[])
  const order = (l: Level) => (l.mode === 'journey' ? 0 : 1000) + Number(l.id.slice(1))
  levels.sort((a, b) => order(a) - order(b))
  writeFileSync(new URL('../../src/content/levels.json', import.meta.url), JSON.stringify(levels))
  const lines = ['# Shipped levels', '', 'Generated by `tools/levels/build.ts`. Optimum from the BFS solver; difficulty columns from the full state graph.', '', '| id | ch | size | tiles | rails | limit | opt | states | dead % | traps |', '|---|---|---|---|---|---|---|---|---|---|']
  for (const l of levels) {
    const a = analyse(l, parseCells(l), 2_000_000)!
    const tiles = l.mode === 'journey' ? l.targets!.length : l.lanes!.length
    const rails = l.rows.join('').replace(/[^-|]/g, '').length
    lines.push(`| ${l.id} | ${l.chapter} | ${l.w}×${l.h} | ${tiles} | ${rails} | ${l.limit ?? ''} | ${l.opt} | ${a.states} | ${(a.deadShare * 100).toFixed(1)} | ${a.trapMoves} |`)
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
