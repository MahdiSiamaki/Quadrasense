import { formatDateBoth, formatFull, isolated } from '@/lib/format'
import { useMutation, useQuery } from '@tanstack/vue-query'
import { computed, type MaybeRefOrGetter, onScopeDispose, toValue } from 'vue'
import { api } from './client'
import type { ImeiClass } from './imeiClasses'
import { i18n } from '@/i18n'
import { serviceText } from '@/i18n/service'

/** GSMA's type stays verbatim. The rule that selected it belongs to the application. */
export function riskDeviceBasis(basis = 'handset') {
  if (basis === 'handset') return i18n.global.t('dashboard.cards.risk.deviceTypes.basis.handset')
  if (basis === 'most frequent TAC in 20 days') return i18n.global.t('dashboard.cards.risk.deviceTypes.basis.frequentTac')
  return basis
}

/*
  Risk signals. Mirrors Sqm.Contracts.Risk.

  Every level and every reason is written by the server, from the configured rule set, and shown
  here as it arrives - this file never decides a level. Lists and entities are POSTed: the entity's
  identifier travels in the body, and a list is audited, so neither belongs in a cache that re-runs
  it on focus.
*/

export type RiskLevel = 'Observation' | 'Anomaly' | 'RiskSignal' | 'SuspiciousPattern' | 'ConfirmedFraud'
export type RiskFamily = 'Imei' | 'Sim' | 'Number'
export type RiskListKind = 'Sims' | 'ImeiWindow' | 'ImeiLifetime' | 'Numbers'
export type RiskView = 'risk' | 'dataQuality'

export interface RiskRule {
  rule: string
  family: RiskFamily
  list: RiskListKind
  unit: string
  what: string
  windowDays: number | null
  windowFrom: string | null
  windowTo: string | null
  daysWithData: number | null
  /** More than this is out of line. Null until calibrated. */
  threshold: number | null
  tacsThreshold: number | null
  /** The smallest value stored; a threshold under floor - 1 is refused. */
  floor: number
  /** The highest level the rule can give. */
  ceiling: RiskLevel
  cappingChecks: string[]
  /** Days in the window flagged for one of the capping checks: results are held at Anomaly. */
  flaggedDays: string[]
  hasDataQualityView: boolean
}

export interface RiskStatus {
  ready: boolean
  notReady: string | null
  notReadyCode?: string | null
  settingsProblems?: string[] | null
  calibrated: boolean
  ruleSetVersion: string
  maxDefectShare: number | null
  dataThrough: string | null
  run: { asOf: string; publishedAt: string; stale: string | null; staleCode?: string | null } | null
  rules: RiskRule[]
  /** GSMA device types IMEI and SIM lists can be narrowed to. */
  deviceTypes: string[]
}

function riskSettingProblem(text: string) {
  const match = /^Risk:Thresholds:(\w+) is (-?\d+), below the storage floor (-?\d+): values between them are not stored\.$/.exec(text)
  if (match) return i18n.global.t('phrases.riskFloorProblem', {
    setting: isolated('Risk:Thresholds:' + match[1]), value: formatFull(Number(match[2])), floor: formatFull(Number(match[3])),
  })
  return serviceText(text)
}

export function riskReadiness(status: RiskStatus) {
  if (!status.notReady || i18n.global.locale.value === 'en') return status.notReady
  switch (status.notReadyCode) {
    case 'risk.notDeployed': return i18n.global.t('service.riskNotDeployed')
    case 'risk.notComputed': return i18n.global.t('service.riskNotComputed')
    case 'risk.notCalibrated': return i18n.global.t('service.riskNotCalibrated')
    case 'risk.invalidSettings':
      if (status.settingsProblems?.length) return i18n.global.t('phrases.riskSettingsProblems', {
        problems: status.settingsProblems.map(riskSettingProblem).join(' '),
      })
  }
  return serviceText(status.notReady)
}

/** The same published run is shown on the page and on each risk card. */
export function riskWarning(run: NonNullable<RiskStatus['run']>) {
  if (run.stale && run.staleCode === 'risk.measuresChanged' && i18n.global.locale.value === 'fa')
    return i18n.global.t('service.riskMeasuresChanged')
  return serviceText(run.stale)
}

export interface RiskOverviewRule {
  rule: string
  /** The highest level on the list. */
  level: RiskLevel
  /** The whole list is held at Anomaly: it is much longer than in the reference month. */
  capped: boolean
  listed: number
  /** The list, by level: each entry is judged by its own evidence. */
  signals: number
  anomalies: number
  dataQuality: number
  /** Entries that were not on this list in the run before; null when there is none to compare with. */
  newEntries: number | null
  /** The list's length in the clean reference month. */
  reference: number | null
  /** How long the list was in the runs kept, at the threshold it has now. */
  runs?: { count: number; least: number; most: number } | null
  /** What became of the cases opened from it. */
  cases?: { opened: number; confirmed: number; dismissed: number }
}

