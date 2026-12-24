import type { CaseOutcome, CaseRow, CaseStatus } from '@/api/cases'
import { checkLabel } from '@/api/quality'
import { RULE_TITLES } from '@/api/risk'
import { i18n } from '@/i18n'

const t = (key: string) => i18n.global.t(key)

/** The number people say to each other. An identifier: Latin digits in both languages. */
export const caseNumber = (id: number) => `C-${id}`

/** What a case is called: the name a person gave it, or what it came from. */
export function caseTitle(row: Pick<CaseRow, 'title' | 'from'>): string {
  if (row.title) return row.title
  const { source, code } = row.from
  if (source === 'risk') return RULE_TITLES[code ?? ''] ?? code ?? ''
  if (source === 'quality') return checkLabel(code ?? '')
  if (source === 'imeiClass') return t(`imeiClasses.name.${code}`)
  return t(source === 'machineSim' ? 'cases.from.machineSim' : 'cases.from.explorer')
}

/** "C-1046 · its title", in the page's own direction: the Latin letter in front would turn a Persian title around. */
export const caseHeading = (row: Pick<CaseRow, 'id' | 'title' | 'from'>) =>
  `${i18n.global.locale.value === 'fa' ? '\u200f' : ''}${caseNumber(row.id)} · ${caseTitle(row)}`

export const statusText = (status: CaseStatus, outcome: CaseOutcome | null) =>
  t(status === 'closed' && outcome ? `cases.outcome.${outcome}` : `cases.status.${status}`)

export function statusTone(status: CaseStatus, outcome: CaseOutcome | null) {
  if (status === 'closed') return outcome === 'confirmed' ? ('danger' as const) : ('neutral' as const)
  if (status === 'waiting') return 'warning' as const
  return status === 'open' ? ('accent' as const) : ('success' as const)
}
