import { useQuery } from '@tanstack/vue-query'
import { computed, type MaybeRefOrGetter, toValue } from 'vue'
import { api } from './client'
import type { CaseOutcome, CaseStatus } from './cases'
import { i18n } from '@/i18n'

/* Mirrors Sqm.Contracts.Quality. */

export type FeedQualityCheck = 'ShiftedImei' | 'MultiNumberSim' | 'MalformedImei' | 'UnknownDevice'

export interface FeedQualityFinding {
  check: FeedQualityCheck
  /** 0 to 1. */
  rate: number
  /** Above this the day is flagged; null when there were no reference days to judge by. */
  threshold: number | null
  /** The reference days' median rate: what an ordinary day looks like. */
  referenceMedian: number | null
  flagged: boolean
  /** What was measured, against what - written for a person, shown as is. */
  explanation: string
  case?: DefectCase | null
}

/** The case somebody opened about this check on this day, or on a day whose case was still open. */
export interface DefectCase {
  caseId: number
  status: CaseStatus
  outcome: CaseOutcome | null
}

/** What a whole file measures, each against the files just before it (IM-19). */
export type FileMeasureName = 'rows' | 'simChanges' | 'handsetChanges'

/** A measure of the day's file that is far from its usual value, in either direction. */
export interface FileMeasureFinding {
  measure: FileMeasureName
  value: number
  usual: number
  case?: DefectCase | null
}

export interface FeedQualityDay {
  date: string
  rows: number
  sims: number
  unknownDeviceRows: number
  malformedImeiRows: number
  unknownTacRows: number
  shiftedImeiRows: number
  multiNumberSims: number
  multiNumberSimRows: number
  flagged: boolean
  findings: FeedQualityFinding[]
  unusual?: FileMeasureFinding[]
}

export interface FeedQualityResponse {
  reference: { from: string; to: string; days: number; multiplier: number; minimumRate: number }
  days: FeedQualityDay[]
}

/** Short names for the checks, for a chart's tooltip, in the person's language each time one is read. */
export const CHECK_LABELS: Record<FeedQualityCheck, string> = {
  get ShiftedImei() {
    return i18n.global.t('feedChecks.ShiftedImei')
  },
  get MultiNumberSim() {
    return i18n.global.t('feedChecks.MultiNumberSim')
  },
  get MalformedImei() {
    return i18n.global.t('feedChecks.MalformedImei')
  },
  get UnknownDevice() {
    return i18n.global.t('feedChecks.UnknownDevice')
  },
}

export const MEASURE_LABELS: Record<FileMeasureName, string> = {
  get rows() {
    return i18n.global.t('fileMeasures.rows')
  },
  get simChanges() {
    return i18n.global.t('charts.simChanges')
  },
  get handsetChanges() {
    return i18n.global.t('charts.handsetChanges')
  },
}

/** What flagged a day, by its code: one of the checks, or a measure of the whole file. */
export function checkLabel(code: string): string {
  return CHECK_LABELS[code as FeedQualityCheck] ?? MEASURE_LABELS[code as FileMeasureName] ?? code
}

export interface FileMeasureDay {
  date: string
  value: number
  /** The middle value of the files before it, and the range a day like those falls in; null for the first files. */
  usual: number | null
  low: number | null
  high: number | null
  flagged: boolean
}

export interface FileMeasures {
  /** How many files each day is compared with. */
  files: number
  measures: { measure: FileMeasureName; days: FileMeasureDay[] }[]
}

export function useFileMeasures() {
  return useQuery({
    queryKey: ['feed-quality', 'file-measures'],
    queryFn: ({ signal }) => api.get<FileMeasures>('/api/v1/quality/file-measures', undefined, signal),
    staleTime: 5 * 60_000,
  })
}

/**
 * Every measured day's file, judged against the ordinary days.
 *
 * `enabled` because the route is behind import.view and the dashboard is shown to people without
 * it; for them the charts simply carry no marks, rather than a 403 in the console.
 */
export function useFeedQuality(options: { enabled?: MaybeRefOrGetter<boolean> } = {}) {
  return useQuery({
    queryKey: ['feed-quality'],
    queryFn: ({ signal }) => api.get<FeedQualityResponse>('/api/v1/quality/days', undefined, signal),
    // One row per day, changed only by an import.
    staleTime: 5 * 60_000,
    enabled: computed(() => toValue(options.enabled ?? true)),
  })
}

/** Flagged days, as date to a short reason for a tooltip. */
export function flaggedDays(response: FeedQualityResponse | undefined): Map<string, string> {
  const out = new Map<string, string>()
  for (const day of response?.days ?? []) {
    const reasons = [
      ...day.findings.filter((f) => f.flagged).map((f) => CHECK_LABELS[f.check]),
      ...(day.unusual ?? []).map((f) => MEASURE_LABELS[f.measure]),
    ]
    if (reasons.length) out.set(day.date, reasons.join(i18n.global.t('lists.separator')))
  }
  return out
}

/* Mirrors Sqm.Contracts.Quality.QualitySignalsResponse. */

export type QualityGroup = 'identifiers' | 'sequences' | 'lifetimes'

export interface QualityBase {
  code: 'all' | 'active' | 'history_all'
  label: string
  bindings: number
  numbers: number
  /** Estimated (uniq). */
  sims: number
  /** Estimated (uniq). */
  imeis: number
}

export interface QualitySignal {
  code: string
  group: QualityGroup
  label: string
  meaning: string
  base: QualityBase['code']
  bindings: number
  numbers: number
  /** Estimated (uniq). */
  sims: number
  /** Estimated (uniq). */
  imeis: number
  /** For a history category, how often it happened; 0 for current state. */
  periods: number
  /** Bindings over the base's bindings, 0 to 1. */
  share: number | null
  /** The same share in each run kept, oldest first. */
  trend?: { asOf: string; share: number }[]
}

export interface QualitySignalsResponse {
  available: boolean
  reason: string | null
  runId: number | null
  asOf: string | null
  publishedAt: string | null
  bases: QualityBase[]
  categories: QualitySignal[]
}

/**
 * The data-quality categories of the newest published measures run. They change only when the
 * worker publishes a run, at most a few times a day.
 */
export function useQualitySignals(options: { enabled?: MaybeRefOrGetter<boolean> } = {}) {
  return useQuery({
    queryKey: ['quality-signals'],
    queryFn: ({ signal }) => api.get<QualitySignalsResponse>('/api/v1/quality/signals', undefined, signal),
    staleTime: 10 * 60_000,
    enabled: computed(() => toValue(options.enabled ?? true)),
  })
}
