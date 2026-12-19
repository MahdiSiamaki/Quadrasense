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

type Messages = { [name: string]: string | Messages }

/** The first strong character sets a bdi's direction. Keep Latin names in a Persian list
 * on their own side of the separator, including in each alternative of a plural.
 * An isolated leading value can also be Latin, as in the browser name on Profile. A colon inside a
 * key such as OperatorBands:Nr belongs to the name and gets no mark: one there splits the key. */
function persianDisplay(messages: Messages): Messages {
  return Object.fromEntries(Object.entries(messages).map(([key, value]) => [
    key,
    typeof value === 'string'
      ? value.replace(/(^|\|)(\s*)(?=[A-Za-z]|\u2068\{\w+\}\u2069\s+[ؠ-يپ-ی])/g, '$1$2\u200f')
        .replace(/([A-Za-z][A-Za-z0-9]*[)\]]?)(?=[،؛]|:(?![A-Za-z0-9]))/g, '$1\u200f')
      : persianDisplay(value),
  ]))
}

/** Right-to-left marks belong only to the displayed messages. */
export function withoutDisplayMarks(text: string): string {
  return text.replaceAll('\u200f', '')
}

export const i18n = createI18n({
  legacy: false,
  locale: 'en',
  fallbackLocale: 'en',
  messages: { en, fa: persianDisplay(fa) },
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
