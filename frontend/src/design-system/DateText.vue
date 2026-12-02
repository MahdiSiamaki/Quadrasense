<script setup lang="ts">
import { computed } from 'vue'
import {
  formatDate,
  formatDateRange,
  formatDateTime,
  formatDateTimeBoth,
  formatDayMonth,
  formatDayRun,
  formatRelative,
  formatTime,
  gregorianOf,
  gregorianTitle,
} from '@/lib/format'
import { useReportMode } from '@/lib/report-mode'

/**
 * A date as a person reads it, with what its hover adds.
 *
 * In Persian a date is Jalali and the Gregorian one is its title (the owner, 2026-12-02), because the files, the
 * business days and every neighbouring system are Gregorian. "2 hours ago" carries the moment it stands for, in
 * either language. Having one component do it is what makes it true everywhere; `tests/unit/lib/dateText.spec.ts`
 * fails on a page that writes a date of its own.
 *
 * In an export - an image, a printout - nothing can be hovered: the Gregorian date is written beside the Jalali one,
 * and "2 hours ago", which stops being true, is the moment itself.
 *
 * The text is isolated (`dir="auto"`), so a Jalali date keeps its order inside an English sentence, and an English
 * one inside a Persian sentence.
 */
const props = withDefaults(
  defineProps<{
    /** A business date, or a timestamp; nothing when there is none. */
    value: string | null | undefined
    /** The last day of a window that starts at `value`. The same day again is that one day. */
    to?: string | null
    /**
     * `date`: a business day, no time of day. `short`: a business day whose year is said elsewhere. `datetime`: a
     * moment. `time`: its time of day, where the day is already said. `relative`: how long ago it was.
     */
    as?: 'date' | 'short' | 'datetime' | 'time' | 'relative'
    /** The words for no date. Left out, it is the dash every page writes, or "never" for a relative one. */
    empty?: string
  }>(),
  { to: undefined, as: 'date', empty: undefined },
)

const report = useReportMode()

const iso = computed(() => props.value ?? null)
const isWindow = computed(() => props.to !== undefined && props.to !== iso.value)
const form = computed(() => (report && props.as === 'relative' ? 'datetime' : props.as))

const shown = computed(() => {
  const value = iso.value
  if (!value && props.empty !== undefined) return props.empty
  if (isWindow.value) {
    return form.value === 'short' && value && props.to ? formatDayRun(value, props.to) : formatDateRange(value, props.to ?? null)
  }
  if (form.value === 'relative') return formatRelative(value)
  if (form.value === 'datetime') return formatDateTime(value)
  if (form.value === 'time') return value ? formatTime(value) : '—'
  if (form.value === 'short') return value ? formatDayMonth(value) : '—'
  return formatDate(value)
})

const gregorian = computed(() => ({
  to: isWindow.value ? props.to : undefined,
  as: form.value === 'datetime' ? ('moment' as const) : ('day' as const),
}))

/** The Gregorian date written beside the Jalali one. Unbroken: at a line's end it would part at its hyphens, "2026-" and "10-01". */
const beside = computed(() => (report ? gregorianOf(iso.value, gregorian.value) : ''))

const title = computed(() => {
  if (report || !iso.value) return undefined
  // How long ago, or a time of day alone, leaves out the date itself: the hover says the whole moment.
  if (form.value === 'relative' || form.value === 'time') return formatDateTimeBoth(iso.value)
  return gregorianTitle(iso.value, gregorian.value) || undefined
})

/** A window, and a date that is not there, are not one date: plain text for those. */
const isTime = computed(() => iso.value !== null && !isWindow.value)
const machine = computed(() => (form.value === 'date' || form.value === 'short' ? iso.value?.slice(0, 10) : iso.value))
</script>

<template>
  <component :is="isTime ? 'time' : 'span'" dir="auto" :datetime="isTime ? machine : undefined" :title="title">{{ shown }}<template v-if="beside"> (<bdi class="whitespace-nowrap">{{ beside }}</bdi>)</template></component>
</template>
