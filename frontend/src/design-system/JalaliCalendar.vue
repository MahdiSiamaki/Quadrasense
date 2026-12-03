<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { gregorianTitle } from '@/lib/format'
import {
  addDays,
  addMonths,
  dayInWords,
  fromJalali,
  monthLength,
  monthNames,
  monthWeeks,
  persianNumber,
  toJalali,
  today,
  weekdayOf,
  weekdays,
} from '@/lib/jalali'

/**
 * A month of the Jalali calendar to pick a day from: what `DateField` opens in Persian.
 *
 * It reads from the right wherever it stands, and its week starts on Saturday. A day's Gregorian date is its hover, as
 * every date's is.
 *
 * The keyboard is the WAI-ARIA grid's, the way the eye moves: the days are one Tab stop; the left arrow goes to the next
 * day and the down arrow to the next week, Home and End to the ends of the week, Page Down and Page Up to the next and
 * the previous month, with Shift by a year. None of them goes past the days allowed.
 */
const props = defineProps<{
  /** The day chosen, "2026-10-06", or nothing. */
  value: string
  min?: string
  max?: string
  /** A day must be chosen, so there is nothing to clear. */
  required?: boolean
}>()

const emit = defineEmits<{
  /** The day picked, or nothing when it was cleared. */
  choose: [day: string]
}>()

const { t } = useI18n()

const MONTHS = monthNames()
const WEEK = weekdays()
const now = today()

/** A day of those allowed: this one, or the nearest to it. */
function within(day: string): string {
  if (props.min && day < props.min) return props.min
  if (props.max && day > props.max) return props.max
  return day
}

const allowed = (day: string): boolean => within(day) === day

/** The day the keyboard is on. The month it is in is the one shown. */
const cursor = ref(within(props.value || now))
const shown = computed(() => toJalali(cursor.value))
const weeks = computed(() => monthWeeks(shown.value.year, shown.value.month))
const name = computed(() => `${MONTHS[shown.value.month - 1]} ${persianNumber(shown.value.year)}`)

/** The years on offer: those allowed, or the last ten. */
const years = computed(() => {
  const first = props.min ? toJalali(props.min).year : Math.min(shown.value.year, toJalali(now).year - 10)
  const last = props.max ? toJalali(props.max).year : Math.max(shown.value.year, toJalali(now).year)
  return Array.from({ length: last - first + 1 }, (_, i) => first + i)
})

function anyAllowed(year: number, month: number): boolean {
  const first = fromJalali({ year, month, day: 1 })
  if (!first) return false
  return !(props.min && addDays(first, monthLength(year, month) - 1) < props.min) && !(props.max && first > props.max)
}

const beside = (months: number): boolean => {
  const { year, month } = toJalali(addMonths(cursor.value, months))
  return anyAllowed(year, month)
}

function move(months: number) {
  cursor.value = within(addMonths(cursor.value, months))
}

const chosen = (event: Event): number => Number((event.target as HTMLSelectElement).value)

const grid = ref<HTMLTableElement | null>(null)

function focus() {
  grid.value?.querySelector<HTMLButtonElement>(`[data-day="${cursor.value}"]`)?.focus({ preventScroll: true })
}

async function onKeydown(event: KeyboardEvent) {
  // Alt+Arrow is the browser's Back and Forward; Ctrl and Meta combinations are not ours either.
  if (event.altKey || event.ctrlKey || event.metaKey) return
  const day = cursor.value
  let next: string
  switch (event.key) {
    case 'ArrowLeft':
      next = addDays(day, 1)
      break
    case 'ArrowRight':
      next = addDays(day, -1)
      break
    case 'ArrowDown':
      next = addDays(day, 7)
      break
    case 'ArrowUp':
      next = addDays(day, -7)
      break
    case 'Home':
      next = addDays(day, -weekdayOf(day))
      break
    case 'End':
      next = addDays(day, 6 - weekdayOf(day))
      break
    case 'PageDown':
      next = addMonths(day, event.shiftKey ? 12 : 1)
      break
    case 'PageUp':
      next = addMonths(day, event.shiftKey ? -12 : -1)
      break
    default:
      return
  }
  event.preventDefault()
  cursor.value = within(next)
  await nextTick()
  focus()
}

defineExpose({ focus })
</script>

