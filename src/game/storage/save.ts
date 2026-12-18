// Versioned save on top of a localStorage-shaped store. Private mode, quota and corrupt data never break the game.
import { FINISHES, THEMES, freshProgress, type FinishId, type Progress, type ThemeId } from '../logic/progress.ts'

export const SAVE_KEY = 'lockstone.save.v1'

export interface KeyValueStore {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

const finishIds = new Set<string>(FINISHES.map((f) => f.id))
const themeIds = new Set<string>(THEMES.map((f) => f.id))
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const count = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : fallback)

/**
 * Accepts only well-formed fields from stored JSON; anything else falls back to a fresh value.
 * Version 1 (before the critic fixes) migrates to 2: the new fields start empty and every earned star, coin and
 * finish is kept. `freeHints` was added to version 2 later; saves without it start with every free hint unused.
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
  if (!isObject(data) || (data.version !== 1 && data.version !== 2)) return fresh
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
  const freeHints = Array.isArray(data.freeHints) ? [...new Set(data.freeHints.filter((k): k is string => typeof k === 'string' && /^(journey|docks)-\d{1,2}$/.test(k)))] : []
  const daily = isObject(data.daily) ? data.daily : {}
  const settings = isObject(data.settings) ? data.settings : {}
  return {
    version: 2,
    coins: count(data.coins, fresh.coins),
    stars,
    best,
    owned: ownedSet,
    finish,
    prompted: data.version === 1 ? ownedSet.filter((id) => id !== 'ivory') : prompted,
    themes: [...new Set(themes)],
    theme,
    freeHints,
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

/** localStorage when the browser allows it at all. */
export function browserStore(): KeyValueStore | null {
  try {
    const probe = '__lockstone_probe__'
    window.localStorage.setItem(probe, '1')
    window.localStorage.removeItem(probe)
    return window.localStorage
  } catch {
    return null
  }
}
