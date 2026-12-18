// Per-level and per-chapter depth metrics: dead-end share, trap decisions and branching along the smart-move par
// route, naive delivery-order failures and stars of a naive smart-move player. The first table is the campaign as
// played (Journey and the woven-in Docks per chapter), then each kind of level per campaign chapter.
// Usage: node tools/levels/metrics.ts [levels.json] [--all]
import { readFileSync } from 'node:fs'
import { measure, type Metrics } from './measure.ts'
import type { Level } from '../../src/game/logic/rules.ts'

const file = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : new URL('../../src/content/levels.json', import.meta.url)
const levels = JSON.parse(readFileSync(file, 'utf8')) as Level[]
const rows: (Metrics & { id: string; chapter: number; mode: string })[] = []
for (const l of levels) {
  const m = measure(l)
  rows.push({ id: l.id, chapter: l.chapter, mode: l.mode, ...m })
  if (process.argv.includes('--all')) console.log(`${l.id}\t${JSON.stringify(m)}`)
}
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length)
const pct = (x: number) => (x * 100).toFixed(1)
console.log('| campaign ch | levels | docks | dead % | trap decisions (smart route) | journey par | docks par | max par jump dock vs. level before | naive journey 3★/2★/1★/fail |')
console.log('|---|---|---|---|---|---|---|---|---|')
for (const ch of new Set(rows.map((r) => r.chapter))) {
  const g = rows.filter((r) => r.chapter === ch)
  const jr = g.filter((r) => r.mode === 'journey')
  const dr = g.filter((r) => r.mode === 'docks')
  const jump = Math.max(...rows.flatMap((r, i) => (r.chapter === ch && r.mode === 'docks' && i > 0 ? [r.par - rows[i - 1].par] : [-Infinity])))
  const st = [3, 2, 1, 0].map((s) => jr.filter((r) => r.naiveStars === s).length).join('/')
  console.log(`| ${ch} | ${g.length} | ${dr.length} | ${pct(mean(g.map((r) => r.dead)))} | ${mean(g.map((r) => r.decisions)).toFixed(1)} | ${mean(jr.map((r) => r.par)).toFixed(0)} | ${mean(dr.map((r) => r.par)).toFixed(0)} | ${jump > -Infinity ? `${jump > 0 ? '+' : ''}${jump}` : '–'} | ${st} |`)
}
console.log('')
console.log('| mode | ch | dead % | traps (opt route) | trap decisions (smart route) | branching | naive order fail % | opt | par | naive 3★/2★/1★/fail |')
console.log('|---|---|---|---|---|---|---|---|---|---|')
for (const mode of ['journey', 'docks']) {
  const chapters = [...new Set(rows.filter((r) => r.mode === mode).map((r) => r.chapter))]
  for (const ch of chapters) {
    const g = rows.filter((r) => r.mode === mode && r.chapter === ch)
    const st = [3, 2, 1, 0].map((s) => g.filter((r) => r.naiveStars === s).length).join('/')
    console.log(`| ${mode} | ${ch} | ${(mean(g.map((r) => r.dead)) * 100).toFixed(1)} | ${mean(g.map((r) => r.traps)).toFixed(1)} | ${mean(g.map((r) => r.decisions)).toFixed(1)} | ${mean(g.map((r) => r.branching)).toFixed(1)} | ${mode === 'journey' ? (mean(g.map((r) => 1 - r.naiveShare)) * 100).toFixed(0) : '–'} | ${mean(g.map((r) => r.opt)).toFixed(0)} | ${mean(g.map((r) => r.par)).toFixed(0)} | ${mode === 'journey' ? st : '–'} |`)
  }
}
