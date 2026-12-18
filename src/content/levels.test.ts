import assert from 'node:assert/strict'
import { test } from 'node:test'
import { exitSide, isWon, lockedMask, neighbour, parseCells, play, stars, type Level } from '../game/logic/rules.ts'
import { analyse, solve } from '../game/logic/solver.ts'
import { laneBends } from '../game/logic/generate.ts'
import { naiveRuns } from '../game/logic/naive.ts'
import { parOf, smartPar } from '../game/logic/par.ts'
import { FIRST_DOCK_AFTER, weave } from './weave.ts'
import levels from './levels.json' with { type: 'json' }

const all = levels as Level[]
const journey = all.filter((l) => l.mode === 'journey')
const docks = all.filter((l) => l.mode === 'docks')

test('one campaign of 195 levels: 150 Journey in chapters of 15 (one idea each) with 45 Docks woven in', () => {
  assert.equal(journey.length, 150)
  assert.equal(docks.length, 45)
  assert.equal(new Set(all.map((l) => l.id)).size, all.length)
  journey.forEach((l, i) => assert.equal(l.id, `j${i + 1}`))
  docks.forEach((l, i) => assert.equal(l.id, `d${i + 1}`))
  journey.forEach((l, i) => assert.equal(l.chapter, Math.floor(i / 15) + 1, l.id))
  // Chapters run in order and every Docks level joins the chapter of the Journey level before it.
  all.forEach((l, i) => i > 0 && assert.ok(l.chapter >= all[i - 1].chapter, l.id))
  all.forEach((l, i) => l.mode === 'docks' && assert.equal(l.chapter, all[i - 1].chapter, l.id))
  assert.deepEqual(weave(journey, docks), all, 'levels.json is the woven order (npm run levels -- merge)')
})

test('the first dock comes right after the lock rule (level 9), then about every fourth level, and Journey ends it', () => {
  const at = all.map((l, i) => (l.mode === 'docks' ? i : -1)).filter((i) => i >= 0)
  assert.equal(all[at[0] - 1].id, `j${FIRST_DOCK_AFTER}`)
  assert.equal(at[0], FIRST_DOCK_AFTER)
  for (let k = 1; k < at.length; k++) assert.ok(at[k] - at[k - 1] >= 3 && at[k] - at[k - 1] <= 5, `gap before d${k + 1}`)
  assert.equal(all[all.length - 1].mode, 'journey')
  // Every chapter has Docks levels, two-colour docks before three-colour ones.
  for (let ch = 1; ch <= 10; ch++) assert.ok(all.some((l) => l.chapter === ch && l.mode === 'docks'), `chapter ${ch}`)
  const colours = docks.map((l) => l.lanes!.length)
  assert.deepEqual(colours, [...colours].sort())
})

test('every level is well formed: one gap, nothing starts locked, lanes start on the rim, limits leave room', () => {
  for (const l of all) {
    const cells = parseCells(l)
    assert.equal(cells.filter((v) => v === 0).length, 1, l.id)
    assert.equal(lockedMask(l, cells).reduce((a, b) => a + b, 0), 0, `${l.id} starts with a locked tile`)
    if (l.limit !== undefined) assert.ok(l.limit >= parOf(l) + 3, `${l.id}: the limit leaves a smart-move player no room`)
    assert.ok(l.par !== undefined && l.par >= l.opt, `${l.id}: par missing or below the optimum`)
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

test('every Journey level from 4 on has a real decision: two or more cargo, a delivery order that fails, dead ends', () => {
  for (const l of journey.slice(3)) {
    assert.ok((l.targets?.length ?? 0) >= 2, `${l.id}: single cargo`)
    const runs = naiveRuns(l)
    assert.ok(runs.some((r) => !Number.isFinite(r)), `${l.id}: every delivery order works`)
    const a = analyse(l, parseCells(l), 2_000_000)!
    assert.ok(a.deadShare >= 0.02, `${l.id}: almost no dead ends (${a.deadShare})`)
  }
})

test('stars are reachable with smart moves: par is the naive smart-move player in its best order, or the smart-move optimum', () => {
  for (const l of journey) {
    const naive = Math.min(...naiveRuns(l))
    if (Number.isFinite(naive)) {
      assert.equal(stars(naive, parOf(l)), 3, `${l.id}: naive smart-move player gets less than 3 stars (${naive} vs par ${parOf(l)})`)
      continue
    }
    const smart = smartPar(l, parseCells(l), 1_500_000)
    assert.ok(smart, `${l.id}: no smart-move solution`)
    const end = play(l, parseCells(l), smart.actions.flat())
    assert.ok(end && isWon(l, end), `${l.id}: smart-move route does not win`)
    assert.ok(smart.par <= parOf(l), `${l.id}: smart-move optimum ${smart.par} above par ${parOf(l)}`)
  }
  for (const l of docks) assert.equal(parOf(l), l.opt, `${l.id}: in Docks every slide is a smart move, par is the optimum`)
})

test('Docks lanes read at a glance: straight runs from an exit in the rim, at most two turns, straight in the first three', () => {
  for (const l of docks) {
    const seen = new Set<number>()
    l.lanes!.forEach((lane, c) => {
      const side = exitSide(l, c)
      assert.equal(neighbour(l.w, l.h, lane[0], side), -1, `${l.id}: exit ${c} not on the rim side of slot 1`)
      for (let k = 1; k < lane.length; k++) {
        const step = Math.abs(lane[k] - lane[k - 1])
        assert.ok(step === l.w || (step === 1 && Math.floor(lane[k] / l.w) === Math.floor(lane[k - 1] / l.w)), `${l.id}: lane ${c} not a connected run`)
      }
      for (const slot of lane) {
        assert.ok(!seen.has(slot), `${l.id}: lanes overlap`)
        seen.add(slot)
      }
      assert.ok(laneBends(lane) <= 2, `${l.id}: lane ${c} turns too often`)
    })
    const exits = l.lanes!.map((lane, c) => `${lane[0]}:${exitSide(l, c)}`)
    assert.equal(new Set(exits).size, exits.length, `${l.id}: two exits share a rim edge`)
  }
  for (const l of docks.slice(0, 3)) for (const lane of l.lanes!) assert.equal(laneBends(lane), 0, `${l.id}: intro lane bends`)
})

test('the first levels teach in order: one tap, a short loop, then the first lock trap', () => {
  assert.equal(journey[0].opt, 1)
  assert.ok(journey[1].opt <= 10)
  assert.equal(journey[2].targets?.length, 2)
  // Level 3 has a wrong order: delivering the cargo whose pad closes the passage first makes it unwinnable.
  const a = analyse(journey[2], parseCells(journey[2]))!
  assert.ok(a.trapMoves >= 1 && a.deadShare > 0)
})

test('difficulty grows by decisions, not only by length: later chapters have more dead ends', () => {
  const dead = (list: Level[]) => list.reduce((n, l) => n + analyse(l, parseCells(l), 2_000_000)!.deadShare, 0) / list.length
  assert.ok(dead(journey.slice(0, 15)) < dead(journey.slice(135, 150)))
  const avg = (list: Level[]) => list.reduce((n, l) => n + l.opt, 0) / list.length
  assert.ok(avg(docks.slice(0, 15)) < avg(docks.slice(30, 45)))
})
