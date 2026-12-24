import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, type MaybeRefOrGetter, toValue } from 'vue'
import { api } from './client'
import type { IdentifierKind } from './identifierExports'
import type { ImeiClass } from './imeiClasses'
import type { RiskReason } from './risk'

/*
  Cases and watched identifiers. Mirrors Sqm.Contracts.Cases.

  A case is what a person is looking into: identifiers, or a fault in the data. It keeps the evidence as it was on the
  day it was opened, because the lists it came from are counted again every day. The server decides who may do what and
  carries it with each case (`can`); this file only asks.

  An identifier is never part of an address: a case is opened by its number, and a search for one is POSTed.
*/

export type CaseKind = 'investigation' | 'defect'
export type CaseStatus = 'open' | 'working' | 'sent' | 'waiting' | 'closed'
/** What a closed case came to. The first two are for an investigation, the others for a fault in the data. */
export type CaseOutcome = 'confirmed' | 'dismissed' | 'corrected' | 'accepted' | 'notADefect'

export interface CaseSubject {
  kind: IdentifierKind
  value: string
}

/** Where a case came from, with the figures of that day. Never the words: the page writes them in the reader's language. */
export type CaseEvidence =
  | { source: 'risk'; rule: string; asOf: string; reasons: RiskReason[] }
  | { source: 'machineSim'; asOf: string; machine: string; phone: string; since: string; days: number }
  | { source: 'imeiClass'; asOf: string; imeiClass: ImeiClass; sims: number; limit: number | null }
  | { source: 'explorer'; asOf: string; bindings: number; sims: number; handsets: number; lastChange: string | null }
  | { source: 'quality'; asOf: string; check: string; days: { date: string; value: number; usual: number }[] }

export interface CaseRow {
  id: number
  kind: CaseKind
  /** What a person called it, or null: then it is named after what it came from. */
  title: string | null
  subjects: CaseSubject[]
  /** Of the evidence: the rule, class or check it came from. */
  from: { source: CaseEvidence['source']; code: string | null }
  /** The days a fault covers; open while new days still join it. */
  period: { from: string; to: string | null } | null
  status: CaseStatus
  outcome: CaseOutcome | null
  assignee: { id: number; name: string } | null
  mine: boolean
  openedBy: string
  openedAt: string
  changedAt: string
}

export type CaseEntryKind = 'opened' | 'note' | 'assigned' | 'status' | 'proposed' | 'sentBack' | 'closed' | 'changed' | 'joined' | 'evidence'

/** One line of what happened. `text` is a person's own words; `facts` are the figures a sentence is written from. */
export interface CaseEntry {
  id: number
  at: string
  kind: CaseEntryKind
  by: string | null
  text: string | null
  facts: { to?: string; status?: CaseStatus; outcome?: CaseOutcome; day?: string; what?: WatchChange['what']; rows?: number }
}

export interface CaseDetail extends CaseRow {
  evidence: CaseEvidence
  log: CaseEntry[]
  /** Other cases about one of the same identifiers. */
  related: Pick<CaseRow, 'id' | 'status' | 'outcome' | 'openedAt'>[]
  reason: string | null
  proposedBy: string | null
  can: { work: boolean; propose: boolean; confirm: boolean }
}

export interface CaseListRequest {
  show: 'open' | 'mine' | 'unassigned' | 'all'
  kind?: CaseKind | null
  status?: CaseStatus | null
  /** A number, a SIM or a handset, whole; or a case's own number. */
  search?: string | null
  page?: number
  pageSize?: number
}

export interface CaseList {
  rows: CaseRow[]
  total: number
  page: number
  pageSize: number
  counts: { open: number; mine: number; unassigned: number; watched: number }
}

/** What a new case is opened from: the server reads the figures itself and freezes them. */
export type CaseOrigin =
  | { source: 'risk'; rule: string }
  | { source: 'machineSim' }
  | { source: 'imeiClass'; imeiClass: ImeiClass }
  | { source: 'explorer' }
  | { source: 'quality'; check: string; day: string }

export interface OpenCaseRequest {
  origin: CaseOrigin
  subjects: CaseSubject[]
  title: string | null
  note: string | null
  assigneeId: number | null
}

