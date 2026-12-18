// Versioned save on top of a localStorage-shaped store. Private mode, quota and corrupt data never break the game.
import { FINISHES, THEMES, MAX_BANKED_HINTS, freshProgress, type FinishId, type Progress, type ThemeId } from '../logic/progress.ts'

export const SAVE_KEY = 'lockstone.save.v1'

export interface KeyValueStore {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

const finishIds = new Set<string>(FINISHES.map((f) => f.id))
const themeIds = new Set<string>(THEMES.map((f) => f.id))
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const count = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : fallback)

/** Journey levels in the old separate list (`j1`..`j150`). */
const OLD_JOURNEY = 150
/** Clearing this Journey level opened the old Docks list. */
const OLD_DOCKS_UNLOCK = 8
const OLD_DOCKS = 45

/**
 * What a version 1/2 save had open in the old separate lists, minus what is cleared (a cleared level always stays
 * open): the first level of each list, the level after each cleared one, and dock 1 once Journey level 8 was cleared.
 * Level ids did not change when Docks were woven into the Journey, so stars and bests carry over as they are.
 */
export function oldUnlocks(stars: Progress['stars']): string[] {
  const cleared = (id: string) => (stars[id] ?? 0) > 0
  const open: string[] = ['j1']
  for (let n = 1; n < OLD_JOURNEY; n++) if (cleared(`j${n}`)) open.push(`j${n + 1}`)
  if (cleared(`j${OLD_DOCKS_UNLOCK}`)) open.push('d1')
  for (let n = 1; n < OLD_DOCKS; n++) if (cleared(`d${n}`)) open.push(`d${n + 1}`)
  return open.filter((id) => !cleared(id))
}

/**
 * Accepts only well-formed fields from stored JSON; anything else falls back to a fresh value.
 * Version 1 (before the critic fixes) migrates: the new fields start empty and every earned star, coin and finish is
 * kept. `freeHints` was added to version 2 later; saves without it start with every free hint unused. `bankedHints`
 * was added to version 3 later; saves without it start with none.
 * Version 2 -> 3 (Docks woven into the Journey as one campaign): stars and bests stay (same ids), what was open stays
 * open (`opened`), and a used free hint of Journey chapter N is the used hint of campaign chapter N (the chapters
 * keep their Journey levels; a used Docks hint is dropped, so nobody loses a free hint).
 */
export function parseProgress(raw: string | null): Progress {
  const fresh = freshProgress()
  if (!raw) return fresh
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    return fresh
  }
  if (!isObject(data) || (data.version !== 1 && data.version !== 2 && data.version !== 3)) return fresh
  const stars: Progress['stars'] = {}
  if (isObject(data.stars)) for (const [id, s] of Object.entries(data.stars)) if (s === 1 || s === 2 || s === 3) stars[id] = s
  const best: Progress['best'] = {}
  if (isObject(data.best)) for (const [id, m] of Object.entries(data.best)) if (typeof m === 'number' && m > 0) best[id] = Math.floor(m)
  const owned = Array.isArray(data.owned) ? data.owned.filter((id): id is FinishId => typeof id === 'string' && finishIds.has(id)) : []
  if (!owned.includes('ivory')) owned.unshift('ivory')
  const finish = typeof data.finish === 'string' && owned.includes(data.finish as FinishId) ? (data.finish as FinishId) : 'ivory'
  const ownedSet = [...new Set(owned)]
  const prompted = Array.isArray(data.prompted) ? [...new Set(data.prompted.filter((id): id is FinishId => typeof id === 'string' && finishIds.has(id)))] : []
  const themes = Array.isArray(data.themes) ? data.themes.filter((id): id is ThemeId => typeof id === 'string' && themeIds.has(id)) : []
  if (!themes.includes('atelier')) themes.unshift('atelier')
  const theme = typeof data.theme === 'string' && themes.includes(data.theme as ThemeId) ? (data.theme as ThemeId) : 'atelier'
  const hintKeys = Array.isArray(data.freeHints) ? data.freeHints.filter((k): k is string => typeof k === 'string') : []
  const freeHints = [
    ...new Set(
      data.version === 3
        ? hintKeys.filter((k) => /^chapter-\d{1,2}$/.test(k))
        : hintKeys.filter((k) => /^journey-\d{1,2}$/.test(k)).map((k) => k.replace('journey-', 'chapter-')),
    ),
  ]
  const levelId = /^[jd]\d{1,3}$/
  const opened =
    data.version === 3
      ? Array.isArray(data.opened) ? [...new Set(data.opened.filter((id): id is string => typeof id === 'string' && levelId.test(id)))] : []
      : oldUnlocks(stars)
  const daily = isObject(data.daily) ? data.daily : {}
  const settings = isObject(data.settings) ? data.settings : {}
  return {
    version: 3,
    coins: count(data.coins, fresh.coins),
    stars,
    best,
    owned: ownedSet,
    finish,
    prompted: data.version === 1 ? ownedSet.filter((id) => id !== 'ivory') : prompted,
    themes: [...new Set(themes)],
    theme,
    freeHints,
    bankedHints: Math.min(MAX_BANKED_HINTS, count(data.bankedHints, 0)),
    opened,
    daily: {
      last: typeof daily.last === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(daily.last) ? daily.last : null,
      streak: count(daily.streak, 0),
      best: count(daily.best, 0),
    },
    settings: {
      sound: settings.sound !== false,
      vibration: settings.vibration !== false,
      lang: settings.lang === 'en' || settings.lang === 'cs' ? settings.lang : null,
    },
  }
}

export function loadProgress(store: KeyValueStore | null): Progress {
  if (!store) return freshProgress()
  try {
    return parseProgress(store.getItem(SAVE_KEY))
  } catch {
    return freshProgress()
  }
}

/** Returns false when the store refused the write (private mode, quota); the game keeps playing from memory. */
export function saveProgress(store: KeyValueStore | null, progress: Progress): boolean {
  if (!store) return false
  try {
    store.setItem(SAVE_KEY, JSON.stringify(progress))
    return true
  } catch {
    return false
  }
}

/**
 * localStorage whenever it can be read. Writing is not probed: a full quota (or a read-only store) must not hide the
 * progress that is already saved; a refused write shows up as `saveProgress` returning false.
 */
export function browserStore(open: () => KeyValueStore = () => window.localStorage): KeyValueStore | null {
  try {
    const store = open()
    store.getItem(SAVE_KEY)
    return store
  } catch {
    return null
  }
}
