import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, type MaybeRefOrGetter, toValue } from 'vue'
import type { KpiMetric } from '@/features/dashboard/widgets/overview/kpiMetrics'
import type { DashboardLens } from '@/features/dashboard/types/definition'
import { api } from './client'

/*
  "Tell me when…" (NF-14): one figure of a dashboard, one limit, one person. Checked once after each daily file, on the marts
  the dashboard reads, and told in the bell when the figure passes the limit: once each time it does, not every day it stays there. A filter is a maker, a type, a model or a segment - never an identifier.
*/
export type AlertRule = 'above' | 'below' | 'moves'

export interface FigureAlert {
  id: number
  metric: KpiMetric
  filter: Pick<DashboardLens, 'vendor' | 'deviceType' | 'operatingSystem' | 'tac' | 'segment' | 'includeUnknownDevice'>
  rule: AlertRule
  /** In the figure's own unit; for `moves`, a percentage between one file and the next. */
  value: number
  /** The figure after the newest file. */
  now: number | null
  /** The last time it was told. */
  told: { day: string; figure: number } | null
}
export interface FigureAlerts {
  alerts: FigureAlert[]
  /** How many one person may have. */
  most: number
}
export type NewAlert = Pick<FigureAlert, 'metric' | 'filter' | 'rule' | 'value'>

const ROOT = '/api/v1/alerts'
const KEY = ['alerts'] as const

export function useFigureAlerts(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: KEY,
    queryFn: ({ signal }) => api.get<FigureAlerts>(ROOT, undefined, signal),
    enabled: computed(() => toValue(enabled)),
    staleTime: 30_000,
  })
}

function useAlertChange<T>(send: (input: T) => Promise<unknown>) {
  const client = useQueryClient()
  return useMutation({ mutationFn: send, onSuccess: () => client.invalidateQueries({ queryKey: KEY }) })
}
export const useAddAlert = () => useAlertChange((alert: NewAlert) => api.post<FigureAlert>(ROOT, alert))
export const useChangeAlert = () => useAlertChange(({ id, ...body }: Pick<FigureAlert, 'id' | 'rule' | 'value'>) => api.put<FigureAlert>(`${ROOT}/${id}`, body))
export const useRemoveAlert = () => useAlertChange((id: number) => api.delete<void>(`${ROOT}/${id}`))
