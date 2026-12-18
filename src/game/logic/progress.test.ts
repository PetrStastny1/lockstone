import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buyFinish, completeDaily, completeLevel, equipFinish, freshProgress, isUnlocked, liveStreak, nextFinish, seals, spend } from './progress.ts'
import type { Level } from './rules.ts'

const level = (id: string, opt = 20, chapter = 1): Level => ({ id, mode: 'journey', w: 2, h: 1, rows: ['A_'], targets: [1], opt, solution: [], chapter })

test('first clear pays 10 coins plus 5 per star; replays pay only for new stars', () => {
  const p0 = freshProgress()
  const first = completeLevel(p0, level('j1'), 25)
  assert.deepEqual([first.reward.stars, first.reward.coins, first.reward.firstClear], [2, 20, true])
  const same = completeLevel(first.progress, level('j1'), 25)
  assert.equal(same.reward.coins, 0)
  const better = completeLevel(same.progress, level('j1'), 20)
  assert.deepEqual([better.reward.stars, better.reward.newStars, better.reward.coins], [3, 1, 5])
  assert.equal(better.progress.coins, p0.coins + 25)
  assert.equal(better.progress.best.j1, 20)
})

test('coins never go below zero and finishes are bought once', () => {
  const p = freshProgress()
  assert.equal(spend(p, p.coins + 1), null)
  assert.equal(buyFinish({ ...p, coins: 10 }, 'slate'), null)
  const bought = buyFinish({ ...p, coins: 60 }, 'slate')!
  assert.equal(bought.coins, 10)
  assert.equal(bought.finish, 'slate')
  assert.equal(buyFinish(bought, 'slate'), null)
  assert.equal(equipFinish(bought, 'marble').finish, 'slate')
  assert.equal(equipFinish(bought, 'ivory').finish, 'ivory')
  assert.deepEqual(nextFinish(bought), { id: 'walnut', price: 100 })
})

test('daily pays once per day and the streak continues only from yesterday', () => {
  let p = freshProgress()
  const d1 = completeDaily(p, '2026-12-17')
  assert.deepEqual([d1.coins, d1.streak], [30, 1])
  const again = completeDaily(d1.progress, '2026-12-17')
  assert.equal(again.coins, 0)
  const d2 = completeDaily(d1.progress, '2026-12-18')
  assert.deepEqual([d2.coins, d2.streak], [35, 2])
  p = d2.progress
  assert.equal(liveStreak(p, '2026-12-19'), 2)
  assert.equal(liveStreak(p, '2026-12-20'), 0)
  assert.equal(completeDaily(p, '2026-12-21').streak, 1)
})

test('levels unlock in order and chapter seals need every level', () => {
  const list = [level('j1'), level('j2'), level('j3', 20, 2)]
  let p = freshProgress()
  assert.ok(isUnlocked(p, list, 0))
  assert.ok(!isUnlocked(p, list, 1))
  p = completeLevel(p, list[0], 20).progress
  assert.ok(isUnlocked(p, list, 1))
  assert.deepEqual(seals(p, list).map((s) => s.cleared), [false, false])
  p = completeLevel(p, list[1], 30).progress
  assert.deepEqual(seals(p, list).map((s) => [s.cleared, s.perfect]), [[true, false], [false, false]])
})
