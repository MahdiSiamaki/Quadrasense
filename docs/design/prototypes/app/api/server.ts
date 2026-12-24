/*
  Stands in for the API: the pages are the product's own, and every answer they get is made up here.

  It takes the place of `fetch` for `/api/` before the app sends anything. An answer that a page can change - a note added,
  a file let in, an export asked for - is changed here too, and is gone when the page is loaded again.
*/
import type { DefectCase } from '@/api/quality'

export interface Asked {
  url: URL
  query: URLSearchParams
  /** What the pattern caught. */
  at: string[]
  body: any
  /** This item is shown with nothing to show. */
  empty: boolean
}
export class Refusal {
  status: number
  title: string
  constructor(status: number, title: string) { this.status = status; this.title = title }
}
export class FileAnswer {
  name: string
  text: string
  constructor(name: string, text: string) { this.name = name; this.text = text }
}

const routes: { method: string; pattern: RegExp; answer: (asked: Asked) => unknown }[] = []
/** `:name` in a path catches one part of it. */
export function on(line: string, answer: (asked: Asked) => unknown) {
  const [method, path] = line.split(' ') as [string, string]
  routes.push({ method, pattern: new RegExp(`^/api/v1${path.replace(/:\w+/g, '([^/]+)')}/?$`), answer })
}

/** The requests an item is about. The state chosen on the review page touches these and leaves the rest of the page ready. */
const ABOUT: Record<string, RegExp> = {
  'NF-02': /\/(cases|watches)/,
  'NF-03': /\/planning\/machine-sims/,
  'NF-04': /\/risk\/imei-classes/,
  'IM-18': /\/risk\/(runs|overview)/,
  'IM-09': /\/lookup\/list/,
  'IM-12': /\/lookup\/compare/,
  'NF-05': /\/relationships\/picture/,
  'IM-10': /\/explorer\/saved/,
  'IM-11': /\/explorer\/(query|plan)/,
  'NF-28': /\/extracts/,
  'NF-09': /\/catalogue\/tags/,
  'IM-04': /\/devices\/search/,
  'NF-10': /\/catalogue\/segments$/,
  compare: /\/catalogue\/segments\/compare/,
  'IM-06': /\/devices\/\d+\/moves/,
  'IM-07': /\/catalogue\/vendors/,
  'NF-11': /\/campaigns/,
  'IM-15': /\/planning\/(numbers|lifecycle|iot)/,
  'IM-14': /\/planning\/bands/,
  'NF-12': /\/planning\/esim/,
  'NF-16': /\/dashboard\/what-changed/,
  'NF-15': /\/reports/,
  'NF-14': /\/(alerts|dashboard\/kpi)/,
  'IM-02': /\/dashboard\/kpi/,
  'IM-03': /\/versions/,
  official: /\/dashboards$/,
  wall: /\/dashboards$/,
  'IM-20': /\/(quality\/|cases)/,
  'NF-22': /\/cases\/\d+/,
  'IM-21': /\/quality\/signals/,
  'IM-22': /\/tac-versions/,
  'NF-25': /\/audit\/reading/,
  'NF-26': /\/access-review/,
  'IM-23': /\/integration\/clients/,
  sets: /\/(roles|permissions)$/,
  'NF-19': /\/devices\/search/,
}

interface Chosen { language: 'en' | 'fa'; theme: 'light' | 'dark'; state: string; item: string; look: string; at: string; press: string; fill: string }
export const chosen = (window as unknown as { __prototype: Chosen }).__prototype

/** The people in it. None of them exists. */
export const fa = chosen.language === 'fa'
/** What people wrote themselves is in the language they write in. */
export const wrote = (en: string, persian: string) => (fa ? persian : en)
export const ME = wrote('Sara Karimi', 'سارا کریمی')
export const REZA = wrote('Reza Moradi', 'رضا مرادی')
export const NIMA = wrote('Nima Ahmadi', 'نیما احمدی')

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))
const problem = (status: number, title: string) =>
  new Response(JSON.stringify({ status, title }), { status, headers: { 'Content-Type': 'application/problem+json' } })

const real = window.fetch.bind(window)
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(input instanceof Request ? input.url : String(input), location.href)
  const start = url.pathname.indexOf('/api/v1/')
  if (start < 0) return real(input, init)
  const path = url.pathname.slice(start)
  const method = (init?.method ?? 'GET').toUpperCase()
  const about = ABOUT[chosen.item]?.test(path + url.search) ?? false

  if (about && chosen.state === 'loading') await new Promise(() => {})
  await wait(120 + Math.random() * 160)
  init?.signal?.throwIfAborted()
  if (about && chosen.state === 'error') return problem(500, 'An unexpected error occurred.')

  for (const route of routes) {
    const at = route.method === method ? route.pattern.exec(path) : null
    if (!at) continue
    const answer = route.answer({
      url, query: url.searchParams, at: at.slice(1).map(decodeURIComponent),
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : null, empty: about && chosen.state === 'empty',
    })
    if (answer instanceof Refusal) return problem(answer.status, answer.title)
    if (answer instanceof FileAnswer) {
      return new Response(answer.text, { headers: { 'Content-Type': 'text/csv', 'Content-Disposition': `attachment; filename="${answer.name}"` } })
    }
    // A copy, as over a wire: the page may keep what it got, and must not see it change under it.
    return answer === undefined ? new Response(null, { status: 204 }) : new Response(JSON.stringify(answer), { headers: { 'Content-Type': 'application/json' } })
  }
  return problem(404, chosen.language === 'fa' ? 'این بخش در نمونهٔ آزمایشی نیست.' : 'This part is not in the prototype.')
}

/** What one part of the stand-in knows and another asks for. The part that knows fills it in. */
export const hooks: {
  hasCase: (value: string) => boolean
  confirmed: (value: string) => boolean
  /** The newest open or confirmed case about it. */
  caseOf: (value: string) => number | null
  defectCase: (check: string, day: string) => DefectCase | null
  casesOf: (rule: string) => { opened: number; confirmed: number; dismissed: number }
  /** Our own tags (NF-09) and segments (NF-10): asked for once, as the parts load. */
  tagNames: () => string[]
  tagOf: (tac: string) => string | null
  segmentNames: () => string[]
} = { hasCase: () => false, confirmed: () => false, caseOf: () => null, defectCase: () => null, casesOf: () => ({ opened: 0, confirmed: 0, dismissed: 0 }), tagNames: () => [], tagOf: () => null, segmentNames: () => [] }

/** One page of a list. */
export function page<T>(rows: T[], asked: { page?: number | string | null; pageSize?: number | string | null }, size = 25) {
  const at = Number(asked.page ?? 1) || 1
  const pageSize = Number(asked.pageSize ?? size) || size
  return { rows: rows.slice((at - 1) * pageSize, at * pageSize), total: rows.length, page: at, pageSize }
}

/** What a file of identifiers would hold, for each place one can be asked for. The parts that know fill it in. */
export const rowsOf: Record<string, (request: any) => { rows: number; held?: boolean; subject: any; identifiers: ('msisdn' | 'imsi' | 'imei')[] }> = {}
