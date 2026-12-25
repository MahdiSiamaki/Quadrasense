import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, type MaybeRefOrGetter, toValue } from 'vue'
import { api } from './client'
import type { IdentifierKind } from './identifierExports'

/*
  Official extracts (NF-28): the whole record of one identifier, on a numbered page somebody signs. Mirrors
  Sqm.Contracts.Extracts.

  An extract is stored as it was issued and never made again from newer data: what was handed over in March must still say in
  May what it said in March. Its number is in the address; the identifier is not.
*/

export const EXTRACT_PURPOSES = ['complaint', 'legal', 'internal'] as const
export type ExtractPurpose = (typeof EXTRACT_PURPOSES)[number]

export interface ExtractListed {
  id: number
  kind: IdentifierKind
  value: string
  purpose: ExtractPurpose
  /** The letter or complaint it answers. */
  reference: string
  /** Who asked for it, outside this system. */
  askedBy: string
  issuedBy: string
  issuedAt: string
}

export interface ExtractRow {
  msisdn: string
  imsi: string
  imei: string
  brand: string | null
  model: string | null
  /** Null: held since before the daily files began. */
  from: string | null
  /** Null: still held on the last day of the data. */
  to: string | null
}

export interface Extract extends ExtractListed {
  dataFrom: string
  dataThrough: string
  numbers: number
  sims: number
  handsets: number
  rows: ExtractRow[]
}

const KEY = ['extracts'] as const
const URL = '/api/v1/extracts'

export function useExtracts(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({ queryKey: KEY, queryFn: ({ signal }) => api.get<{ extracts: ExtractListed[] }>(URL, undefined, signal), enabled: computed(() => toValue(enabled)) })
}

export function useExtract(id: MaybeRefOrGetter<number>) {
  return useQuery({
    queryKey: computed(() => [...KEY, toValue(id)] as const),
    queryFn: ({ signal }) => api.get<Extract>(`${URL}/${toValue(id)}`, undefined, signal),
    staleTime: Infinity, // It never changes.
  })
}

export function useIssueExtract() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (request: Pick<ExtractListed, 'kind' | 'value' | 'purpose' | 'reference' | 'askedBy'>) => api.post<Extract>(URL, request),
    onSuccess: () => client.invalidateQueries({ queryKey: KEY }),
  })
}

/** The number printed on it. An identifier: Latin digits in both languages. */
export const extractNumber = (id: number) => `E-${id}`
