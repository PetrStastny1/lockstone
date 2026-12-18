import assert from 'node:assert/strict'
import { test } from 'node:test'
import levels from '../../content/levels.json' with { type: 'json' }
import { STUCK_GRACE, followOrder, forgiving, freeHintKey, hintPlan, hintPrice, newLocks, stuckVisible, undoCost } from './assist.ts'
import { HINT_PRICE, freshProgress, hasFreeHint, useFreeHint } from './progress.ts'
import { lockedMask, parseCells, play, type Level } from './rules.ts'
import { act, movesAt, rewindTo, startSession, starMoves, undo } from './session.ts'

const all = levels as unknown as Level[]
const j = (chapter: number) => all.find((l) => l.mode === 'journey' && l.chapter === chapter && (l.targets?.length ?? 0) >= 2)!

test('chapter 1 announces a dead end at once; later chapters only after the grace moves or when asked', () => {
  assert.ok(forgiving({ chapter: 1 }))
  assert.ok(!forgiving({ chapter: 2 }))
  assert.ok(!forgiving({ chapter: 0 }), 'the daily puzzle is not forgiving')
  assert.ok(stuckVisible({ chapter: 1 }, 5, 5, false))
  assert.ok(!stuckVisible({ chapter: 2 }, 5 + STUCK_GRACE - 1, 5, false))
  assert.ok(stuckVisible({ chapter: 2 }, 5 + STUCK_GRACE, 5, false))
  assert.ok(stuckVisible({ chapter: 7 }, 5, 5, true), 'asking (Hint) shows it at once')
})

test('walled-in cargo: a move that only shakes a tile on a dead line shows the dead end at once', () => {
  // Shakes add no board moves, so without them counting the grace would never run out.
  assert.ok(!stuckVisible({ chapter: 2 }, 5, 5, false, 0))
  assert.ok(stuckVisible({ chapter: 2 }, 5, 5, false, 1))
  assert.ok(stuckVisible({ chapter: 0 }, 6, 5, false, 3), 'the daily puzzle too')
})

test('undo is free in chapter 1 and counts for stars from chapter 2 on', () => {
  for (const [level, costly] of [[all[3], false], [j(2), true]] as const) {
    let s = startSession(level)
    s = act(s, [level.solution[0]])!.session
    s = act(s, [level.solution[1], level.solution[2]])!.session
    assert.equal(starMoves(s), 3)
    const back = undo(s, undoCost(level, 1) > 0)!
    assert.equal(back.moves, 1)
    // Two slides taken back, but a Restart would cost only the one move to get here again.
    assert.equal(back.wasted, costly ? 1 : 0)
    assert.equal(starMoves(back), costly ? 2 : 1)
    // Undo to the start is a Restart: +0.
    const start = rewindTo(s, 0, costly)
    assert.equal(start.moves, 0)
    assert.equal(start.wasted, 0)
    assert.equal(movesAt(s, 1), 1)
    assert.equal(movesAt(s, 2), 3)
  }
})

test('a costly undo still lets the player finish; the stars see the extra moves', () => {
  const level = j(3)
  let s = startSession(level)
  for (const cell of level.solution.slice(0, 3)) s = act(s, [cell])!.session
  s = undo(s, true)!
  for (const cell of level.solution.slice(2)) s = act(s, [cell])!.session
  assert.equal(s.moves, level.solution.length)
  assert.equal(starMoves(s), level.solution.length + 1)
})

test('undo to the last good move never costs more than Restart', () => {
  const level = j(2)
  const restart = startSession(level)
  // A wrong first lock and some moves after it: the last good state is move 0, so going back is a Restart (+0).
  let s = startSession(level)
  for (const cell of level.solution.slice(0, 7)) s = act(s, [cell])!.session
  s = { ...s, wasted: 4 }
  const back = rewindTo(s, 0, true)
  assert.equal(back.wasted, restart.wasted)
  assert.equal(starMoves(back), starMoves(restart))
  assert.equal(undo(act(startSession(level), [level.solution[0]])!.session, true)!.wasted, 0, 'plain undo to the start too')
  // Anywhere else the added cost is at most the moves a Restart would make the player replay to get back there.
  for (let k = 1; k < s.history.length; k++) {
    const r = rewindTo(s, k, true)
    const replay = r.moves
    assert.ok(r.wasted - s.wasted <= replay, `rewind to ${k}`)
    assert.ok(r.wasted - s.wasted <= s.moves - r.moves, `rewind to ${k}: never more than was taken back`)
  }
  assert.equal(rewindTo(s, 5, true).wasted, 4 + 2, 'two taken back, five to replay: +2')
  assert.equal(rewindTo(s, 2, true).wasted, 4 + 2, 'five taken back, two to replay: +2')
})

test('hint order chips: a matching lock takes off the first chip, any other lock clears them', () => {
  assert.deepEqual(followOrder([2, 0, 1], [2]), [0, 1])
  assert.deepEqual(followOrder([2, 0, 1], [0]), [])
  assert.deepEqual(followOrder([2, 0, 1], [2, 0]), [1])
  assert.deepEqual(followOrder([2, 0, 1], []), [2, 0, 1])
  const level = j(2)
  const start = parseCells(level)
  const plan = hintPlan(level, start, level.solution)
  const at = play(level, start, plan.steps)!
  assert.deepEqual(newLocks(level, start, at), [plan.order[0]], 'the hint path locks the first chip colour')
})

test('a hint shows the whole path to the next lock and the delivery order', () => {
  for (const level of [j(2), j(4), all.find((l) => l.mode === 'docks')!]) {
    const start = parseCells(level)
    const plan = hintPlan(level, start, level.solution)
    assert.ok(plan.steps.length >= 1 && plan.steps.length <= level.solution.length)
    const at = play(level, start, plan.steps)!
    const locks = (c: Int8Array) => lockedMask(level, c).reduce((a, b) => a + b, 0)
    assert.ok(locks(at) > locks(start), `${level.id}: the path ends on a lock`)
    const before = play(level, start, plan.steps.slice(0, -1))!
    assert.equal(locks(before), locks(start), `${level.id}: no earlier lock on the path`)
    if (level.mode === 'journey') assert.deepEqual([...plan.order].sort(), level.targets!.map((_, c) => c), 'every cargo once')
    else assert.ok(plan.order.length >= 1 && plan.order.length <= 4)
  }
})

test('hint price: full price, less when only a few moves are left; one free hint per chapter', () => {
  assert.equal(hintPrice(30), HINT_PRICE)
  assert.equal(hintPrice(2), 20)
  assert.equal(hintPrice(0), 10)
  assert.equal(freeHintKey({ chapter: 3 }), 'chapter-3')
  assert.equal(freeHintKey({ chapter: 0 }), null)
  // Journey and Docks levels of one campaign chapter share its free hint.
  const ch3 = all.filter((l) => l.chapter === 3)
  assert.ok(ch3.some((l) => l.mode === 'docks') && ch3.some((l) => l.mode === 'journey'))
  assert.equal(new Set(ch3.map(freeHintKey)).size, 1)
  let p = freshProgress()
  assert.ok(hasFreeHint(p, 'chapter-3'))
  p = useFreeHint(p, 'chapter-3')
  assert.ok(!hasFreeHint(p, 'chapter-3'))
  assert.ok(hasFreeHint(p, 'chapter-4'))
  assert.ok(!hasFreeHint(p, null))
  assert.equal(useFreeHint(p, 'chapter-3'), p)
})
