import assert from 'node:assert/strict'
import { test } from 'node:test'
import levels from '../../content/levels.json' with { type: 'json' }
import { STUCK_GRACE, forgiving, freeHintKey, hintPlan, hintPrice, stuckVisible, undoCost } from './assist.ts'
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

test('undo is free in chapter 1 and counts for stars from chapter 2 on', () => {
  for (const [level, costly] of [[all[3], false], [j(2), true]] as const) {
    let s = startSession(level)
    s = act(s, [level.solution[0]])!.session
    s = act(s, [level.solution[1], level.solution[2]])!.session
    assert.equal(starMoves(s), 3)
    const back = undo(s, undoCost(level, 1) > 0)!
    assert.equal(back.moves, 1)
    assert.equal(back.wasted, costly ? 2 : 0)
    assert.equal(starMoves(back), costly ? 3 : 1)
    // Undo to the start: every taken-back slide counts.
    const start = rewindTo(s, 0, costly)
    assert.equal(start.moves, 0)
    assert.equal(start.wasted, costly ? 3 : 0)
    assert.equal(movesAt(s, 1), 1)
    assert.equal(movesAt(s, 2), 3)
  }
})

test('a costly undo still lets the player finish; the stars see the extra moves', () => {
  const level = j(3)
  let s = startSession(level)
  s = act(s, [level.solution[0]])!.session
  s = undo(s, true)!
  for (const cell of level.solution) s = act(s, [cell])!.session
  assert.equal(s.moves, level.solution.length)
  assert.equal(starMoves(s), level.solution.length + 1)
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
  assert.equal(freeHintKey({ mode: 'journey', chapter: 3 }), 'journey-3')
  assert.equal(freeHintKey({ mode: 'journey', chapter: 0 }), null)
  let p = freshProgress()
  assert.ok(hasFreeHint(p, 'journey-3'))
  p = useFreeHint(p, 'journey-3')
  assert.ok(!hasFreeHint(p, 'journey-3'))
  assert.ok(hasFreeHint(p, 'docks-3'))
  assert.ok(!hasFreeHint(p, null))
  assert.equal(useFreeHint(p, 'journey-3'), p)
})
