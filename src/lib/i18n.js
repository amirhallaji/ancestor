import { createContext, useContext, useEffect, useState } from 'react'
import { en } from './en.js'
import { fa } from './fa.js'
import { DEFAULT_LANG, LANGS, isPersian } from './format.js'

export const dictionaries = { en, fa }
const STORAGE_KEY = 'kinship-language'

export const LanguageContext = createContext({
  lang: DEFAULT_LANG,
  t: isPersian(DEFAULT_LANG) ? fa : en,
  setLang: () => {},
  isFa: isPersian(DEFAULT_LANG),
})

export function storedLanguage() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (LANGS.includes(saved)) return saved
  } catch {
    /* storage unavailable */
  }
  return DEFAULT_LANG
}

export function useLanguage() {
  const [lang, setLangState] = useState(storedLanguage)
  
  const setLang = (next) => {
    if (!LANGS.includes(next)) return
    setLangState(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      /* storage unavailable */
    }
  }
  const isFa = isPersian(lang)
  useEffect(() => {
    const root = document.documentElement
    root.lang = isFa ? 'fa' : 'en'
    root.dir = isFa ? 'rtl' : 'ltr'
    root.dataset.lang = lang
  }, [lang, isFa])
  return { lang, isFa, t: isFa ? fa : en, setLang }
}

export function useDictionary() {
  return useContext(LanguageContext)
}

export function translate(t, key, vars = {}) {
  const value = key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), t)
  if (typeof value !== 'string') return key
  return value.replace(/\{(\w+)\}/g, (_, name) => (vars[name] ?? `{${name}}`))
}
