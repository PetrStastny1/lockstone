// Reports how many Journey levels a naive player finishes in every delivery order. Usage: node tools/levels/naive.ts [--all]
import { readFileSync } from 'node:fs'
import { naiveShare } from '../../src/game/logic/naive.ts'
import type { Level } from '../../src/game/logic/rules.ts'

const levels = JSON.parse(readFileSync(new URL('../../src/content/levels.json', import.meta.url), 'utf8')) as Level[]
const byChapter = new Map<number, number[]>()
for (const level of levels.filter((l) => l.mode === 'journey')) {
  const share = naiveShare(level)
  byChapter.set(level.chapter, [...(byChapter.get(level.chapter) ?? []), share])
  if (process.argv.includes('--all')) console.log(`${level.id}\t${(share * 100).toFixed(0)}%`)
}
for (const [ch, list] of byChapter) {
  const trivial = list.filter((s) => s === 1).length
  console.log(`chapter ${ch}: naive succeeds in every order on ${trivial}/${list.length} levels; mean order success ${((list.reduce((a, b) => a + b, 0) / list.length) * 100).toFixed(0)}%`)
}
