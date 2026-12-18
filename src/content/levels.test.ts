import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isWon, lockedMask, parseCells, play, type Level } from '../game/logic/rules.ts'
import { analyse, solve } from '../game/logic/solver.ts'
import levels from './levels.json' with { type: 'json' }

const all = levels as Level[]
const journey = all.filter((l) => l.mode === 'journey')
const docks = all.filter((l) => l.mode === 'docks')

test('the set ships 150 Journey and 45 Docks levels in chapters of 15', () => {
  assert.equal(journey.length, 150)
  assert.equal(docks.length, 45)
  assert.equal(new Set(all.map((l) => l.id)).size, all.length)
  for (const list of [journey, docks]) {
    list.forEach((l, i) => assert.equal(l.chapter, Math.floor(i / 15) + 1, l.id))
  }
})

test('every level is well formed: one gap, nothing starts locked, lanes start on the rim, limits leave room', () => {
  for (const l of all) {
    const cells = parseCells(l)
    assert.equal(cells.filter((v) => v === 0).length, 1, l.id)
    assert.equal(lockedMask(l, cells).reduce((a, b) => a + b, 0), 0, `${l.id} starts with a locked tile`)
    if (l.limit !== undefined) assert.ok(l.limit >= l.opt + 6, l.id)
    for (const lane of l.lanes ?? []) {
      const x = lane[0] % l.w
      const y = Math.floor(lane[0] / l.w)
      assert.ok(x === 0 || y === 0 || x === l.w - 1 || y === l.h - 1, `${l.id} lane exit not on the rim`)
    }
  }
})

test('every shipped level is solved by its stored solution in exactly the recorded optimum', () => {
  for (const l of all) {
    const end = play(l, parseCells(l), l.solution)
    assert.ok(end && isWon(l, end), `${l.id} stored solution does not win`)
    assert.equal(l.solution.length, l.opt, l.id)
  }
})

test('the BFS solver confirms every recorded optimum is the fewest moves', () => {
  for (const l of all) {
    const result = solve(l, parseCells(l), 3_000_000)
    assert.equal(result.status, 'solved', l.id)
    if (result.status === 'solved') assert.equal(result.path.length, l.opt, l.id)
  }
})

test('the first levels teach in order: one tap, a short loop, then the first lock trap', () => {
  assert.equal(journey[0].opt, 1)
  assert.ok(journey[1].opt <= 10)
  assert.equal(journey[2].targets?.length, 2)
  // Level 3 has a wrong order: delivering the cargo whose pad closes the passage first makes it unwinnable.
  const a = analyse(journey[2], parseCells(journey[2]))!
  assert.ok(a.trapMoves >= 1 && a.deadShare > 0)
})

test('difficulty grows: later chapters need more moves on average', () => {
  const avg = (list: Level[]) => list.reduce((n, l) => n + l.opt, 0) / list.length
  assert.ok(avg(journey.slice(0, 15)) < avg(journey.slice(15, 45)))
  assert.ok(avg(journey.slice(0, 45)) < avg(journey.slice(105, 150)))
  assert.ok(avg(docks.slice(0, 15)) < avg(docks.slice(30, 45)))
})
