import { shallowReactive, watch, type MaybeRefOrGetter } from 'vue'
import { useSegments } from '@/api/catalogue'
import { i18n } from '@/i18n'

/*
  A dashboard's address and its saved view hold a segment's number; a person reads its name. The names are kept here once
  read, so that a chip, an export's note and an alert say the same, wherever they are written.
*/
const names = shallowReactive(new Map<string, string>())

export function useSegmentNames(enabled: MaybeRefOrGetter<boolean> = true) {
  const segments = useSegments(enabled)
  watch(segments.data, (list) => list?.forEach((one) => names.set(String(one.id), one.name)), { immediate: true })
  return segments
}

export const segmentName = (id: string) => names.get(id) ?? i18n.global.t('dashboard.lens.segmentNumber', { id })
