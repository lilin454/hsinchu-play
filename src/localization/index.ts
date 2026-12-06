import { useStore } from '../stores/useStore'
import { UI } from './ui'

export type Lang = 'zh' | 'en' | 'ja'
export interface Tri {
  zh: string
  en: string
  ja: string
}

export const LANGS: { code: Lang; label: string; native: string; htmlLang: string }[] = [
  { code: 'zh', label: '繁體中文', native: '繁體中文', htmlLang: 'zh-Hant' },
  { code: 'en', label: 'English', native: 'English', htmlLang: 'en' },
  { code: 'ja', label: '日本語', native: '日本語', htmlLang: 'ja' },
]

export const T = (zh: string, en: string, ja: string): Tri => ({ zh, en, ja })

export function pick(tri: Tri | undefined, lang: Lang): string {
  if (!tri) return ''
  return tri[lang] || tri.zh || tri.en || ''
}

export function translate(key: string, lang: Lang, params?: Record<string, string | number>): string {
  const entry = UI[key]
  let s = entry ? pick(entry, lang) : key
  if (params) {
    for (const k of Object.keys(params)) s = s.split(`{${k}}`).join(String(params[k]))
  }
  return s
}

/** React hook: returns translators bound to the current language. */
export function useT() {
  const lang = useStore((s) => s.lang)
  const t = (key: string, params?: Record<string, string | number>) => translate(key, lang, params)
  const p = (tri: Tri | undefined) => pick(tri, lang)
  return { lang, t, p }
}