export interface WatchChange {
  day: string
  what: 'sim' | 'handset' | 'number' | 'removed'
}
export interface Watch {
  id: number
  subject: CaseSubject
  reason: string
  by: string
  mine: boolean
  since: string
  until: string
  /** The newest change since it is watched. */
  lastChange: WatchChange | null
  changes: number
}

/** What is known of one identifier here: the case about it, and whether this person watches it. */
export interface CaseMarkOf {
  subject: CaseSubject
  caseId: number | null
  status: CaseStatus | null
  outcome: CaseOutcome | null
  watchId: number | null
}

/** A few of the rows a defect was counted from, with their middle digits left out: whole ones go into a file, with a reason. */
export interface CaseExamples {
  total: number
  file: number
  rows: { day: string; msisdn: string; imsi: string; imei: string }[]
}

const URL = '/api/v1/cases'
const KEY = ['cases']

export function useCases(request: MaybeRefOrGetter<CaseListRequest>, enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: computed(() => [...KEY, 'list', toValue(request)]),
    queryFn: ({ signal }) => api.post<CaseList>(`${URL}/list`, toValue(request), signal),
    enabled: computed(() => toValue(enabled)),
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  })
}

export function useCase(id: MaybeRefOrGetter<number>) {
  return useQuery({
    queryKey: computed(() => [...KEY, 'one', toValue(id)]),
    queryFn: ({ signal }) => api.get<CaseDetail>(`${URL}/${toValue(id)}`, undefined, signal),
    staleTime: 15_000,
  })
}

export function useCaseExamples(id: MaybeRefOrGetter<number>) {
  return useQuery({
    queryKey: computed(() => [...KEY, 'examples', toValue(id)]),
    queryFn: ({ signal }) => api.get<CaseExamples>(`${URL}/${toValue(id)}/examples`, undefined, signal),
    staleTime: 5 * 60_000,
  })
}

/** The people a case can be given to. */
export function useCasePeople(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: [...KEY, 'people'],
    queryFn: ({ signal }) => api.get<{ people: { id: number; name: string }[] }>(`${URL}/people`, undefined, signal),
    enabled: computed(() => toValue(enabled)),
    staleTime: 5 * 60_000,
  })
}

/** The cases and watches of the identifiers on one page of a list. */
export function useCaseMarks(subjects: MaybeRefOrGetter<CaseSubject[]>, enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: computed(() => [...KEY, 'marks', toValue(subjects)]),
    queryFn: ({ signal }) => api.post<{ marks: CaseMarkOf[] }>(`${URL}/marks`, { subjects: toValue(subjects) }, signal),
    enabled: computed(() => toValue(enabled) && toValue(subjects).length > 0),
    staleTime: 15_000,
  })
}

function useCaseChange<T, R = CaseDetail>(send: (body: T) => Promise<R>) {
  const client = useQueryClient()
  return useMutation({ mutationFn: send, onSuccess: () => client.invalidateQueries({ queryKey: KEY }) })
}

export const useOpenCase = () => useCaseChange((body: OpenCaseRequest) => api.post<CaseDetail>(URL, body))
export const useCaseNote = () => useCaseChange(({ id, text }: { id: number; text: string }) => api.post<CaseDetail>(`${URL}/${id}/notes`, { text }))
export const useAssignCase = () =>
  useCaseChange(({ id, assigneeId }: { id: number; assigneeId: number | null }) => api.post<CaseDetail>(`${URL}/${id}/assign`, { assigneeId }))
/** Moves a case on. Closing one as confirmed only proposes it: another person confirms or sends it back. */
export const useMoveCase = () =>
  useCaseChange(({ id, ...body }: { id: number; to: CaseStatus; outcome?: CaseOutcome | null; reason?: string | null }) =>
    api.post<CaseDetail>(`${URL}/${id}/status`, body))

export function useWatches(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: [...KEY, 'watches'],
    queryFn: ({ signal }) => api.get<{ watches: Watch[]; most: number; mostDays: number }>('/api/v1/watches', undefined, signal),
    enabled: computed(() => toValue(enabled)),
    staleTime: 15_000,
  })
}
export const useWatchIdentifier = () =>
  useCaseChange((body: { subject: CaseSubject; reason: string; days: number }) => api.post<Watch>('/api/v1/watches', body))
export const useStopWatching = () => useCaseChange((id: number) => api.delete<void>(`/api/v1/watches/${id}`))
