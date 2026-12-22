import { addDays } from '@/lib/calendars'
import { reactive, type InjectionKey } from 'vue'

export type Preset = '7' | '30' | '90' | 'custom'
export const deviceVisit: InjectionKey<ReturnType<typeof newVisit>> = Symbol('device visit')
export const pageSize = 50

export function newVisit() {
  return reactive({
    modelAddress: {} as Record<string, string>,
    catalogue: {} as Record<string, string>,
    models: {
      grain: 'month' as 'month' | 'week',
      preset: '30' as Preset, from: '', to: '', brand: '', deviceType: '', knownOnly: true, fewSims: false, page: 1,
    },
  })
}

export function throughDay(through: string | null, days: number) {
  if (!through) return { from: undefined, to: undefined }
  return { from: addDays(through, 1 - days), to: through }
}
