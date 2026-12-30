import { createContext, useContext, useState, useCallback, useMemo } from 'react'
import { translations } from '../i18n/translations'
import { loadLanguage, saveLanguage } from '../services/storageService'

const LanguageContext = createContext(null)

function getByPath(obj, path) {
  return path.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj)
}

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(() => loadLanguage())

  const setLanguage = useCallback((lang) => {
    const next = lang === 'mr' ? 'mr' : 'en'
    setLanguageState(next)
    saveLanguage(next)
  }, [])

  const toggleLanguage = useCallback(() => {
    setLanguageState((prev) => {
      const next = prev === 'en' ? 'mr' : 'en'
      saveLanguage(next)
      return next
    })
  }, [])

  const t = useCallback(
    (key, fallback) => {
      const value = getByPath(translations[language], key)
      if (value !== undefined) return value
      const enFallback = getByPath(translations.en, key)
      if (enFallback !== undefined) return enFallback
      return fallback !== undefined ? fallback : key
    },
    [language]
  )

  const value = useMemo(
    () => ({ language, setLanguage, toggleLanguage, t }),
    [language, setLanguage, toggleLanguage, t]
  )

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export function useLanguage() {
  const ctx = useContext(LanguageContext)
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider')
  return ctx
}
