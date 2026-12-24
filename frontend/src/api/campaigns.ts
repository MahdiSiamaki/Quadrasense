import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, type MaybeRefOrGetter, toValue } from 'vue'
import { api } from './client'
import type { ExportSubject } from './identifierExports'

/*
  What a campaign changed (NF-11), and the numbers no campaign may call.

  A tenth of a list is held back at random before the file is made. Both groups come from the same list, so what differs
  between them 30 and 90 days later is what the contact did. Counts only: which number was in which group stays on the
  server, and is deleted after 120 days.
*/

export type CampaignMeasure = 'lte' | 'sim' | 'both' | 'changed' | 'newer'
/** `few`: the range is so wide that a difference worth having could hide in it. */
export type CampaignVerdict = 'more' | 'less' | 'none' | 'few'

export interface CampaignResult {
  measure: CampaignMeasure
  /** Percent of each group. */
  contacted: number
  held: number
  /** In points, with the range that holds the true difference 95 times out of 100. */
  difference: number
  low: number
  high: number
  verdict: CampaignVerdict
}

export interface CampaignLook {
  days: number
  day: string
  /** Null until the data reaches that day. The first result is the one the campaign was for. */
  results: CampaignResult[] | null
}

export interface Campaign {
  id: number
  subject: Extract<ExportSubject, { source: 'campaign' }>
  purpose: string
  requestedBy: string
  approvedBy: string
  /** The day the file was first downloaded. */
  startedAt: string
  contacted: number
  heldBack: number
  /** Numbers of the list left out because they are on the do-not-contact list. */
  leftOut: number
  /** The smallest difference, in points, that could be told from chance with this many held back. */
  least: number | null
  looks: CampaignLook[]
}

/** One lot of numbers added together. The numbers themselves are never sent back. */
export interface DoNotContactLot {
  id: number
  day: string
  count: number
  why: string
  by: string
}
export interface DoNotContactList {
  total: number
  lots: DoNotContactLot[]
}
export interface DoNotContactAnswer {
  on: boolean
  since: string | null
  why: string | null
}

const KEY = ['campaigns']
const URL = '/api/v1/campaigns'

export function useCampaigns() {
  return useQuery({ queryKey: KEY, queryFn: ({ signal }) => api.get<Campaign[]>(URL, undefined, signal), staleTime: 60_000 })
}

export function useCampaign(id: MaybeRefOrGetter<number>) {
  return useQuery({
    queryKey: computed(() => [...KEY, toValue(id)]),
    queryFn: ({ signal }) => api.get<Campaign>(`${URL}/${toValue(id)}`, undefined, signal),
    staleTime: 60_000,
  })
}

export function useDoNotContact(enabled: MaybeRefOrGetter<boolean>) {
  return useQuery({
    queryKey: [...KEY, 'do-not-contact'],
    queryFn: ({ signal }) => api.get<DoNotContactList>(`${URL}/do-not-contact`, undefined, signal),
    enabled: computed(() => toValue(enabled)),
    staleTime: 60_000,
  })
}

export function useAddDoNotContact() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (request: { numbers: string[]; why: string }) => api.post<DoNotContactList>(`${URL}/do-not-contact`, request),
    onSuccess: (list) => client.setQueryData([...KEY, 'do-not-contact'], list),
  })
}

/** Whether one number is on the list. Audited like every other lookup of a number. */
export function useCheckDoNotContact() {
  return useMutation({ mutationFn: (number: string) => api.post<DoNotContactAnswer>(`${URL}/do-not-contact/check`, { number }) })
}

export function useRemoveDoNotContact() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (number: string) => api.post<void>(`${URL}/do-not-contact/remove`, { number }),
    onSuccess: () => client.invalidateQueries({ queryKey: [...KEY, 'do-not-contact'] }),
  })
}

/** What share of a list is held back, and how small a difference the two groups can then show. */
export const HELD_BACK = 0.1
export function leastDifference(rows: number): number {
  const [held, contacted] = [rows * HELD_BACK, rows * (1 - HELD_BACK)]
  // About 8 in 100 change by themselves in a month; 80% power at the 95% level.
  return 2.8 * Math.sqrt(0.08 * 0.92 * (1 / held + 1 / contacted)) * 100
}
