/**
 * The dashboard's own words, in the reader's language (docs/adr/ADR-033, Decision 10).
 *
 * A dashboard is stored once and opened by people who read different languages. What the product named itself is
 * therefore stored under one name - a type's code, a standard title in English, the reason something is wrong - and put
 * into words where it is read. What a person typed is shown as they typed it.
 */
import type en from '@/i18n/locales/en.json'
import { i18n } from '@/i18n'
import { formatFull, isolated } from '@/lib/format'
import type { DraftChange } from '../composables/useDashboardDraft'
import type { WidgetInstance } from '../types/definition'
import type { CaveatId, HelpId, LabelId, OptionId, TimeScopeId, UnitId } from '../types/widget'
import { typeSpec, type WidgetGroupId } from './contract'

type Words = (typeof en)['dashboard']

/** The titles the product gives a card, in a template or a preset, by the English a dashboard stores. */
const STANDARD_TITLES: Record<string, keyof Words['titles']> = {
  '2G/3G sunset': 'sunset',
  'Active bindings': 'activeBindings',
  'Blocked days': 'blockedDays',
  'Brand retention': 'brandRetention',
  'Daily network activity': 'dailyChange',
  'Daily change': 'dailyChange',
  'Data freshness': 'dataFreshness',
  'Data-quality signals': 'dataQualitySignals',
  'Device class mix': 'deviceClassMix',
  'Device types': 'deviceTypes',
  'Enriched from GSMA': 'enrichedFromGsma',
  'Enrichment breakdown': 'enrichmentBreakdown',
  'eSIM readiness': 'esimReadiness',
  'Evidence quality': 'evidenceQuality',
  'Failed imports': 'failedImports',
  'Feed quality': 'feedQuality',
  'Flagged and missing days': 'flaggedAndMissingDays',
  'GSMA version': 'gsmaVersion',
  'Handset changes': 'handsetChanges',
  Handsets: 'handsets',
  'Handsets per SIM: device types': 'handsetsPerSim',
  'Import queue': 'importQueue',
  'IoT fleet': 'iotFleet',
  'Key figures': 'keyFigures',
  'Look up a number': 'lookUpNumber',
  'Look up a SIM': 'lookUpSim',
  'Malformed IMEI': 'malformedImei',
  'Network & SIM capability': 'networkAndSimCapability',
  'New models': 'newModels',
  'Open a device model': 'openDeviceModel',
  'Operating systems': 'operatingSystems',
  'Overview per rule': 'overviewPerRule',
  'Physical phones': 'physicalPhones',
  Population: 'population',
  'Recent imports': 'recentImports',
  'Repeated SIM changes': 'repeatedSimChanges',
  'Repeated SIM changes, 7 days': 'repeatedSimChanges7',
  'Risk signals: readiness': 'riskReadiness',
  'Second SIM': 'secondSim',
  'Shared IMEIs': 'sharedImeis',
  'SIM and handset changes': 'simAndHandsetChanges',
  'SIM cards': 'simCards',
  'SIM-change evidence': 'simChangeEvidence',
  'SIMs in many handsets, 30 days': 'simsInManyHandsets',
  'SIMs on many IMEIs': 'simsOnManyImeis',
  'SIMs per handset: distribution': 'simsPerHandset',
  Subscribers: 'subscribers',
  'TAC coverage': 'tacCoverage',
  'Top models': 'topModels',
  'Top TACs': 'topTacs',
  'Top vendors': 'topVendors',
  'Unknown device': 'unknownDevice',
  'Unregistered TAC': 'unregisteredTac',
  'Vendor movement': 'vendorMovement',
  'What changed': 'whatChanged',
  'Workers and rebuilds': 'workersAndRebuilds',
}

/** What a widget type is called; its code, for a type this build does not know. */
export function typeName(type: string): string {
  return typeSpec(type) ? i18n.global.t(`dashboard.types.${type}.name`) : type
}

export function groupName(group: WidgetGroupId): string {
  return i18n.global.t(`dashboard.groups.${group}`)
}

/** What a widget type shows, for the catalogue; nothing for a type this build does not know. */
export function typeDescription(type: string): string {
  return typeSpec(type) ? i18n.global.t(`dashboard.types.${type}.description`) : ''
}

/** What one of a type's presets shows. */
export function presetDescription(type: string, preset: string): string {
  return i18n.global.t(`dashboard.types.${type}.presets.${preset}`)
}

/** A message, or the id itself where the messages have none. */
function wordOf(group: string, id: string): string {
  const key = `dashboard.widget.${group}.${id}`
  return i18n.global.te(key, 'en') ? i18n.global.t(key) : id
}

/** The words of a definition, each by its id (`types/widget.ts`). */
export const widgetWords = {
  unit: (id: UnitId) => wordOf('units', id),
  timeScope: (id: TimeScopeId) => wordOf('timeScopes', id),
  caveat: (id: CaveatId) => wordOf('caveats', id),
  label: (id: LabelId) => wordOf('labels', id),
  help: (id: HelpId) => wordOf('help', id),
  option: (id: OptionId) => wordOf('options', id),
}

/** The message a standard title is read from; nothing for one a person typed. */
function titleMessage(title: string): string | undefined {
  return Object.hasOwn(STANDARD_TITLES, title) ? `dashboard.titles.${STANDARD_TITLES[title]}` : undefined
}

/** A stored title as it is read: a standard one in words, any other as it was typed. */
export function standardTitle(title: string): string {
  const message = titleMessage(title)
  return message ? i18n.global.t(message) : title
}

/** A title as it is stored: a standard one, written in the reader's language, under its one name. */
export function storedTitle(shown: string): string {
  const typed = shown.trim()
  return Object.keys(STANDARD_TITLES).find((title) => standardTitle(title) === typed) ?? typed
}

/** What a card is called: its own title, or its type's name. */
export function cardTitle(widget: Pick<WidgetInstance, 'type' | 'title'>): string {
  return widget.title ? standardTitle(widget.title) : typeName(widget.type)
}

/** A word or sentence of the messages in every language, for a search that takes any. */
export function inEveryLanguage(key: string): string {
  return i18n.global.availableLocales.map((locale) => i18n.global.t(key, {}, { locale })).join(' ')
}

/** A stored title as it is read in every language. */
export function titleInEveryLanguage(title: string): string {
  const message = titleMessage(title)
  return message ? inEveryLanguage(message) : title
}

/** Why something is wrong, not yet in words: the sentence is written where it is read. */
export interface Problem {
  reason: keyof Words['problems']
  /** The figures and names its sentence carries. */
  values?: Record<string, number | string>
}

export function problemWords({ reason, values = {} }: Problem): string {
  const shown = Object.fromEntries(
    Object.entries(values).map(([name, value]) => [name, typeof value === 'number' ? formatFull(value) : value]),
  )
  return i18n.global.t(`dashboard.problems.${reason}`, shown)
}

/** What a change of the draft did, for Undo and Redo to name. */
export function changeWords(change: DraftChange): string {
  return change.kind === 'add'
    ? i18n.global.t('dashboard.changes.add', { widget: isolated(cardTitle(change)) })
    : i18n.global.t(`dashboard.changes.${change.kind}`)
}

/** Names or codes one after the other, each in its own order. */
export function listed(names: readonly string[]): string {
  return names.map((name) => isolated(name)).join(i18n.global.t('lists.separator'))
}
