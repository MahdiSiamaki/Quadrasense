import type { ExplorerFilter, ExplorerQueryRequest } from '@/api/explorer'
import type { ExportSubject, IdentifierKind } from '@/api/identifierExports'
import { checkLabel } from '@/api/quality'
import { RULE_TITLES } from '@/api/risk'
import { i18n } from '@/i18n'
import { serviceText } from '@/i18n/service'
import { formatConjunction, formatFull, formatGregorianYear, formatMonth, isolated } from '@/lib/format'

const t = (key: string, values: Record<string, unknown> = {}, n?: number) => (n === undefined ? i18n.global.t(key, values) : i18n.global.t(key, values, n))

/** A campaign list keeps the codes of its class and reason: each is shown in the words Planning gives it. */
const CODE_WORDS: Record<string, string> = {
  'ready-lte': 'service.planningReadyLTEOr5G',
  'ready-lpwan': 'service.planningReadyLTEMNBIoTOnly',
  exposed: 'service.planningExposed2G3GOnly',
  'not-assessable': 'service.planningNotAssessable',
  capable: 'service.planningAnESIMCapableHandset',
  'not-capable': 'service.planningNoESIMCapableHandsetEveryOneKnown',
  'not-stated': 'service.planningNotStatedForAtLeastOneHandset',
  'unregistered-tac': 'service.planningATACTheGSMACatalogueDoesNotHold',
  'no-bands': 'service.planningAModelWhoseRecordListsNoBand',
  'one-slot': 'slots.class.one-slot',
  'both-slots': 'slots.class.both-slots',
  'single-sim': 'slots.class.single-sim',
  'not-known': 'slots.class.not-known',
  iot: 'service.planningIoTM2MDevices',
  'iot-old': 'numbersBy.iotOldClass',
  'held-dump': 'numbersBy.heldDump',
}
function words(code: string): string {
  if (CODE_WORDS[code]) return t(CODE_WORDS[code])
  if (code.startsWith('model-')) return t('numbersBy.modelTo', { year: formatGregorianYear(code.slice(6)) })
  if (code.startsWith('held-')) return t('numbersBy.heldSince', { month: formatMonth(code.slice(5)) })
  return code
}
const VIEWS = { sunset: 'screens.planning.label2g3GSunset', esim: 'dashboard.widget.options.esim', slots: 'slots.tab', age: 'numbersBy.age', iot: 'screens.planning.iotFleet' }

/** What a file holds, in one line. Names of brands, models and fields keep their own direction. */
export function subjectText(subject: ExportSubject): string {
  const list = (names: string[]) => names.map(isolated).join(t('lists.separator'))
  if (subject.source === 'explorer') {
    const dataset = t(subject.dataset === 'Events' ? 'dashboard.cards.explorer.dataset.events' : 'dashboard.cards.explorer.dataset.bindings')
    const from = t('identifierExports.from.explorer', { dataset })
    return subject.conditions.length ? `${from} · ${t('identifierExports.narrowedBy', { fields: list(subject.conditions.map(serviceText)) })}` : from
  }
  if (subject.source === 'risk') return t('identifierExports.from.risk', { rule: RULE_TITLES[subject.rule] ?? subject.rule })
  if (subject.source === 'case') return t('identifierExports.from.case', { case: `C-${subject.case}`, check: checkLabel(subject.check) })
  if (subject.source === 'machineSims') return t('identifierExports.from.machineSims')
  if (subject.source === 'imeiClass') return t('identifierExports.from.imeiClass', { name: t(`imeiClasses.name.${subject.class}`) })
  if (subject.source === 'list') return t('identifierExports.from.list', { n: formatFull(subject.count) }, subject.count)
  const narrowed = [subject.filter.vendor, subject.filter.model, subject.filter.deviceType, subject.filter.segment].filter((x): x is string => !!x)
  const what = `${t(VIEWS[subject.view])}: ${words(subject.class)}${subject.reason ? ` (${words(subject.reason)})` : ''}`
  return narrowed.length ? `${what} · ${list(narrowed)}` : what
}

/** "numbers, SIMs and handsets". */
export function kindsText(kinds: IdentifierKind[]): string {
  return formatConjunction(kinds.map((kind) => t(`identifierExports.kind.${kind}`)))
}

/** The fields an Explorer query narrows by, named once each and never with a value. */
export function conditionsOf(query: ExplorerQueryRequest, label: (field: string) => string): string[] {
  const names = new Set<string>()
  const walk = (node: ExplorerFilter | null | undefined) => {
    if (node?.field) names.add(label(node.field))
    node?.children?.forEach(walk)
  }
  walk(query.where)
  walk(query.having)
  return [...names]
}
