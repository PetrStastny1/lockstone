import assert from 'node:assert/strict'
import { test } from 'node:test'
import { HINT_PRICE, MAX_BANKED_HINTS, bankHint, buyFinish, buyTheme, collectPrompt, completeDaily, completeLevel, dailySettled, equipFinish, equipTheme, freshProgress, isUnlocked, liveStreak, nextFinish, seals, spend, useBankedHint } from './progress.ts'
import type { Level } from './rules.ts'

const level = (id: string, opt = 20, chapter = 1, par = opt): Level => ({ id, mode: 'journey', w: 2, h: 1, rows: ['A_'], targets: [1], opt, par, solution: [], chapter })

test('first clear pays 5 coins plus 3 per star; replays pay only for new stars', () => {
  const p0 = freshProgress()
  const first = completeLevel(p0, level('j1'), 25)
  assert.deepEqual([first.reward.stars, first.reward.coins, first.reward.firstClear], [2, 11, true])
  const same = completeLevel(first.progress, level('j1'), 25)
  assert.equal(same.reward.coins, 0)
  const better = completeLevel(same.progress, level('j1'), 20)
  assert.deepEqual([better.reward.stars, better.reward.newStars, better.reward.coins], [3, 1, 3])
  assert.equal(better.progress.coins, p0.coins + 14)
  assert.equal(better.progress.best.j1, 20)
})

test('stars count against par (the smart-move target); the absolute optimum earns Perfect', () => {
  const l = level('j1', 18, 1, 24)
  const atPar = completeLevel(freshProgress(), l, 24).reward
  assert.deepEqual([atPar.stars, atPar.perfect], [3, false])
  const atOpt = completeLevel(freshProgress(), l, 18).reward
  assert.deepEqual([atOpt.stars, atOpt.perfect], [3, true])
  assert.equal(completeLevel(freshProgress(), l, 30).reward.stars, 2)
})

test('a hint costs as much as several levels pay', () => {
  assert.ok(HINT_PRICE >= 3 * 14)
})

test('the "ready to collect" prompt shows once per finish', () => {
  const rich = { ...freshProgress(), coins: 100 }
  const first = collectPrompt(rich)
  assert.equal(first.finish, 'slate')
  assert.equal(collectPrompt(first.progress).finish, null)
  assert.equal(collectPrompt(freshProgress()).finish, null)
})

test('the Noir theme is bought once with coins and can be switched back', () => {
  const p = { ...freshProgress(), coins: 500 }
  const noir = buyTheme(p, 'noir')!
  assert.equal(noir.theme, 'noir')
  assert.equal(noir.coins, 100)
  assert.equal(buyTheme(noir, 'noir'), null)
  assert.equal(buyTheme({ ...freshProgress(), coins: 10 }, 'noir'), null)
  assert.equal(equipTheme(noir, 'atelier').theme, 'atelier')
  assert.equal(equipTheme(freshProgress(), 'noir').theme, 'atelier')
})

test('coins never go below zero and finishes are bought once', () => {
  const p = freshProgress()
  assert.equal(spend(p, p.coins + 1), null)
  assert.equal(buyFinish({ ...p, coins: 10 }, 'slate'), null)
  const bought = buyFinish({ ...p, coins: 90 }, 'slate')!
  assert.equal(bought.coins, 10)
  assert.equal(bought.finish, 'slate')
  assert.equal(buyFinish(bought, 'slate'), null)
  assert.equal(equipFinish(bought, 'marble').finish, 'slate')
  assert.equal(equipFinish(bought, 'ivory').finish, 'ivory')
  assert.deepEqual(nextFinish(bought), { id: 'walnut', price: 160 })
})

test('daily pays once per day and the streak continues only from yesterday', () => {
  let p = freshProgress()
  const d1 = completeDaily(p, '2026-12-17')
  assert.deepEqual([d1.coins, d1.streak], [25, 1])
  const again = completeDaily(d1.progress, '2026-12-17')
  assert.equal(again.coins, 0)
  const d2 = completeDaily(d1.progress, '2026-12-18')
  assert.deepEqual([d2.coins, d2.streak], [30, 2])
  p = d2.progress
  assert.equal(liveStreak(p, '2026-12-19'), 2)
  assert.equal(liveStreak(p, '2026-12-20'), 0)
  assert.equal(completeDaily(p, '2026-12-21').streak, 1)
})

test('a daily older than the last claimed one pays nothing and keeps the last date and streak', () => {
  const d18 = completeDaily(completeDaily(freshProgress(), '2026-12-17').progress, '2026-12-18').progress
  for (const older of ['2026-12-17', '2026-12-10', '2025-12-31']) {
    const res = completeDaily(d18, older)
    assert.equal(res.coins, 0, older)
    assert.equal(res.progress, d18, older)
    assert.equal(res.streak, 2, older)
  }
  // Clock back to the 10th, claim, clock forward again: the 18th stays claimed and the 19th still continues the streak.
  assert.deepEqual([completeDaily(d18, '2026-12-19').coins, completeDaily(d18, '2026-12-19').streak], [35, 3])
})

test('dailySettled marks the last claimed day and every earlier one, so a turned-back clock sees no open offer', () => {
  assert.equal(dailySettled(freshProgress(), '2026-12-18'), false)
  const d18 = completeDaily(freshProgress(), '2026-12-18').progress
  for (const key of ['2026-12-18', '2026-12-17', '2025-01-01']) {
    assert.equal(dailySettled(d18, key), true, key)
    assert.equal(completeDaily(d18, key).coins, 0, key)
  }
  assert.equal(dailySettled(d18, '2026-12-19'), false)
  assert.ok(completeDaily(d18, '2026-12-19').coins > 0)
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

test('a video hint banked away from its board is one free hint, used exactly once', () => {
  const p0 = freshProgress()
  assert.equal(p0.bankedHints, 0)
  assert.equal(useBankedHint(p0), null)
  const banked = bankHint(p0)
  assert.equal(banked.bankedHints, 1)
  assert.equal(banked.coins, p0.coins)
  const used = useBankedHint(banked)!
  assert.equal(used.bankedHints, 0)
  assert.equal(used.coins, p0.coins)
  assert.equal(useBankedHint(used), null)
  assert.equal(bankHint({ ...p0, bankedHints: MAX_BANKED_HINTS }).bankedHints, MAX_BANKED_HINTS)
})
