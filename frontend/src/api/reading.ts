import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import type { RoleRef } from './admin'
import { api } from './client'

/**
 * Who looked at what (NF-25). The audit log says who looked up how much and when. Which identifier it was, it
 * keeps only as a fingerprint made with a key of the server: the same number gives the same fingerprint, and
 * nobody can read the number back from it.
 */
export type ReadingSignal = 'many' | 'oddHours' | 'same' | 'own' | 'colleague'
export type ReadKind = 'msisdn' | 'imsi' | 'imei'

export interface ReadingPerson { id: number; name: string }

export interface ReadingFinding {
  id: number
  signal: ReadingSignal
  day: string
  people: ReadingPerson[]
  lookups: number
  /** The person's usual day, for a day with very many look-ups. */
  usual: number | null
  /** What was looked up, where it is the same one each time. */
  kind: ReadKind | null
  explained: { text: string; by: string; at: string } | null
}

export interface Reader {
  person: ReadingPerson
  roles: RoleRef[]
  lookups: number
  days: number
  most: number
  usual: number
  /** The share between 22:00 and 06:00, in per cent. */
  oddHours: number
  /** Files of identifiers downloaded. */
  files: number
  trend: number[]
}

export interface Reading {
  from: string
  to: string
  /** The first day whose look-ups carry a fingerprint. */
  since: string
  findings: ReadingFinding[]
  readers: Reader[]
}

export interface WhoLooked {
  since: string
  total: number
  entries: { at: string; person: ReadingPerson; action: string; sourceIp: string | null }[]
}

const KEY = ['audit', 'reading'] as const

export function useReading(days: MaybeRefOrGetter<number>) {
  return useQuery({
    queryKey: [...KEY, computed(() => toValue(days))],
    queryFn: ({ signal }) => api.get<Reading>('/api/v1/audit/reading', { days: toValue(days) }, signal),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  })
}

export function useExplainFinding() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, text }: { id: number; text: string }) => api.post<void>(`/api/v1/audit/reading/findings/${id}/explain`, { text }),
    onSuccess: () => client.invalidateQueries({ queryKey: KEY }),
  })
}

/** Sent in the body: an identifier is never part of an address. The question is itself written to the audit log. */
export function useWhoLooked() {
  return useMutation({
    mutationFn: (asked: { kind: ReadKind; value: string }) => api.post<WhoLooked>('/api/v1/audit/reading/who', asked),
  })
}
