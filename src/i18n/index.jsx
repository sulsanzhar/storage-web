import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { DICT, PHRASE_MAP } from './translations'

const LANG_KEY = 'storage-spaces-lang'
const VALID_LANGS = ['RU', 'KZ', 'EN']
const HTML_LANG = { RU: 'ru', KZ: 'kk', EN: 'en' }

function loadLang() {
  try {
    const saved = localStorage.getItem(LANG_KEY)
    return VALID_LANGS.includes(saved) ? saved : 'RU'
  } catch {
    return 'RU'
  }
}

const I18nContext = createContext({
  lang: 'RU',
  setLang: () => {},
  t: (k) => k,
  tr: (s) => s,
})

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(loadLang)

  const setLang = useCallback((next) => {
    const valid = VALID_LANGS.includes(next) ? next : 'RU'
    setLangState(valid)
    try {
      localStorage.setItem(LANG_KEY, valid)
    } catch {
    }
  }, [])

  useEffect(() => {
    document.documentElement.lang = HTML_LANG[lang] || 'ru'
  }, [lang])

  const t = useCallback(
    (key, vars) => {
      const table = DICT[lang] || DICT.RU
      let text = table[key] ?? DICT.RU[key] ?? key
      if (vars) {
        for (const [k, v] of Object.entries(vars)) {
          text = text.replaceAll(`{${k}}`, String(v))
        }
      }
      return text
    },
    [lang],
  )

  const tr = useCallback(
    (ruText) => {
      if (!ruText || lang === 'RU') return ruText
      return PHRASE_MAP[lang]?.[ruText] ?? ruText
    },
    [lang],
  )

  const value = useMemo(() => ({ lang, setLang, t, tr }), [lang, setLang, t, tr])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n() {
  return useContext(I18nContext)
}