export interface RiskOverview {
  ruleSetVersion: string
  asOf: string
  /** The run before this one, by its day. */
  comparedWith: string | null
  rules: RiskOverviewRule[]
}

export interface RiskReason {
  rule: string
  level: RiskLevel
  value: number
  threshold: number | null
  capped: boolean
  text: string
  /** How many of its additions the screens set aside, and of how many. */
  setAside?: number | null
  additions?: number | null
}

export interface RiskColumn {
  name: string
  label: string
  type: 'Number' | 'Date' | 'Text' | 'Tags'
}

export interface RiskRow {
  /** Masked without identifier.reveal. */
  key: string
  drillable: boolean
  level: RiskLevel
  assessable: boolean
  /** On the list now, and not in the run before. */
  isNew: boolean
  reasons: RiskReason[]
  values: Record<string, number | string | string[] | null>
}

export type RiskListLevel = 'RiskSignal' | 'Anomaly'

export interface RiskListRequest {
  rule: string
  view?: RiskView
  threshold?: number | null
  tacsThreshold?: number | null
  page?: number
  pageSize?: number
  /** For IMEI lists the handset's own type; for SIM lists the type of the SIM's most frequent TAC. */
  deviceTypes?: string[]
  /** One level only. */
  level?: RiskListLevel | null
  /** Only what was not on the list in the run before. */
  newOnly?: boolean
  /** Only what nobody has opened a case about. */
  withoutCase?: boolean
}

export interface RiskListResult {
  rule: string
  view: RiskView
  kind: 'msisdn' | 'imsi' | 'imei'
  threshold: number
  tacsThreshold: number | null
  overridden: boolean
  columns: RiskColumn[]
  rows: RiskRow[]
  total: number
  reachable: number
  page: number
  pageSize: number
  masked: boolean
  ruleSetVersion: string
  asOf: string
  /** The run before this one, by its day, and how many of the entries it did not have. */
  comparedWith: string | null
  newEntries: number | null
  elapsedMs: number
}

export interface RiskEntity {
  kind: 'msisdn' | 'imsi' | 'imei'
  family: RiskFamily
  /** False when every measure is below its storage floor: nothing stored, nothing out of line. */
  stored: boolean
  level: RiskLevel
  assessable: boolean
  reasons: RiskReason[]
  values: Record<string, number | string | string[] | null>
  columns: RiskColumn[]
  ruleSetVersion: string
  asOf: string
  /** With the entities bound to it in the 30 days: SuspiciousPattern when two families signal. */
  pattern: RiskLevel
  /** An IMEI's class, for information (api/imeiClasses). Absent for a SIM and a number. */
  imeiClass?: { class: ImeiClass; sims: number; limit: number } | null
  /** Per family, how many bound entities have stored measures, and at which levels. Names nobody. */
  linked: { family: RiskFamily; stored: number; riskSignals: number; anomalies: number }[]
}

/** How a rule's stored values spread. Names nobody. */
export interface RiskDistribution {
  rule: string
  unit: string
  threshold: number | null
  floor: number
  buckets: { from: number; to: number | null; clean: number; raw: number | null }[]
  asOf: string
}

/** How long a list was in each run, at one threshold. Kept with every run since the day this was built. */
export interface RiskRuns {
  rule: string
  threshold: number
  runs: { asOf: string; listed: number }[]
}

export interface RiskDeviceTypes {
  rule: string
  /** "handset" for IMEI lists; "most frequent TAC in 20 days" for SIM lists. */
  basis: string
  rows: { deviceType: string; entities: number }[]
}

export interface RiskChangeDay {
  date: string
  changes: number
  setAside: number
  flagged: string[]
}

export function useRiskDistribution(
  rule: MaybeRefOrGetter<string | null>,
  options: { enabled?: MaybeRefOrGetter<boolean> } = {},
) {
  return useQuery({
    queryKey: computed(() => ['risk', 'distribution', toValue(rule)]),
    queryFn: ({ signal }) => api.get<RiskDistribution>('/api/v1/risk/distribution', { rule: toValue(rule) }, signal),
    enabled: computed(() => toValue(options.enabled ?? true) && !!toValue(rule)),
    staleTime: 5 * 60_000,
  })
}

