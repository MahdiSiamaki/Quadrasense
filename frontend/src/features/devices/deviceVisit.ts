import { reactive, type InjectionKey } from 'vue'

export type Preset = '7' | '30' | '90' | 'custom'
export const deviceVisit: InjectionKey<ReturnType<typeof newVisit>> = Symbol('device visit')
export const pageSize = 50

export function newVisit() {
  return reactive({
    catalogue: {} as Record<string, string>,
    models: {
      grain: 'month' as 'month' | 'week',
      preset: '30' as Preset, from: '', to: '', brand: '', deviceType: '', knownOnly: true, page: 1,
    },
  })
}

export function throughDay(through: string | null, days: number) {
  if (!through) return { from: undefined, to: undefined }
  const first = new Date(through + 'T00:00:00Z')
  first.setUTCDate(first.getUTCDate() - days + 1)
  return { from: first.toISOString().slice(0, 10), to: through }
}
