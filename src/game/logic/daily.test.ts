import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dailyDayOf, dailyLevel, dayKey, previousDay } from './daily.ts'
import { isWon, parseCells, play } from './rules.ts'
import { solve } from './solver.ts'

test('day keys are UTC dates', () => {
  assert.equal(dayKey(Date.UTC(2026, 11, 18, 23, 59)), '2026-12-18')
  assert.equal(dayKey(Date.UTC(2026, 11, 19, 0, 1)), '2026-12-19')
  assert.equal(previousDay('2027-01-01'), '2026-12-31')
})

test('the same date always gives the same puzzle, other dates differ', () => {
  const a = dailyLevel('2026-12-18')
  const b = dailyLevel('2026-12-18')
  assert.deepEqual(a, b)
  const days = ['2026-12-19', '2026-12-20', '2026-12-21', '2027-03-01']
  const rows = new Set([a, ...days.map(dailyLevel)].map((l) => l.rows.join('/') + l.targets?.join(',')))
  assert.equal(rows.size, 5)
})

test('a month of daily puzzles is solvable, in range, and the stored optimum is minimal', () => {
  for (let d = 0; d < 31; d++) {
    const key = dayKey(Date.UTC(2027, 0, 1) + d * 86_400_000)
    const level = dailyLevel(key)
    assert.equal(level.id, `daily-${key}`)
    assert.ok(level.opt >= 16 && level.opt <= 40, key)
    const end = play(level, parseCells(level), level.solution)
    assert.ok(end && isWon(level, end), key)
    const best = solve(level, parseCells(level))
    assert.equal(best.status === 'solved' && best.path.length, level.opt, key)
  }
})

test('a daily puzzle carries the day it was generated for', () => {
  assert.equal(dailyDayOf(dailyLevel('2026-12-17')), '2026-12-17')
})