<template>
  <div dir="rtl">
    <div class="flex items-center gap-1 rounded-[var(--radius-md)] bg-[var(--c-surface-sunken)] p-1">
      <!-- The arrows point where the month they go to is: the earlier ones are on the right. -->
      <button
        type="button"
        class="grid size-6 shrink-0 place-items-center rounded-[var(--radius-sm)] bg-[var(--c-surface)] text-[var(--c-text-secondary)] enabled:hover:text-[var(--c-text)] disabled:opacity-40"
        :aria-label="t('dateField.previousMonth')"
        :title="t('dateField.previousMonth')"
        :disabled="!beside(-1)"
        @click="move(-1)"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="m9 6 6 6-6 6" />
        </svg>
      </button>

      <div class="flex flex-1 justify-center gap-1">
        <select
          class="rounded-[var(--radius-sm)] bg-[var(--c-surface-sunken)] px-1 text-xs font-medium"
          :aria-label="t('dateField.month')"
          :value="shown.month"
          @change="move(chosen($event) - shown.month)"
        >
          <option v-for="(month, i) in MONTHS" :key="month" :value="i + 1" :disabled="!anyAllowed(shown.year, i + 1)">{{ month }}</option>
        </select>
        <select
          class="rounded-[var(--radius-sm)] bg-[var(--c-surface-sunken)] px-1 text-xs font-medium"
          :aria-label="t('dateField.year')"
          :value="shown.year"
          @change="move((chosen($event) - shown.year) * 12)"
        >
          <option v-for="year in years" :key="year" :value="year">{{ persianNumber(year) }}</option>
        </select>
      </div>

      <button
        type="button"
        class="grid size-6 shrink-0 place-items-center rounded-[var(--radius-sm)] bg-[var(--c-surface)] text-[var(--c-text-secondary)] enabled:hover:text-[var(--c-text)] disabled:opacity-40"
        :aria-label="t('dateField.nextMonth')"
        :title="t('dateField.nextMonth')"
        :disabled="!beside(1)"
        @click="move(1)"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="m15 6-6 6 6 6" />
        </svg>
      </button>
    </div>

    <!-- The month is said aloud when it changes; the selects alone change in silence. -->
    <p class="sr-only" aria-live="polite">{{ name }}</p>

    <table ref="grid" role="grid" class="mx-auto mt-2" :aria-label="name" @keydown="onKeydown">
      <thead>
        <tr>
          <th v-for="day in WEEK" :key="day.name" scope="col" :abbr="day.name" class="pb-1 text-center text-2xs font-medium text-[var(--c-text-muted)]">{{ day.letter }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(week, i) in weeks" :key="i">
          <td v-for="(day, column) in week" :key="column" class="p-0" :role="day ? 'gridcell' : undefined" :aria-selected="day ? day === value : undefined">
            <button
              v-if="day"
              type="button"
              class="grid size-8 place-items-center rounded-[var(--radius-md)] text-xs focus-visible:outline-offset-1 disabled:cursor-not-allowed disabled:opacity-40 max-sm:size-9"
              :class="
                day === value
                  ? 'bg-[var(--c-accent)] font-semibold text-[var(--c-accent-text)]'
                  : ['enabled:hover:bg-[var(--c-surface-hover)]', day === now ? 'font-semibold text-[var(--c-accent)]' : '']
              "
              :data-day="day"
              :tabindex="day === cursor ? 0 : -1"
              :disabled="!allowed(day)"
              :aria-current="day === now ? 'date' : undefined"
              :aria-label="dayInWords(day)"
              :title="gregorianTitle(day)"
              @click="emit('choose', day)"
            >
              {{ persianNumber(toJalali(day).day) }}
            </button>
          </td>
        </tr>
      </tbody>
    </table>

    <div class="mt-2 flex items-center justify-between border-t pt-2">
      <button
        type="button"
        class="rounded-[var(--radius-md)] px-2 py-1 text-xs font-medium text-[var(--c-accent)] enabled:hover:bg-[var(--c-surface-hover)] disabled:opacity-40"
        :disabled="!allowed(now)"
        @click="emit('choose', now)"
      >
        {{ t('dateField.today') }}
      </button>
      <button
        v-if="!required"
        type="button"
        class="rounded-[var(--radius-md)] px-2 py-1 text-xs font-medium text-[var(--c-text-secondary)] enabled:hover:bg-[var(--c-surface-hover)] disabled:opacity-40"
        :disabled="!value"
        @click="emit('choose', '')"
      >
        {{ t('dateField.clear') }}
      </button>
    </div>
  </div>
</template>
