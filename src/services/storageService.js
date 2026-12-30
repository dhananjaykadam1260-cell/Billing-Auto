/**
 * LocalStorage adapter for UI preferences only (language).
 * Business data is fetched from and persisted to the backend API via apiClient.js.
 */
export const STORAGE_KEYS = {
  LANGUAGE: 'billing_auto_language',
}

export function loadLanguage() {
  try {
    const lang = localStorage.getItem(STORAGE_KEYS.LANGUAGE)
    return lang === 'mr' ? 'mr' : 'en'
  } catch {
    return 'en'
  }
}

export function saveLanguage(lang) {
  try {
    localStorage.setItem(STORAGE_KEYS.LANGUAGE, lang === 'mr' ? 'mr' : 'en')
  } catch {
    // ignore storage quota errors
  }
}
