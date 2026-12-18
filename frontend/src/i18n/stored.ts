import { i18n } from '@/i18n'
import en from './locales/en.json'
import { formatDecimal, formatFull } from '@/lib/format'

// Only messages written by a known producer are eligible. Never apply these patterns to a file
// preview, a name, an audit payload or a note entered by the person reviewing an image.
export type Source = keyof typeof en.stored
type Part = { name: string; kind: 'time' | 'day' | 'number' | 'id' | 'text'; value: string }
type Pattern = { key: string; fields: string[]; match: RegExp }

function capture(name: string) {
  if (name === 'status') return '([A-Z_]+)'
  if (name === 'time') return String.raw`(\d{4}-\d\d-\d\d \d\d:\d\d)`
  if (name === 'day') return String.raw`(\d{4}-\d\d-\d\d)`
  if (/^n[A-Z]/.test(name)) return String.raw`(\d[\d,]*(?:\.\d+)?)`
  return '(.+?)'
}

function compile([key, pattern]: [string, string]): Pattern {
  const fields: string[] = []
  const parts = pattern.split(/\{(\w+)\}/).map((part, index) => {
    if (index % 2 === 0) return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    fields.push(part)
    return capture(part)
  })
  return { key, fields, match: new RegExp('^' + parts.join('') + '$', 's') }
}

function part(name: string, value: string): Part {
  if (name === 'time') return { name, kind: 'time', value: value.replace(' ', 'T') + ':00Z' }
  if (name === 'day') return { name, kind: 'day', value }
  if (name === 'status') {
    const status = Object.keys(en.imports.status).find(s => s.toUpperCase() === value.replaceAll('_', ''))
    if (status) return { name, kind: 'text', value: i18n.global.t('imports.status.' + status) }
  }
  if (/^n[A-Z]/.test(name)) {
    const n = Number(value.replaceAll(',', ''))
    const decimals = value.split('.')[1]?.length ?? 0
    if (Number.isFinite(n) && Math.abs(n) <= Number.MAX_SAFE_INTEGER && decimals <= 6)
      return { name, kind: 'number', value: decimals ? formatDecimal(n, decimals) : formatFull(n) }
  }
  return { name, kind: /^id[A-Z]/.test(name) ? 'id' : 'text', value }
}

const cache = new Map<Source, Pattern[]>()

export function storedSentence(source: Source, text: string) {
  const patterns = cache.get(source) ?? Object.entries(en.stored[source]).map(compile)
  cache.set(source, patterns)
  for (const { key, fields, match } of patterns) {
    const values = match.exec(text)
    if (values) return { key: 'stored.' + source + '.' + key, parts: fields.map((name, i) => part(name, values[i + 1]!)) }
  }
  return null
}
