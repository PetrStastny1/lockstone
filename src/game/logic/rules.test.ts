import assert from 'node:assert/strict'
import { test } from 'node:test'
import { COLOUR, GAP, PLAIN, isWon, lineMoves, lockedMask, parseCells, play, slide, smartMoves, stars, type Level } from './rules.ts'
import { act, startSession, undo } from './session.ts'
import { solve } from './solver.ts'

const journey = (rows: string[], targets: [number, number][], extra: Partial<Level> = {}): Level => {
  const w = rows[0].length
  return { id: 't', mode: 'journey', w, h: rows.length, rows, targets: targets.map(([x, y]) => y * w + x), opt: 0, solution: [], chapter: 1, ...extra }
}

test('a cargo tile locks on its own pad and then behaves as a wall', () => {
  const level = journey(['A_..', '....'], [[1, 0]])
  const cells = slide(level, parseCells(level), 0)!
  assert.equal(cells[1], COLOUR)
  assert.equal(lockedMask(level, cells)[1], 1)
  assert.ok(isWon(level, cells))
  // The gap (now at 0) cannot take the locked tile back.
  assert.equal(slide(level, cells, 1), null)
})

test('a locked tile blocks the gap for good, so the order of deliveries matters', () => {
  // B's pad sits in the 2-wide passage between two rooms; locking B first leaves a 1-wide corridor A cannot cross.
  const level = journey(['A.#..', '.B_..', '.....', '..#..'], [[4, 0], [2, 1]])
  assert.equal(solve(level, parseCells(level)).status, 'solved')
  const cells = slide(level, parseCells(level), 6)! // B steps right onto its pad in the passage
  assert.equal(lockedMask(level, cells)[7], 1)
  assert.equal(solve(level, cells).status, 'stuck')
})

test('a cargo tile on another colour\u2019s pad does not lock', () => {
  const level = journey(['AB_.'], [[3, 0], [2, 0]])
  const cells = slide(level, parseCells(level), 0) ?? slide(level, parseCells(level), 1)!
  // Slide A... A is not adjacent; slide B onto its own pad instead and A stays free.
  assert.equal(cells[2], COLOUR + 1)
  assert.equal(lockedMask(level, cells)[2], 1)
  const amber = journey(['_A..'], [[3, 0], [0, 0]])
  const moved = slide(amber, parseCells(amber), 1)!
  assert.equal(lockedMask(amber, moved)[0], 0)
})

test('rail tiles only move along their groove', () => {
  const level = journey(['_-', '|.', 'A.'], [[1, 2]])
  const cells = parseCells(level)
  assert.ok(slide(level, cells, 1)) // rail-h moves left into the gap
  assert.ok(slide(level, cells, 2)) // rail-v moves up into the gap
  const vertical = journey(['-.', '_.', 'A.'], [[1, 2]])
  assert.equal(slide(vertical, parseCells(vertical), 0), null) // rail-h cannot move down
})

test('tapping in the gap\u2019s row slides the whole line', () => {
  const level = journey(['...._', 'A....'], [[0, 0]])
  assert.deepEqual(lineMoves(level, parseCells(level), 0), [3, 2, 1, 0])
  assert.equal(lineMoves(level, parseCells(level), 5), null)
})

test('smart move routes the gap without moving the tile or locking anything by accident', () => {
  const level = journey(['....', '.A..', '...B', '_...'], [[3, 1], [2, 1]])
  const cells = parseCells(level)
  const tile = 5
  const route = smartMoves(level, cells, tile, 'right')!
  assert.ok(route)
  assert.equal(route.at(-1), tile)
  assert.ok(route.slice(0, -1).every((c) => c !== tile))
  const end = play(level, cells, route)!
  assert.equal(end[6], COLOUR) // A stepped right onto B's pad... and does not lock there
  assert.equal(lockedMask(level, end)[6], 0)
  // B never landed on its own pad during the route.
  let cur = cells
  for (const m of route.slice(0, -1)) {
    cur = slide(level, cur, m)!
    assert.equal(lockedMask(level, cur).reduce((a, b) => a + b, 0), 0)
  }
})

test('Docks lanes lock as a prefix from the exit inward', () => {
  const level: Level = { id: 'd', mode: 'docks', w: 3, h: 2, rows: ['BA_', 'AAB'], lanes: [[3, 4, 5], [0, 1]], opt: 0, solution: [], chapter: 1 }
  // Lane A is [3,4,5]: 3 and 4 hold A, 5 holds B, so only 3 and 4 lock; lane B [0,1]: 0 holds B, 1 holds A.
  const cells = parseCells(level)
  const locked = lockedMask(level, cells)
  assert.deepEqual([...locked], [1, 0, 0, 1, 1, 0])
  assert.ok(!isWon(level, cells))
})

test('stars compare moves with the solver optimum', () => {
  assert.equal(stars(20, 20), 3)
  assert.equal(stars(24, 20), 2)
  assert.equal(stars(26, 20), 1)
  assert.equal(stars(10, 8), 2)
})

test('session undo restores board, ids and moves; limits stop extra moves', () => {
  const level = journey(['A..', '.._'], [[2, 0]], { limit: 2 })
  let s = startSession(level)
  const first = act(s, [4])!
  s = first.session
  assert.equal(s.moves, 1)
  assert.equal(first.steps[0].id, s.ids[5])
  assert.equal(act(s, [3, 0]), null)
  const back = undo(s)!
  assert.equal(back.moves, 0)
  assert.deepEqual([...back.cells], [...parseCells(level)])
  assert.equal(back.cells[5], GAP)
  assert.equal(back.cells[4], PLAIN)
})
