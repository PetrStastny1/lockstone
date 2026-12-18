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
