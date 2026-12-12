import type { Ref } from 'vue'
import { computed } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { api } from '@/api/client'
import type { Recording } from './archive'

export interface Capacity { totalBytes: number; availableBytes: number }
export interface Volume { role: string; drive: string | null; format: string | null; space: Capacity | null }
export interface Sample {
  at: string
  cpuPercent: number | null
  workingSet: number
  managedBytes: number
  threads: number
  memoryScope: string
  memory: Capacity | null
}
export interface Snapshot {
  recording?: Recording
  archive?: { kind: 'events' | 'samples'; bytes: number; firstAt: string | null; lastAt: string | null }[]
  at: string
  runtime: {
    os: string; osArchitecture: string; architecture: string; processors: number; runtime: string
    aspNet: string | null; sdk: string | null; target: string | null; cSharp: string | null
    targetCSharp: string | null; build: string | null; serverGc: boolean; gcBudget: number
    startedAt: string; workerInProcess: boolean
  }
  volumes: Volume[]
  databases: {
    engine: string; status: string; elapsedMs: number
    info: { name: string; version: string; sizeBytes: number; tableCount: number } | null
  }[]
  history: Sample[]
}
export interface OperationalEvent {
  id: string; at: string; kind: 'service' | 'http'; source: string; level: string
  method: string | null; status: number | null; elapsedMs: number | null
  requestId: string | null; correlationId: string | null; eventCode: number | null; exceptionType: string | null
}

export function useMonitor<T>(endpoint: 'events' | 'snapshot', interval: Ref<string>) {
  return useQuery({
    queryKey: ['monitoring', endpoint],
    queryFn: ({ signal }) => api.get<T>('/api/v1/monitoring/' + endpoint, undefined, signal),
    refetchInterval: computed(() => Number(interval.value) * 1000 || false),
    refetchOnWindowFocus: computed(() => interval.value !== '0'),
    staleTime: 5000,
    gcTime: 0,
    retry: false,
  })
}

export const percent = (space: Capacity) => 100 * (1 - space.availableBytes / space.totalBytes)

export function severity(value: number | null) {
  return value == null ? 'unknown' : value >= 95 ? 'critical' : value >= 85 ? 'warning' : 'normal'
}

export function health(snapshot: Snapshot) {
  const last = snapshot.history.at(-1)
  const capacities = [last?.memory, ...snapshot.volumes.map(v => v.space)]
  const levels = capacities.map(c => severity(c ? percent(c) : null))
  if (levels.includes('critical')) return 'critical'
  if (levels.includes('warning')) return 'warning'
  return snapshot.databases.some(db => !db.info) || levels.includes('unknown') ? 'partial' : 'normal'
}

export function stats(values: (number | null)[]) {
  const valid = values.filter((x): x is number => x !== null && Number.isFinite(x)).sort((a, b) => a - b)
  return valid.length ? {
    min: valid[0]!, max: valid.at(-1)!, mean: valid.reduce((a, b) => a + b, 0) / valid.length,
    p95: valid[Math.ceil(valid.length * 0.95) - 1]!,
  } : null
}
