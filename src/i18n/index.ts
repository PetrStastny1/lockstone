import cs from './cs.json'
import en from './en.json'

export type Lang = 'en' | 'cs'
export type TextKey = keyof typeof en

const tables: Record<Lang, Record<string, string>> = { en, cs }
let current: Lang = 'en'

/** Portal or browser locale, unless the player picked a language. English otherwise. */
export function chooseLang(saved: Lang | null, portalLocale: string | null): Lang {
  if (saved) return saved
  const locale = (portalLocale ?? navigator.language ?? 'en').toLowerCase()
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
