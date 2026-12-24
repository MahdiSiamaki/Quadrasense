import { ABILITIES, type Ability, type ModelFilter, type ModelTag, type Stated } from '@/api/catalogue'
import { i18n } from '@/i18n'
import { formatFull, formatGregorianYear, isolated } from '@/lib/format'

const t = (key: string, values: Record<string, unknown> = {}) => i18n.global.t(key, values)

export const ABILITY_NAME = { lte: () => t('dashboard.widget.options.lte'), fiveG: () => '5G', esim: () => t('dashboard.widget.options.esim'), satellite: () => t('screens.planning.satellite') }
export const statedText = (value: Stated) => t({ yes: 'screens.devices.yes', no: 'screens.devices.no', unknown: 'screens.devices.notStated' }[value])
export const slotsText = (value: string) => (value === 'more' ? t('modelFilter.slotsMore') : formatFull(Number(value)))

const abilityText = (key: Ability, says: Stated) => (says === 'yes' ? ABILITY_NAME[key]() : t(says === 'no' ? 'modelFilter.without' : 'modelFilter.silent', { name: ABILITY_NAME[key]() }))
const both = (name: string, value: string) => t('modelFilter.one', { name, value })

/** A filter's parts in words, each with the fields it stands for: the chips over the catalogue, and what a segment holds. */
export function filterParts(filter: ModelFilter, tags: ModelTag[] = []): { text: string; keys: (keyof ModelFilter)[] }[] {
  const { allocatedFrom: from, allocatedTo: to } = filter
  return [
    ...(['manufacturer', 'brand', 'deviceType', 'operatingSystem'] as const).filter((k) => filter[k]).map((k) => ({ text: filter[k]!, keys: [k] })),
    ...ABILITIES.filter((k) => filter[k]).map((k) => ({ text: abilityText(k, filter[k] as Stated), keys: [k] })),
    ...(filter.simSlots ? [{ text: both(t('screens.devices.simSlots'), slotsText(filter.simSlots)), keys: ['simSlots' as const] }] : []),
    ...(from || to ? [{ text: t(from && to ? 'modelFilter.allocatedBetween' : from ? 'modelFilter.allocatedSince' : 'modelFilter.allocatedUntil', { from: from && formatGregorianYear(from), to: to && formatGregorianYear(to) }), keys: ['allocatedFrom', 'allocatedTo'] as (keyof ModelFilter)[] }] : []),
    ...(filter.tag ? [{ text: both(t('modelFilter.tag'), tags.find((x) => String(x.id) === filter.tag)?.name ?? '…'), keys: ['tag' as const] }] : []),
  ]
}
export const filterText = (filter: ModelFilter, tags?: ModelTag[]) => filterParts(filter, tags).map((p) => isolated(p.text)).join(' · ')
