import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './locales/en.json'
import zh from './locales/zh-CN.json'

function preferredLanguage() {
  try {
    const saved = localStorage.getItem('godocs.language')
    if (saved === 'en' || saved === 'zh-CN') return saved
  } catch { /* use browser language */ }
  return navigator.language.toLowerCase().startsWith('zh') ? 'zh-CN' : 'en'
}

i18n.on('languageChanged', (language) => {
  document.documentElement.lang = language
  try { localStorage.setItem('godocs.language', language) } catch { /* storage is optional */ }
})

export const i18nReady = i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, 'zh-CN': { translation: zh } },
  lng: preferredLanguage(), fallbackLng: 'en', supportedLngs: ['en', 'zh-CN'],
  interpolation: { escapeValue: false },
})
export default i18n
