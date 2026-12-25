import { useMutation, useQuery } from '@tanstack/vue-query'
import { computed, type MaybeRefOrGetter, toValue } from 'vue'
import { api, saveFile } from './client'
import type { ChartNote } from './notes'
import type { ChangeFact } from './whatChanged'

/*
  The month on paper (NF-15), for readers who do not open the product. It is written once, after the month's last file, and
  kept as it was, so that two people who quote it quote the same figures. It holds counts and names of models, never an
  identifier. What its reader may not see on the pages is left out of it too, and it says so.
*/

export interface MonthlyReportRow {
  /** The first day of the month. */
  month: string
  /** The first and the last day with a file. */
  from: string
  to: string
  writtenAt: string
  activeBindings: number
  /** Against the end of the month before; null for the first month. */
  change: number | null
  percent: number | null
  files: number
  expected: number
  flaggedDays: number
}

/** A count at the month's end and at the end of the month before. */
export interface ReportCount {
  name: string
  now: number
  before: number | null
}

export type ReportPart = 'risk' | 'cases' | 'files'

export interface MonthlyReport extends MonthlyReportRow {
  facts: ChangeFact[]
  /** `name` is a key figure's code. */
  figures: ReportCount[]
  days: { date: string; activeBindings: number | null }[]
  makers: ReportCount[]
  models: ReportCount[]
  /** Shares of the active bindings, in percent. */
  abilities: (ReportCount & { name: 'lte' | 'fiveG' | 'esim' | 'satellite' })[]
  /** Numbers whose every phone is without LTE. */
  exposed: ReportCount
  simChanges: number
  handsetChanges: number
  brands: { brand: string; left: number; stayed: number; net: number }[]
  risk: { rule: string; listed: number; fresh: number }[] | null
  cases: { opened: number; confirmed: number; dismissed: number; open: number } | null
  missing: string[]
  flagged: { check: string; days: string[] }[] | null
  notes: ChartNote[]
  leftOut: ReportPart[]
  /** Days imported again since it was written. */
  importedAgain: string[]
}

const URL = '/api/v1/reports'

export function useReports() {
  return useQuery({ queryKey: ['reports'], queryFn: ({ signal }) => api.get<MonthlyReportRow[]>(URL, undefined, signal), staleTime: 5 * 60_000 })
}

/** `month` as the address has it: 2026-11. */
export function useReport(month: MaybeRefOrGetter<string>) {
  return useQuery({
    queryKey: computed(() => ['reports', toValue(month)]),
    queryFn: ({ signal }) => api.get<MonthlyReport>(`${URL}/${toValue(month)}`, undefined, signal),
    staleTime: Infinity,
  })
}

export function useReportFigures() {
  return useMutation({
    mutationFn: async (month: string) => saveFile(await api.download(`${URL}/${month}/export`, {}), `quadrasense-${month}.csv`),
  })
}
