import { computed, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { today } from '@/lib/calendars'
import { formatFull } from '@/lib/format'
import type { PeriodSelection, ReadyPeriod } from '@/lib/periods'
import { calendarRange, resolveRange, type Period } from './archive'

function clock(instant: Date) {
  return [instant.getHours(), instant.getMinutes()].map(n => String(n).padStart(2, '0')).join(':')
}

// A saved custom range has an exclusive upper bound. Rolling periods instead
// end at the instant of the request and must keep rolling after a refresh.
export function selectionOf(period: Period, now = Date.now()): PeriodSelection {
  const range = resolveRange(period, now)
  const first = new Date(range.from)
  const last = new Date(Date.parse(range.to) - (period.minutes === 0 ? 60_000 : 0))
  return {
    preset: period.minutes ? String(period.minutes) : '',
    from: today(first), start: clock(first), to: today(last), end: clock(last),
  }
}

export function asPeriod(value: PeriodSelection, currentOnly: boolean): Period | null {
  if (value.preset) return { minutes: Number(value.preset), currentOnly }
  const range = calendarRange(value.from, value.start!, value.to, value.end!)
  return range ? { ...range, minutes: 0, currentOnly } : null
}

export function useArchivePeriod(period: Ref<Period>, all = false) {
  const { t } = useI18n()
  const selection = computed({
    get: () => selectionOf(period.value),
    set: (value: PeriodSelection) => {
      const next = asPeriod(value, period.value.currentOnly)
      if (next) period.value = next
    },
  })
  function label(minutes: number) {
    if (minutes === -1) return t('archive.all')
    if (minutes === 60) return t('dateField.lastHour')
    if (minutes < 60) return t('dateField.lastMinutes', { n: formatFull(minutes) })
    if (minutes <= 1440) return t('dateField.lastHours', { n: formatFull(minutes / 60) })
    return t('logs.recent', { n: formatFull(minutes / 1440) })
  }
  const presets = computed<ReadyPeriod[]>(() => {
    const durations = [5, 15, 30, 60, 360, 1440, 10080, 43200, 129600]
    if (all) durations.push(-1)
    return durations.map(minutes => ({
      id: String(minutes), label: label(minutes),
      resolve: () => selectionOf({ minutes, currentOnly: period.value.currentOnly }),
    }))
  })
  return { selection, presets }
}
