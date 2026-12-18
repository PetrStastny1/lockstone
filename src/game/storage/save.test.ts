import assert from 'node:assert/strict'
import { test } from 'node:test'
import { continueIndex, freshProgress, isUnlocked } from '../logic/progress.ts'
import type { Level } from '../logic/rules.ts'
import levels from '../../content/levels.json' with { type: 'json' }

const LEVELS = levels as Level[]
import { SAVE_KEY, browserStore, loadProgress, oldUnlocks, parseProgress, saveProgress, type KeyValueStore } from './save.ts'

const memory = (): KeyValueStore & { data: Map<string, string> } => {
  const data = new Map<string, string>()
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) }
}

test('progress survives a save and load', () => {
  const store = memory()
  const p = { ...freshProgress(), coins: 77, stars: { j1: 3 as const }, owned: ['ivory' as const, 'jade' as const], finish: 'jade' as const }
  assert.ok(saveProgress(store, p))
  assert.deepEqual(loadProgress(store), p)
})

test('corrupt or foreign data falls back to a fresh profile', () => {
  assert.deepEqual(parseProgress('{not json'), freshProgress())
  assert.deepEqual(parseProgress(JSON.stringify({ version: 9 })), freshProgress())
  const dirty = parseProgress(JSON.stringify({ version: 1, coins: -5, stars: { j1: 7, j2: 2 }, owned: ['hack', 'slate'], finish: 'marble', daily: { last: 'x' } }))
  assert.equal(dirty.coins, freshProgress().coins)
  assert.deepEqual(dirty.stars, { j2: 2 })
  assert.deepEqual(dirty.owned, ['ivory', 'slate'])
  assert.equal(dirty.finish, 'ivory')
  assert.equal(dirty.daily.last, null)
})

test('a store that throws (private mode, quota) never breaks the game', () => {
  const broken: KeyValueStore = {
    getItem: () => {
      throw new Error('SecurityError')
    },
    setItem: () => {
      throw new Error('QuotaExceededError')
    },
  }
  assert.deepEqual(loadProgress(broken), freshProgress())
  assert.equal(saveProgress(broken, freshProgress()), false)
  assert.deepEqual(loadProgress(null), freshProgress())
  assert.equal(typeof SAVE_KEY, 'string')
})

test('a version 1 save migrates to version 2 and keeps stars, coins and finishes', () => {
  const v1 = { version: 1, coins: 415, stars: { j1: 3, j2: 2 }, best: { j1: 1 }, owned: ['ivory', 'slate'], finish: 'slate', daily: { last: '2026-12-17', streak: 2, best: 4 }, settings: { sound: false, vibration: true, lang: 'cs' } }
  const p = parseProgress(JSON.stringify(v1))
  assert.equal(p.version, 3)
  assert.deepEqual([p.coins, p.stars, p.best, p.owned, p.finish], [415, { j1: 3, j2: 2 }, { j1: 1 }, ['ivory', 'slate'], 'slate'])
  assert.deepEqual(p.daily, { last: '2026-12-17', streak: 2, best: 4 })
  assert.deepEqual(p.settings, { sound: false, vibration: true, lang: 'cs' })
  assert.deepEqual([p.themes, p.theme], [['atelier'], 'atelier'])
  assert.deepEqual(p.prompted, ['slate'])
  const v2 = parseProgress(JSON.stringify({ ...p, themes: ['atelier', 'noir', 'neon'], theme: 'noir', prompted: ['walnut', 'nope'] }))
  assert.deepEqual([v2.themes, v2.theme, v2.prompted], [['atelier', 'noir'], 'noir', ['walnut']])
})

test('used free hints are kept; saves without the field or with junk start with every free hint unused', () => {
  const p = { ...freshProgress(), freeHints: ['chapter-2', 'chapter-5'] }
  assert.deepEqual(parseProgress(JSON.stringify(p)).freeHints, ['chapter-2', 'chapter-5'])
  const { freeHints: _drop, ...old } = p
  assert.deepEqual(parseProgress(JSON.stringify(old)).freeHints, [])
  assert.deepEqual(parseProgress(JSON.stringify({ ...p, freeHints: ['chapter-2', 'x', 7, 'chapter-2', 'journey-3'] })).freeHints, ['chapter-2'])
})

test('banked video hints are kept; saves without the field or with junk start with none', () => {
  const p = { ...freshProgress(), bankedHints: 2 }
  assert.equal(parseProgress(JSON.stringify(p)).bankedHints, 2)
  const { bankedHints: _drop, ...old } = p
  assert.equal(parseProgress(JSON.stringify(old)).bankedHints, 0)
  assert.equal(parseProgress(JSON.stringify({ ...p, bankedHints: -1 })).bankedHints, 0)
  assert.equal(parseProgress(JSON.stringify({ ...p, bankedHints: 'many' })).bankedHints, 0)
  assert.equal(parseProgress(JSON.stringify({ ...p, bankedHints: 1e9 })).bankedHints, 99)
})

