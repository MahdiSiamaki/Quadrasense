import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed, type MaybeRefOrGetter, toValue } from 'vue'
import { api } from './client'

/*
  What the data shows about an IMEI, as one of a few classes (NF-04). Mirrors Sqm.Contracts.ImeiClasses.

  For information only: PI says what it sees, and another system decides about a phone. Every IMEI is in the first class
  that fits. A limit that matches too many is refused by the server with its count, never published.
*/

export type ImeiClass = 'unknownModel' | 'shared' | 'stolen' | 'registered' | 'nothing'

export interface ImeiClasses {
  asOf: string
  /** The limit of `shared` in this answer, the configured one, and the most IMEIs a limit may match. */
  limit: number
  configured: number
  most: number
  /** Null where no list is connected yet. */
  classes: { class: ImeiClass; imeis: number | null }[]
  limits: { limit: number; imeis: number }[]
  /** Left out: no handset could carry them. They are on Data quality (ADR-020). */
  notHandsets: number
}

export interface ImeiClassRow {
  imei: string
  brand: string | null
  model: string | null
  deviceType: string | null
  sims: number
  lastChange: string | null
}

export interface ImeiClassList {
  asOf: string
  rows: ImeiClassRow[]
  total: number
  page: number
  pageSize: number
  masked: boolean
}

export function useImeiClasses(limit: MaybeRefOrGetter<number | null>, enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: computed(() => ['imei-classes', toValue(limit)]),
    queryFn: ({ signal }) => api.get<ImeiClasses>('/api/v1/risk/imei-classes', { limit: toValue(limit) ?? undefined }, signal),
    enabled: computed(() => toValue(enabled)),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
  })
}

export interface ImeiClassRequest {
  class: ImeiClass
  limit: number | null
  page?: number
  pageSize?: number
}

/** A page of one class. POSTed, as every list of identifiers is, and audited with its class and limit. */
export function useImeiClassList(request: MaybeRefOrGetter<ImeiClassRequest>, enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: computed(() => ['imei-classes', 'list', toValue(request)]),
    queryFn: ({ signal }) => api.post<ImeiClassList>('/api/v1/risk/imei-classes/list', toValue(request), signal),
    enabled: computed(() => toValue(enabled)),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
  })
}