export function useRiskRuns(rule: MaybeRefOrGetter<string | null>, threshold: MaybeRefOrGetter<number | null>) {
  return useQuery({
    queryKey: computed(() => ['risk', 'runs', toValue(rule), toValue(threshold)]),
    queryFn: ({ signal }) => api.get<RiskRuns>('/api/v1/risk/runs', { rule: toValue(rule), threshold: toValue(threshold) }, signal),
    enabled: computed(() => !!toValue(rule) && toValue(threshold) !== null),
    staleTime: 5 * 60_000,
  })
}

export function useRiskDeviceTypes(
  rule: MaybeRefOrGetter<string | null>,
  options: { enabled?: MaybeRefOrGetter<boolean> } = {},
) {
  return useQuery({
    queryKey: computed(() => ['risk', 'device-types', toValue(rule)]),
    queryFn: ({ signal }) => api.get<RiskDeviceTypes>('/api/v1/risk/device-types', { rule: toValue(rule) }, signal),
    enabled: computed(() => toValue(options.enabled ?? true) && !!toValue(rule)),
    staleTime: 5 * 60_000,
  })
}

export function useRiskDaily(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: ['risk', 'daily'],
    queryFn: ({ signal }) => api.get<{ days: RiskChangeDay[] }>('/api/v1/risk/daily', undefined, signal),
    enabled: computed(() => toValue(enabled)),
    staleTime: 5 * 60_000,
  })
}

export function useRiskStatus(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: ['risk', 'status'],
    queryFn: ({ signal }) => api.get<RiskStatus>('/api/v1/risk/status', undefined, signal),
    enabled: computed(() => toValue(enabled)),
    staleTime: 60_000,
  })
}

/** Counts per rule. Names nobody, so it can be cached like any aggregate. */
export function useRiskOverview(enabled: MaybeRefOrGetter<boolean>) {
  return useQuery({
    queryKey: ['risk', 'overview'],
    queryFn: ({ signal }) => api.get<RiskOverview>('/api/v1/risk/overview', undefined, signal),
    enabled: computed(() => toValue(enabled)),
    staleTime: 60_000,
  })
}

export function useRiskList(cancelPrevious = false) {
  let active: AbortController | undefined
  if (cancelPrevious) onScopeDispose(() => active?.abort())
  return useMutation({
    mutationFn: (request: RiskListRequest) => {
      if (!cancelPrevious) return api.post<RiskListResult>('/api/v1/risk/list', request)
      active?.abort()
      active = new AbortController()
      return api.post<RiskListResult>('/api/v1/risk/list', request, active.signal)
    },
  })
}

export function useRiskExport() {
  return useMutation({
    mutationFn: (request: RiskListRequest) => api.download('/api/v1/risk/export', request),
  })
}

export function useRiskEntity() {
  return useMutation({
    mutationFn: (identifier: string) => api.post<RiskEntity>('/api/v1/risk/entity', { identifier }),
  })
}

/**
 * Words read from the messages each time one is read, so that a label held here follows the language. An unknown key
 * reads `undefined`, so a caller's `?? code` still names a rule or check this file does not know.
 */
function messages<K extends string>(keys: readonly K[], key: (k: K) => string): Record<K, string> {
  const out = {} as Record<K, string>
  for (const k of keys) Object.defineProperty(out, k, { get: () => i18n.global.t(key(k)), enumerable: true })
  return out
}

/** Words for a level. "Suspected" is in the pattern's name because it is never more than that. */
export const LEVEL_LABELS: Record<RiskLevel, string> = messages(
  ['Observation', 'Anomaly', 'RiskSignal', 'SuspiciousPattern', 'ConfirmedFraud'],
  (level) => `risk.levels.${level}`,
)

const RULES = [
  'SharedImeiSims30',
  'SharedImeiNumbers30',
  'SharedImeiSimsEver',
  'SharedImeiSimsNotRemoved',
  'HighDeviceCount30',
  'RapidDeviceChange7',
  'Randomisation20',
  'RepeatedSimChange7',
] as const

/** Short titles for the rules, naming their unit. */
export const RULE_TITLES: Record<string, string> = messages(RULES, (rule) => `risk.rules.${rule}.title`)

/** The unit a rule counts, by its code; the API's own word stands for a rule this file does not know. */
export const RULE_UNITS: Record<string, string> = messages(RULES, (rule) => `risk.rules.${rule}.unit`)

/** Words for the feed-quality checks. */
export const CHECK_LABELS: Record<string, string> = messages(
  ['ShiftedImei', 'MultiNumberSim', 'MalformedImei', 'UnknownDevice'],
  (check) => `risk.checks.${check}`,
)

/** A list column's name, by its code; the API's own name stands for a column this file does not know. */
export function columnLabel(column: RiskColumn): string {
  const key = `risk.columns.${column.name}`
  return i18n.global.te(key) ? i18n.global.t(key) : column.label
}

