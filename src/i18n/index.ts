import cs from './cs.json'
import en from './en.json'

export type Lang = 'en' | 'cs'
export type TextKey = keyof typeof en

const tables: Record<Lang, Record<string, string>> = { en, cs }
let current: Lang = 'en'

/**
 * The player's pick first. On a portal only the portal's locale counts (CrazyGames: SDK locale, else English);
 * the plain web build falls back to the browser language.
 */
export function chooseLang(saved: Lang | null, portalLocale: string | null, onPortal: boolean): Lang {
  if (saved) return saved
  const locale = (portalLocale ?? (onPortal ? 'en' : navigator.language) ?? 'en').toLowerCase()
  return locale.startsWith('cs') || locale.startsWith('sk') ? 'cs' : 'en'
}

export function setLang(lang: Lang): void {
  current = lang
  document.documentElement.lang = lang
}

export const lang = (): Lang => current

export function t(key: TextKey | `finish.${string}` | `chapter.${string}`, vars: Record<string, string | number> = {}): string {
  const text = tables[current][key] ?? en[key as TextKey] ?? key
  return text.replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? ''))
}
