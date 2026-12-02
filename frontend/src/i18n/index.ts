import { createI18n } from 'vue-i18n'
import en from './locales/en.json'
import fa from './locales/fa.json'

/**
 * The application's words, in English and Persian (docs/architecture/22-internationalization.md).
 *
 * English is the source and the fallback: a key Persian does not have yet shows its English, never its
 * name, which is what a page still being translated looks like. The language itself is an appearance
 * setting (`language` in lib/appearance-contract.json), so it follows the person's account like their
 * theme does; lib/appearance.ts sets it here and on `<html>`, and public/theme-init.js on `<html>` before
 * the first paint.
 *
 * Messages are compiled when first used by vue-i18n's own interpreter, which needs no `eval`: the
 * security model allows none (docs/architecture/04-security-model.md, ADR-033).
 */
export type Language = 'en' | 'fa'

export const i18n = createI18n({
  legacy: false,
  locale: 'en',
  fallbackLocale: 'en',
  messages: { en, fa },
  // A key missing in Persian is expected while translation is under way: the English shows, quietly.
  missingWarn: false,
  fallbackWarn: false,
})

/** Which way a language reads. */
export function directionOf(language: string): 'ltr' | 'rtl' {
  return language === 'fa' ? 'rtl' : 'ltr'
}

/** The words follow this language from now on. */
export function setLanguage(language: Language) {
  i18n.global.locale.value = language
}
