import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, type MaybeRefOrGetter, toValue } from 'vue'
import { api } from './client'
import type { ExplorerColumn, ExplorerDataset, ExplorerQueryRequest } from './explorer'
import type { ImeiClass } from './imeiClasses'
import type { PlanningListView } from './planning'
import type { RiskListRequest, RiskView } from './risk'

/*
  Files that name numbers, SIMs or handsets. Mirrors Sqm.Contracts.IdentifierExports.

  One rule for all of them (NF-24, ADR-038): a reason that is recorded, a daily allowance, and above it a
  second person's approval. A campaign list keeps the stricter rule it has had since 2026-10-21: always a
  second person. The server decides, counts the rows and keeps the record; this file asks and downloads.
*/

export type IdentifierKind = 'msisdn' | 'imsi' | 'imei'

/** What a file holds, as facts: a query's fields but never their values. */
export type ExportSubject =
  | { source: 'explorer'; dataset: ExplorerDataset; conditions: string[] }
  | { source: 'risk'; rule: string; view: RiskView; asOf: string | null }
  | { source: 'case'; case: number; check: string }
  | { source: 'machineSims' }
  | { source: 'imeiClass'; class: ImeiClass }
  | { source: 'list'; count: number }
  | {
      source: 'campaign'
      view: PlanningListView
      class: string
      reason: string | null
      filter: { vendor: string | null; model: string | null; deviceType: string | null; segment?: string | null }
      asOfSequence: number
      asOfDate: string | null
    }

export interface IdentifierExport {
  id: number
  subject: ExportSubject
  identifiers: IdentifierKind[]
  rowCount: number
  /** Numbers of a campaign list held back for the comparison: they are not in the file. */
  heldBack?: number
  purpose: string
  requestedBy: string
  requestedAt: string
  /** Over the allowance, or a campaign list. */
  needsApproval: boolean
  status: 'pending' | 'approved' | 'rejected' | 'withdrawn'
  decidedBy: string | null
  decidedAt: string | null
  decisionNote: string | null
  expiresAt: string | null
  downloads: number
  canDownload: boolean
  canDecide: boolean
}

export interface IdentifierExportList {
  requests: IdentifierExport[]
  /** This person's rows for the day: allowed, and already taken. */
  allowance: { rows: number; taken: number }
  /** Campaign lists larger than this need a second person; 0 means every one does. */
  campaignThreshold: number
  validHours: number
}

export type IdentifierExportRequest =
  | { source: 'explorer'; query: ExplorerQueryRequest }
  | { source: 'risk'; list: RiskListRequest }
  | { source: 'case'; case: number }
  | { source: 'machineSims'; runId: number }
  | { source: 'imeiClass'; class: ImeiClass; limit: number | null }
  | { source: 'list'; identifiers: string[] }
  | {
      source: 'campaign'
      view: PlanningListView
      class: string
      reason?: string | null
      vendor?: string
      model?: string
      deviceType?: string
      segment?: number
      runId: number | null
      /** A tenth stays out of the file, at random, to compare the campaign with (NF-11). */
      holdBack?: boolean
    }

const KEY = ['identifier-exports']
const URL = '/api/v1/identifier-exports'
const IDENTIFIERS: Partial<Record<string, IdentifierKind>> = { Msisdn: 'msisdn', Imsi: 'imsi', Imei: 'imei' }

/** The identifiers a result names. A masked column names nobody, so it is not one of them. */
export function identifiersIn(columns: ExplorerColumn[]): IdentifierKind[] {
  return [...new Set(columns.flatMap((c) => (c.masked ? [] : (IDENTIFIERS[c.type] ?? []))))]
}

export function useIdentifierExports(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: KEY,
    queryFn: ({ signal }) => api.get<IdentifierExportList>(URL, undefined, signal),
    enabled: computed(() => toValue(enabled)),
    staleTime: 15_000,
  })
}

export function useRequestIdentifierExport() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (request: IdentifierExportRequest & { purpose: string }) => api.post<IdentifierExport>(URL, request),
    onSuccess: () => client.invalidateQueries({ queryKey: KEY }),
  })
}

export function useDecideIdentifierExport() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, approve, note }: { id: number; approve: boolean; note?: string }) =>
      api.post<IdentifierExport>(`${URL}/${id}/${approve ? 'approve' : 'reject'}`, { note }),
    onSuccess: () => client.invalidateQueries({ queryKey: KEY }),
  })
}

export function useWithdrawIdentifierExport() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.post<void>(`${URL}/${id}/withdraw`, {}),
    onSuccess: () => client.invalidateQueries({ queryKey: KEY }),
  })
}

export function useDownloadIdentifierExport() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.download(`${URL}/${id}/download`, {}),
    onSuccess: () => client.invalidateQueries({ queryKey: KEY }),
  })
}
