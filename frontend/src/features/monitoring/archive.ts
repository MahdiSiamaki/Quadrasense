import { computed, type Ref } from 'vue'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { api } from '@/api/client'
import type { OperationalEvent } from './monitor'

export interface Period { minutes: number; from?: string; to?: string; currentOnly: boolean }
export interface ArchiveRange { from: string; to: string; currentOnly: boolean }
export interface Recording {
  instance: string; pending: number; dropped: number; retrying: boolean; lastCommit: string | null
}
export interface MetricPoint { at: string; min: number; mean: number; max: number; count: number }
export interface MetricResult {
  summary: {
    count: number; instances: number; min: number | null; mean: number | null; max: number | null
    previousMean: number | null; p95: number | null; firstAt: string | null; lastAt: string | null
  }
  bucketSeconds: number
  points: MetricPoint[]
}
export interface EventResult {
  items: OperationalEvent[]
  sources: { source: string; count: number; errors: number }[]
  methods: string[]
  codes: number[]
  summary: { total: number; errors: number; slowCount: number; p95: number | null }
}

export function recent(minutes: number): Period {
  return { minutes, currentOnly: false }
}

// A wider window barely moves in fifteen seconds, and reading it again costs the database each time.
export function refreshes(period: Period) {
  return period.minutes > 0 && period.minutes <= 1440
}

// Keep time proportional. Missing buckets break the line instead of fabricating
// a drop to zero or connecting observations on either side of an outage.
// Beside the average goes the reading worth a warning: the lowest for free space, the highest for the rest.
export function plotBuckets(series: Pick<MetricResult, 'points' | 'bucketSeconds'>, range: ArchiveRange, low = false) {
  const start = Date.parse(range.from)
  const step = series.bucketSeconds * 1000
  const count = Math.ceil((Date.parse(range.to) - start) / step)
  const observed = new Map(series.points.map(p => [Date.parse(p.at), p]))
  return Array.from({ length: count }, (_, index) => {
    const time = start + step * index
    const reading = observed.get(time)
    return { at: new Date(time).toISOString(), mean: reading?.mean ?? null, extreme: (low ? reading?.min : reading?.max) ?? null }
  })
}

// Include the last minute, with both boundaries interpreted in the reader's time zone.
export function calendarRange(start: string, startTime: string, end: string, endTime: string) {
  const from = Date.parse(start + 'T' + startTime + ':00')
  const last = Date.parse(end + 'T' + endTime + ':00')
  if (!Number.isFinite(from) || !Number.isFinite(last) || last < from) return null
  return { from: new Date(from).toISOString(), to: new Date(last + 60_000).toISOString() }
}

export function resolveRange(period: Period, now: number): ArchiveRange {
  const { currentOnly, minutes } = period
  if (minutes === -1) return { from: '1900-01-01T00:00:00Z', to: new Date(now).toISOString(), currentOnly }
  if (minutes === 0 && period.from && period.to) return { from: period.from, to: period.to, currentOnly }
  return { from: new Date(now - minutes * 60_000).toISOString(), to: new Date(now).toISOString(), currentOnly }
}

export function useArchive<T>(endpoint: 'events/search' | 'history', period: Ref<Period>,
  fields: Ref<object>, interval: Ref<string>, pinned?: Ref<ArchiveRange | undefined>) {
  const key = computed(() => ['monitor-archive', endpoint, period.value, fields.value, pinned?.value] as const)
  return useQuery({
    queryKey: key,
    placeholderData: keepPreviousData,
    queryFn: async ({ signal, queryKey }) => {
      const request = { ...queryKey[3], range: queryKey[4] ?? resolveRange(queryKey[2], Date.now()) }
      const payload = await api.post<{ result: T; recording: Recording }>('/api/v1/monitoring/' + endpoint, request, signal)
      return { ...payload, request }
    },
    refetchInterval: computed(() => !pinned?.value && refreshes(period.value) ? Number(interval.value) * 1000 || false : false),
    refetchOnWindowFocus: false,
    gcTime: 0,
    retry: false,
  })
}