const descriptions: Record<string, string> = {
  SharedImeiSims30: 'service.riskSim',
  SharedImeiNumbers30: 'service.riskNumbers',
  SharedImeiSimsEver: 'service.riskEver',
  SharedImeiSimsNotRemoved: 'service.riskHeld',
  HighDeviceCount30: 'service.riskDevices',
  RapidDeviceChange7: 'service.riskDevices',
  Randomisation20: 'service.riskDevices',
  RepeatedSimChange7: 'service.riskChanges',
}

export function riskDescription(rule: RiskRule): string {
  const key = descriptions[rule.rule]
  return key && i18n.global.locale.value === 'fa' ? i18n.global.t(key) : [rule.unit, rule.what].join(' ')
}

/**
 * The level and count come from the server. RiskRules.Counted and Limit still send the dates,
 * secondary TAC threshold and evidence caveats only in their sentence. Retain the complete
 * original on a new format, so a failed translation cannot silently remove a qualification.
 */
export function riskReason(reason: RiskReason | undefined): string {
  if (!reason) return ''
  const text = reason.text
  const key = descriptions[reason.rule]
  if (!key || i18n.global.locale.value !== 'fa') return text
  const version = /[;(] ?rules ([^)]+)\)\./.exec(text)
  if (!version) return text

  const t = i18n.global.t
  const count = (n: string) => formatFull(Number(n.replaceAll(',', '')))
  const parts = [t('service.riskCount', { name: t(key), count: formatFull(reason.value) })]
  const tacs = / across ([\d,]+) TACs/.exec(text)
  if (tacs) parts.push(t('service.riskTacs', { count: count(tacs[1]!) }))
  const window = / in the (\d+) days to (\d{4}-\d\d-\d\d) \((\d+) of \d+ days have data\)/.exec(text)
  if (window) {
    parts.push(t('service.riskWindow', { days: count(window[1]!), end: formatDateBoth(window[2]!), seen: count(window[3]!) }))
  } else if (reason.rule !== 'SharedImeiSimsEver' && reason.rule !== 'SharedImeiSimsNotRemoved') return text

  const both = / and more than ([\d,]+) TACs/.exec(text)
  if (reason.threshold === null) {
    if (!text.includes('no calibrated threshold')) return text
    parts.push(t('service.riskUncalibrated'))
  } else if (both) {
    parts.push(t('service.riskLimits', { n: formatFull(reason.threshold), tacs: count(both[1]!) }))
  } else {
    if (!text.includes('threshold: more than ')) return text
    parts.push(t('service.riskLimit', { n: formatFull(reason.threshold) }))
  }
  parts.push(t('service.riskVersion', { version: version[1] }))
  const caveat = text.slice(version.index + version[0].length).trim()
  const whole = /^Shown as an anomaly: this list holds ([\d,]+) entries against ([\d,]+) in the clean reference month, so it is held as a whole\.$/.exec(caveat)
  if (reason.setAside && reason.additions) {
    const said = reason.rule === 'RepeatedSimChange7' ? 'service.riskSetAsideChanges' : 'service.riskSetAside'
    parts.push(t(said, { n: formatFull(reason.setAside), total: formatFull(reason.additions) }, reason.setAside))
  } else if (whole) parts.push(t('service.riskWhole', { n: count(whole[1]!), reference: count(whole[2]!) }))
  else if (caveat.startsWith('An all-time count accumulates ')) parts.push(t('service.riskLifetime'))
  else if (caveat.startsWith("Most of this entity's evidence ")) parts.push(t('service.riskDefects'))
  else if (caveat) {
    const flagged = /^Shown as an anomaly: (\d+) of the window's days are flagged by the feed-quality monitor \(([^;]+); (\d{4}-\d\d-\d\d) to (\d{4}-\d\d-\d\d)\), so the count may carry feed defects\.$/.exec(caveat)
    if (!flagged) return text
    const names: Record<string, string> = {
      'shifted IMEIs': 'ShiftedImei', 'SIMs with several numbers': 'MultiNumberSim',
      'malformed IMEIs': 'MalformedImei', 'unknown devices': 'UnknownDevice',
    }
    const checks = flagged[2]!.split(', ').map((name) => CHECK_LABELS[names[name]!] ?? name)
    parts.push(t('service.riskFlagged', {
      checks: checks.join(t('lists.separator')), n: count(flagged[1]!),
      start: formatDateBoth(flagged[3]!), end: formatDateBoth(flagged[4]!),
    }))
  } else if (reason.capped || reason.level === 'Anomaly') return text

  if (reason.level === 'RiskSignal') parts.unshift(t('service.riskPotential'))
  return parts.join(' ')
}
