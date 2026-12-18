import assert from 'node:assert/strict'
import { test } from 'node:test'
import { freshProgress } from '../logic/progress.ts'
import { SAVE_KEY, loadProgress, parseProgress, saveProgress, type KeyValueStore } from './save.ts'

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
  assert.equal(p.version, 2)
  assert.deepEqual([p.coins, p.stars, p.best, p.owned, p.finish], [415, { j1: 3, j2: 2 }, { j1: 1 }, ['ivory', 'slate'], 'slate'])
  assert.deepEqual(p.daily, { last: '2026-12-17', streak: 2, best: 4 })
  assert.deepEqual(p.settings, { sound: false, vibration: true, lang: 'cs' })
  assert.deepEqual([p.themes, p.theme], [['atelier'], 'atelier'])
  assert.deepEqual(p.prompted, ['slate'])
  const v2 = parseProgress(JSON.stringify({ ...p, themes: ['atelier', 'noir', 'neon'], theme: 'noir', prompted: ['walnut', 'nope'] }))
  assert.deepEqual([v2.themes, v2.theme, v2.prompted], [['atelier', 'noir'], 'noir', ['walnut']])
})

test('used free hints are kept; saves without the field or with junk start with every free hint unused', () => {
  const p = { ...freshProgress(), freeHints: ['journey-2', 'docks-1'] }
  assert.deepEqual(parseProgress(JSON.stringify(p)).freeHints, ['journey-2', 'docks-1'])
  const { freeHints: _drop, ...old } = p
  assert.deepEqual(parseProgress(JSON.stringify(old)).freeHints, [])
  assert.deepEqual(parseProgress(JSON.stringify({ ...p, freeHints: ['journey-2', 'x', 7, 'journey-2'] })).freeHints, ['journey-2'])
})
