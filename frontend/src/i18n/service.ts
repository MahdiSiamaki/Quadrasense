import { i18n } from '@/i18n'
import { formatDateBoth, formatFull, isolated } from '@/lib/format'
import en from './locales/en.json'
import type { RoleDetail, RoleRef } from '@/api/admin'

// Codes are unique, names are not. Even a system role may have been renamed by an administrator.
const seededRoles = new Map<string, 'roleViewer' | 'roleAnalyst' | 'roleOperator' | 'roleAdministrator' | 'roleAuditor'>([
  ['viewer', 'roleViewer'], ['analyst', 'roleAnalyst'], ['data_operator', 'roleOperator'],
  ['administrator', 'roleAdministrator'], ['auditor', 'roleAuditor'],
] as const)

function seededRoleText(role: RoleRef & { isSystem?: boolean }, text: string, note: boolean) {
  const name = seededRoles.get(role.code)
  if (role.isSystem === false || !name) return text
  const key = note ? `${name}Note` as const : name
  return text === en.service[key] ? i18n.global.t('service.' + key) : text
}

export function roleName(role: RoleRef) {
  return seededRoleText(role, role.displayName, false)
}

export function roleDescription(role: RoleDetail) {
  return seededRoleText(role, role.description, true)
}

// Some endpoints and the published OpenAPI document supply prose without a message code.
// Only use this for PI's own labels and explanations, never stored data or user content.
const bySource = new Map<string, string>(
  Object.entries(en.service).filter(([key]) => !key.startsWith('role')).map(([key, text]) => [text, 'service.' + key]),
)

export function serviceText(text: string | null | undefined): string {
  if (!text || i18n.global.locale.value === 'en') return text ?? ''
  const key = bySource.get(text.trim().replace(/\s+/g, ' '))
  return key ? i18n.global.t(key) : text
}

/** Preserve the API's original detail for any new or unrecognised validation rule. */
export function validationText(text: string): string {
  if (i18n.global.locale.value === 'en') return text
  const length = /^Use at (least|most) (\d+) characters\.$/.exec(text)
  if (length)
    return i18n.global.t(length[1] === 'least' ? 'service.minimum' : 'service.maximum', {
      n: formatFull(Number(length[2])),
    })
  const history = /^That password is one of your last (\d+)\. Choose one you have not used recently\.$/.exec(text)
  if (history) return i18n.global.t('service.historyPassword', { n: formatFull(Number(history[1])) })
  return serviceText(text)
}

/** What a dashboard's report says beside a card - its cautions, or why the card is missing. Two of them name something. */
export function reportText(text: string): string {
  if (i18n.global.locale.value === 'en') return text
  const floor = /^Values under (\d+) are not stored\.$/.exec(text)
  if (floor) return i18n.global.t('service.reportFloor', { n: formatFull(Number(floor[1])) })
  const needs = /^Needs the ([\w.]+(?:, [\w.]+)*) permissions?, which you do not have\.$/.exec(text)
  if (needs) {
    const permissions = needs[1]!.split(', ').map((p) => isolated(p)).join(i18n.global.t('lists.separator'))
    return i18n.global.t('service.reportNeeds', { permissions })
  }
  return serviceText(text)
}

/** The Explorer's plan includes a few variable notes without codes. Leave new wording intact. */
export function planNote(note: string): string {
  if (i18n.global.locale.value === 'en') return note
  const count = (n: string) => formatFull(Number(n.replaceAll(',', '')))
  const model = /^Read by model: the device conditions name ([\d,]+) TAC\(s\), each a range of the handset-ordered copy\.$/.exec(note)
  if (model) return i18n.global.t('service.planModel', { n: count(model[1]!) })
  const excess = /^The device conditions match more than ([\d,]+) TACs - too many to read as ranges - so they are applied as a filter instead\.$/.exec(note)
  if (excess) return i18n.global.t('service.planExcess', { n: count(excess[1]!) })
  const days = /^([\d,]+) day\(s\) of the event log, ([\d-]+) to ([\d-]+); each day is its own partition, so days outside the range are never opened\.$/.exec(note)
  if (days) return i18n.global.t('service.planDays', {
    n: count(days[1]!), start: formatDateBoth(days[2]!), end: formatDateBoth(days[3]!),
  })
  return serviceText(note)
}
