import { computed, reactive } from 'vue'
import { setLanguage, type Language } from '@/i18n'
// The product's charts load this, and it sets the saved language and theme as it loads. Here it does so before the address is read.
import '@/lib/appearance'

/** What the review page asks this stage to show, read from the address after `#`: `view=dates&v=a&lang=fa`. */
export interface Stage {
  view: string
  /** `today`, or the letter of a proposed version. */
  v: string
  lang: Language
  theme: 'light' | 'dark'
  state: 'ready' | 'loading' | 'empty' | 'error'
  page: string
  motion: 'full' | 'reduced'
}

const DEFAULTS: Stage = { view: 'header', v: 'a', lang: 'en', theme: 'light', state: 'ready', page: '', motion: 'full' }

export const stage = reactive<Stage>({ ...DEFAULTS })

export function readAddress() {
  Object.assign(stage, DEFAULTS, Object.fromEntries(new URLSearchParams(location.hash.slice(1))))
  const root = document.documentElement
  root.dataset['themeSwitching'] = ''
  root.lang = stage.lang
  root.dir = stage.lang === 'fa' ? 'rtl' : 'ltr'
  root.dataset['theme'] = stage.theme
  root.dataset['motion'] = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'reduced' : stage.motion
  setLanguage(stage.lang)
  void root.offsetWidth
  delete root.dataset['themeSwitching']
}

/** New words of a proposal, in both languages, beside where they are used. Words the product has come from `t()`. */
export function l(en: string, fa: string): string {
  return stage.lang === 'fa' ? fa : en
}

export const persian = computed(() => stage.lang === 'fa')
/** The two things a page must be able to say beside its name: a file is uploading, and days of the data are missing. */
export const busy = computed(() => stage.view === 'header' && stage.page === 'status')
export const late = computed(() => stage.view === 'header' && stage.page === 'device')

/**
 * A Persian text that begins with a Latin word is taken for a Latin one where its direction is worked out from the text
 * (`<bdi>`), and a number after "IMEI،" goes to the wrong side of it. A mark nobody sees keeps both in order.
 */
export const ordered = (text: string): string =>
  persian.value && stage.v !== 'today' ? text.replace(/^(?=[A-Za-z])/, '\u200F').replace(/([A-Za-z])(?=[،؛:]\s*[۰-۹])/g, '$1\u200F') : text

const figures = { en: new Intl.NumberFormat('en-US'), fa: new Intl.NumberFormat('fa-IR') }
export const n = (value: number): string => figures[stage.lang].format(value)
