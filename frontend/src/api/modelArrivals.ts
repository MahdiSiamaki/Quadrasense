import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed, type MaybeRefOrGetter, toValue } from 'vue'
import { api } from './client'
import { formatFull, isolated } from '@/lib/format'
import { i18n } from '@/i18n'
import { serviceText } from '@/i18n/service'

/*
  New models and network age. Mirrors Sqm.Contracts.Devices (ModelArrivalContracts).

  A model's first appearance is the first daily file that named one of its handsets; models the
  initial dump listed were seen before the data starts and are never "new". Network age is days
  since first seen in this data - never an age of the handset, and a lower bound for the dump.
*/

export interface ModelArrivalStatus {
  ready: boolean
  notReady: string | null
  notReadyCode?: string | null
  daysWritten?: number | null
  daysInLog?: number | null
  dataThrough: string | null
  /** The first daily file: anything in the initial dump was seen before it. */
  dataStart: string
}

/** Read status values from the same delivery as its explanation, never from the visible page. */
export function modelReadiness(status: ModelArrivalStatus) {
  if (!status.notReady || i18n.global.locale.value === 'en') return status.notReady
  if (status.notReadyCode === 'models.notDeployed') return i18n.global.t('service.modelsNotDeployed')
  if (status.notReadyCode === 'models.writing' && status.daysWritten != null && status.daysInLog != null)
    return i18n.global.t('phrases.modelsWriting', {
      written: formatFull(status.daysWritten), total: formatFull(status.daysInLog), command: isolated('Sqm.Ingestion --refresh-tac-days'),
    })
  return serviceText(status.notReady)
}

export interface NewModel {
  tac: string
  brand: string | null
  model: string | null
  deviceType: string | null
  firstSeen: string
  networkAgeDays: number | null
  daysSeen: number
  firstDayImeis: number
  /** Handsets now, estimated, from the latest delivery. */
  handsets: number | null
  sims: number | null
  /** So many handsets on so few SIMs that they are a few devices changing their IMEI (IM-05). */
  fewSims: boolean
}

export interface NewModelsResponse {
  rows: NewModel[]
  total: number
  page: number
  pageSize: number
  from: string
  to: string
  dataThrough: string | null
  /** How many models like that this answer leaves out; 0 when they were asked for. */
  fewSimsLeftOut: number
}

export interface NewModelsQuery {
  from?: string
  to?: string
  brand?: string
  deviceType?: string
  knownOnly?: boolean
  /** Show the models held by a handful of SIMs too. */
  fewSims?: boolean
  page?: number
  pageSize?: number
}

export interface ModelArrivals {
  grain: 'month' | 'week'
  periods: { periodStart: string; models: number; knownModels: number }[]
  dataStart: string
}

export interface ModelNetworkAge {
  tac: string
  inDump: boolean
  firstSeen: string | null
  networkAgeDays: number | null
  /** The model was in the initial dump: its network age is at least this. */
  atLeast: boolean
  daysSeen: number
  dataThrough: string | null
}

export function useModelArrivalStatus(options: { enabled?: MaybeRefOrGetter<boolean> } = {}) {
  return useQuery({
    queryKey: ['model-arrivals', 'status'],
    queryFn: ({ signal }) => api.get<ModelArrivalStatus>('/api/v1/devices/arrivals/status', undefined, signal),
    staleTime: 60_000,
    enabled: computed(() => toValue(options.enabled ?? true)),
  })
}

export function useNewModels(query: MaybeRefOrGetter<NewModelsQuery>, enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: computed(() => ['model-arrivals', 'list', toValue(query)]),
    queryFn: ({ signal }) => api.get<NewModelsResponse>('/api/v1/devices/new-models', { ...toValue(query) }, signal),
    enabled: computed(() => toValue(enabled)),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
  })
}

export function useModelArrivals(grain: MaybeRefOrGetter<'month' | 'week'>, enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: computed(() => ['model-arrivals', 'periods', toValue(grain)]),
    queryFn: ({ signal }) => api.get<ModelArrivals>('/api/v1/devices/arrivals', { grain: toValue(grain) }, signal),
    enabled: computed(() => toValue(enabled)),
    staleTime: 5 * 60_000,
  })
}

export function useModelNetworkAge(
  tac: MaybeRefOrGetter<string | null>,
  options: { enabled?: MaybeRefOrGetter<boolean> } = {},
) {
  return useQuery({
    queryKey: computed(() => ['model-arrivals', 'age', toValue(tac)]),
    queryFn: ({ signal }) => api.get<ModelNetworkAge>(`/api/v1/devices/${toValue(tac)}/network-age`, undefined, signal),
    enabled: computed(() => toValue(options.enabled ?? true) && /^\d{8}$/.test(toValue(tac) ?? '')),
    staleTime: 5 * 60_000,
    retry: false,
  })
}

/** "47 days", or "at least 244 days" for anything first seen in the initial dump. */
export function networkAgeText(days: number | null, atLeast: boolean): string {
  if (days === null) return i18n.global.t('duration.unknown')
  return i18n.global.t(atLeast ? 'duration.atLeastDays' : 'duration.days', { n: formatFull(days) }, days)
}