const ids = (prefix: string, from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => `${prefix}${from + i}`)
const v2 = (stars: Record<string, number>, extra: Record<string, unknown> = {}) =>
  JSON.stringify({ version: 2, coins: 300, stars, best: { j3: 7, d2: 9 }, owned: ['ivory'], finish: 'ivory', prompted: [], themes: ['atelier'], theme: 'atelier', freeHints: [], daily: { last: null, streak: 0, best: 0 }, settings: { sound: true, vibration: true, lang: null }, ...extra })
/** What the old separate lists had open: Journey and Docks each in order, Docks after Journey level 8. */
const oldOpen = (stars: Record<string, number>) => {
  const open = new Set<string>()
  for (let n = 1; n <= 150; n++) if (n === 1 || stars[`j${n - 1}`]) open.add(`j${n}`)
  for (let n = 1; n <= 45; n++) if ((n === 1 && stars.j8) || stars[`d${n - 1}`]) open.add(`d${n}`)
  return open
}

test('version 2 -> 3: stars, bests and coins stay; nothing that was open in Journey or Docks gets locked', () => {
  const cases: Record<string, number>[] = [
    {},
    Object.fromEntries(ids('j', 1, 40).map((id) => [id, 3])),
    Object.fromEntries([...ids('j', 1, 12), ...ids('d', 1, 30)].map((id, i) => [id, (i % 3) + 1])),
    Object.fromEntries([...ids('j', 1, 150), ...ids('d', 1, 45)].map((id) => [id, 2])),
    Object.fromEntries([...ids('j', 1, 8), 'd1', 'd2'].map((id) => [id, 1])),
  ]
  for (const stars of cases) {
    const p = parseProgress(v2(stars))
    assert.equal(p.version, 3)
    assert.deepEqual(p.stars, stars)
    assert.deepEqual([p.coins, p.best], [300, { j3: 7, d2: 9 }])
    for (const id of oldOpen(stars)) {
      const index = LEVELS.findIndex((l) => l.id === id)
      assert.ok(isUnlocked(p, LEVELS, index), `${id} was open before and is locked now`)
    }
    // Saved and loaded again, the migrated profile is stable.
    assert.deepEqual(parseProgress(JSON.stringify(p)), p)
  }
})

test('version 2 -> 3: Continue goes on after the furthest cleared level; used Journey free hints keep their chapter', () => {
  const journeyOnly = parseProgress(v2(Object.fromEntries(ids('j', 1, 40).map((id) => [id, 3]))))
  const next = LEVELS[continueIndex(journeyOnly, LEVELS)]
  assert.ok(LEVELS.indexOf(next) > LEVELS.findIndex((l) => l.id === 'j40'), `continues at ${next.id}`)
  assert.deepEqual(oldUnlocks({ j1: 3, j2: 3, j8: 1 }), ['j3', 'd1', 'j9'].sort((a, b) => (a < b ? -1 : 1)).filter(Boolean).length ? ['j3', 'j9', 'd1'] : [])
  const hints = parseProgress(v2({}, { freeHints: ['journey-2', 'docks-1', 'journey-7'] }))
  assert.deepEqual(hints.freeHints, ['chapter-2', 'chapter-7'])
})

test('a version 3 save keeps only well-formed opened level ids', () => {
  const p = parseProgress(JSON.stringify({ ...freshProgress(), opened: ['j41', 'd11', 'j41', 'x', 3, 'chapter-1'] }))
  assert.deepEqual(p.opened, ['j41', 'd11'])
})

test('a store that refuses writes (full quota) still loads the saved progress; the failed save is reported', () => {
  const saved = { ...freshProgress(), coins: 340, stars: { j1: 3 as const, j2: 2 as const } }
  const full = {
    getItem: (k: string) => (k === SAVE_KEY ? JSON.stringify(saved) : null),
    setItem: () => {
      throw new DOMException('quota', 'QuotaExceededError')
    },
  }
  const store = browserStore(() => full)
  assert.ok(store)
  assert.deepEqual(loadProgress(store), saved)
  assert.equal(saveProgress(store, { ...saved, coins: 400 }), false)
})

test('a store that cannot even be read (blocked storage) gives no store', () => {
  assert.equal(
    browserStore(() => {
      throw new DOMException('denied', 'SecurityError')
    }),
    null,
  )
})
