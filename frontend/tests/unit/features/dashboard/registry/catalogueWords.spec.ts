import { describe, expect, it } from 'vitest'
import en from '@/i18n/locales/en.json'
import fa from '@/i18n/locales/fa.json'
import { allWidgets } from '@/features/dashboard/registry'

/*
  A widget's words are in the message files (docs/adr/ADR-033, Decision 12): its description by its type, every other
  phrase by an id the definition names. Each must be there in both languages - a Persian page would otherwise show the
  English - and the files hold no id that no definition names, so a phrase is never translated for nothing.
*/

type Messages = { [key: string]: string | Messages }
const at = (messages: unknown, path: string): unknown =>
  path.split('.').reduce<unknown>((node, key) => (node as Messages | undefined)?.[key], messages)

/** Every message a definition names, by its full path. */
function namedMessages(): string[] {
  const paths: string[] = []
  for (const d of allWidgets()) {
    paths.push(`dashboard.types.${d.type}.description`)
    for (const p of d.presets ?? []) paths.push(`dashboard.types.${d.type}.presets.${p.key}`)
    paths.push(`dashboard.widget.units.${d.unit}`, `dashboard.widget.timeScopes.${d.timeScope}`)
    for (const c of d.caveats) paths.push(`dashboard.widget.caveats.${c}`)
    for (const f of Object.values(d.fields)) {
      paths.push(`dashboard.widget.labels.${f!.label}`)
      if (f!.help) paths.push(`dashboard.widget.help.${f!.help}`)
      if (f!.options && typeof f!.options !== 'function') {
        for (const id of Object.values(f!.options)) paths.push(`dashboard.widget.options.${id}`)
      }
    }
  }
  return [...new Set(paths)]
}

describe("a widget's words", () => {
  it('are there in English and in Persian, every one a definition names', () => {
    const named = namedMessages()
    expect(named.filter((path) => typeof at(en, path) !== 'string')).toEqual([])
    expect(named.filter((path) => typeof at(fa, path) !== 'string')).toEqual([])
  })

  it('are all named by some definition', () => {
    const named = new Set(namedMessages())
    const held = Object.entries(en.dashboard.widget).flatMap(([group, words]) =>
      Object.keys(words).map((id) => `dashboard.widget.${group}.${id}`),
    )
    expect(held.filter((path) => !named.has(path))).toEqual([])
  })
})
