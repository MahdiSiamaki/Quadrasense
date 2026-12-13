<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { addDays, addMonths, TODAY, weeksOf, type Calendar } from '../calendars'
import { l } from '../useStage'
import Icon from './Icon.vue'

/**
 * Proposal 4: one calendar for both languages. The calendar's own rules come in as `calendar`; nothing here asks which
 * it is. The heading opens the months, and the months' heading the years, in the panel itself - never a browser's list
 * over it. Arrows move by the eye (the left arrow is the next day in Persian), Page Up and Down by a month, with Shift
 * by a year, Home and End to the ends of the week, and Enter or Space chooses.
 */
const props = withDefaults(
  defineProps<{ calendar: Calendar; from?: string | null; to?: string | null; preview?: string | null; min?: string; max?: string; months?: 1 | 2 }>(),
  { from: null, to: null, preview: null, min: undefined, max: undefined, months: 1 },
)
const emit = defineEmits<{ pick: [day: string]; point: [day: string | null] }>()
const { t } = useI18n()

const root = ref<HTMLElement | null>(null)
const level = ref<'days' | 'months' | 'years'>('days')
const cursor = ref(props.to ?? props.from ?? TODAY)
/** The first month shown; with two months the chosen end stands in the second. */
const shown = ref(addMonths(props.calendar, props.calendar.iso(props.calendar.parts(cursor.value).year, props.calendar.parts(cursor.value).month, 1)!, props.months === 2 ? -1 : 0))

const at = computed(() => props.calendar.parts(shown.value))
const panes = computed(() =>
  Array.from({ length: props.months }, (_, i) => {
    const first = addMonths(props.calendar, shown.value, i)
    const { year, month } = props.calendar.parts(first)
    return { key: first, year, month, weeks: weeksOf(props.calendar, year, month), title: `${props.calendar.months[month - 1]} ${props.calendar.number(year)}` }
  }),
)
const closed = (day: string) => (!!props.min && day < props.min) || (!!props.max && day > props.max)
/** The nearest day that may be chosen: the keyboard stops at the limits, and never goes on where nobody can see it. */
const within = (day: string) => (props.max && day > props.max ? props.max : props.min && day < props.min ? props.min : day)
const end = computed(() => props.to ?? props.preview)
const ends = computed(() => (props.from && end.value ? (props.from <= end.value ? [props.from, end.value] : [end.value, props.from]) : [props.from, props.from]))
const isEnd = (day: string) => day === ends.value[0] || day === ends.value[1]
const isBetween = (day: string) => !!ends.value[0] && !!ends.value[1] && day > ends.value[0]! && day < ends.value[1]!

const step = (months: number) => (shown.value = addMonths(props.calendar, shown.value, months))
const decade = computed(() => at.value.year - ((at.value.year - 1) % 12) - 1)
const years = computed(() => Array.from({ length: 12 }, (_, i) => decade.value + 1 + i))
/** A month or year with no day that may be chosen. */
const monthClosed = (year: number, month: number) => closedSpan(props.calendar.iso(year, month, 1)!, props.calendar.iso(year, month, props.calendar.length(year, month))!)
const yearClosed = (year: number) => closedSpan(props.calendar.iso(year, 1, 1)!, props.calendar.iso(year, 12, props.calendar.length(year, 12))!)
const closedSpan = (first: string, last: string) => (!!props.max && first > props.max) || (!!props.min && last < props.min)

function toMonth(month: number) {
  shown.value = addMonths(props.calendar, props.calendar.iso(at.value.year, month, 1)!, 0)
  level.value = 'days'
  settle()
}
function toYear(year: number) {
  shown.value = props.calendar.iso(year, at.value.month, 1)!
  level.value = 'months'
  nextTick(() => root.value?.querySelector<HTMLElement>('[data-level=months] button:not(:disabled)')?.focus())
}
/** The keyboard's day stays in a month that is shown. */
function settle() {
  const visible = panes.value.some((p) => p.weeks.flat().includes(cursor.value))
  if (!visible) cursor.value = within(panes.value[0]!.key)
  focusDay()
}
async function focusDay() {
  await nextTick()
  root.value?.querySelector<HTMLElement>(`[data-day="${cursor.value}"]`)?.focus()
}
function onKey(event: KeyboardEvent) {
  const forward = props.calendar.dir === 'rtl' ? -1 : 1
  const week = props.calendar.weekday(cursor.value)
  const moves: Record<string, () => string> = {
    ArrowRight: () => addDays(cursor.value, forward),
    ArrowLeft: () => addDays(cursor.value, -forward),
    ArrowDown: () => addDays(cursor.value, 7),
    ArrowUp: () => addDays(cursor.value, -7),
    Home: () => addDays(cursor.value, -week),
    End: () => addDays(cursor.value, 6 - week),
    PageUp: () => addMonths(props.calendar, cursor.value, event.shiftKey ? -12 : -1),
    PageDown: () => addMonths(props.calendar, cursor.value, event.shiftKey ? 12 : 1),
  }
  const move = moves[event.key]
  if (!move) return
  event.preventDefault()
  cursor.value = within(move())
  emit('point', cursor.value)
  const { year, month } = props.calendar.parts(cursor.value)
  if (!panes.value.some((p) => p.year === year && p.month === month)) {
    const first = props.calendar.iso(year, month, 1)!
    shown.value = first > shown.value && props.months === 2 ? addMonths(props.calendar, first, -1) : first
  }
  focusDay()
}
watch(() => [props.from, props.to], ([from, to]) => { if (to ?? from) cursor.value = (to ?? from)! })
defineExpose({ focusDay, show: (day: string) => { cursor.value = day; const p = props.calendar.parts(day); shown.value = addMonths(props.calendar, props.calendar.iso(p.year, p.month, 1)!, props.months === 2 ? -1 : 0) } })

/* By the calendar's own direction, not the page's: a Gregorian calendar may stand on a Persian page. */
const back = computed(() => (props.calendar.dir === 'rtl' ? '' : '-scale-x-100'))
const onward = computed(() => (props.calendar.dir === 'rtl' ? '-scale-x-100' : ''))
const nav = 'grid size-8 place-items-center rounded-[var(--radius-md)] text-[var(--c-text-secondary)] hover:bg-[var(--c-surface-hover)] hover:text-[var(--c-text)]'
const cell = 'h-9 rounded-[var(--radius-md)] text-sm hover:bg-[var(--c-surface-hover)] disabled:pointer-events-none disabled:opacity-35 aria-[current=true]:bg-[var(--c-accent)] aria-[current=true]:text-[var(--c-accent-text)]'
</script>

<template>
  <div ref="root" :dir="calendar.dir" class="select-none" @mouseleave="emit('point', null)">
    <div v-if="level === 'days'" class="flex gap-5">
      <div v-for="(pane, index) in panes" :key="pane.key" class="w-[15.75rem]">
        <div class="mb-1 flex h-8 items-center">
          <button v-if="index === 0" type="button" :class="nav" :aria-label="t('dateField.previousMonth')" @click="step(-1)"><Icon name="next" :class="back" /></button>
          <span v-else class="size-8" />
          <button
            type="button"
            class="mx-auto inline-flex h-8 items-center gap-1 rounded-[var(--radius-md)] px-2 text-sm font-semibold hover:bg-[var(--c-surface-hover)]"
            :aria-label="`${pane.title}. ${l('Choose a month', 'انتخاب ماه')}`"
            @click="level = 'months'"
          >
            {{ pane.title }}<Icon name="down" :size="14" class="text-[var(--c-text-muted)]" />
          </button>
          <button v-if="index === panes.length - 1" type="button" :class="nav" :aria-label="t('dateField.nextMonth')" @click="step(1)"><Icon name="next" :class="onward" /></button>
          <span v-else class="size-8" />
        </div>
        <table class="w-full table-fixed border-separate border-spacing-y-0.5" role="grid" :aria-label="pane.title" @keydown="onKey">
          <thead>
            <tr>
              <th v-for="d in calendar.week" :key="d.name" scope="col" class="h-7 p-0 text-center text-xs font-normal text-[var(--c-text-muted)]">
                <span aria-hidden="true">{{ d.letter }}</span><span class="sr-only">{{ d.name }}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(week, w) in pane.weeks" :key="w">
              <td
                v-for="(day, d) in week"
                :key="d"
                class="h-8 p-0 text-center"
                :class="day && ends[0] !== ends[1] && (isBetween(day) || isEnd(day))
                  ? ['bg-[var(--c-accent-subtle)]', day === ends[0] ? 'rounded-s-[var(--radius-md)]' : '', day === ends[1] ? 'rounded-e-[var(--radius-md)]' : '']
                  : ''"
                :aria-selected="day ? isEnd(day) || isBetween(day) : undefined"
              >
                <button
                  v-if="day"
                  type="button"
                  :data-day="day"
                  :tabindex="day === cursor ? 0 : -1"
                  :disabled="closed(day)"
                  :aria-label="calendar.say(day)"
                  :title="calendar.other(day)"
                  class="tabular relative size-8 w-full rounded-[var(--radius-md)] text-sm disabled:pointer-events-none disabled:opacity-35"
                  :class="isEnd(day)
                    ? 'bg-[var(--c-accent)] font-semibold text-[var(--c-accent-text)]'
                    : 'hover:bg-[var(--c-surface-hover)]'"
                  @click="cursor = day; emit('pick', day)"
                  @mouseenter="emit('point', day)"
                >
                  {{ calendar.number(calendar.parts(day).day) }}
                  <span v-if="day === TODAY" class="absolute inset-x-0 bottom-1 mx-auto h-0.5 w-3 rounded-full" :class="isEnd(day) ? 'bg-[var(--c-accent-text)]' : 'bg-[var(--c-accent)]'" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div v-else class="w-[15.75rem]" :data-level="level">
      <div class="mb-2 flex h-8 items-center">
        <button type="button" :class="nav" :aria-label="l('Earlier', 'قبل‌تر')" @click="step(level === 'months' ? -12 : -144)"><Icon name="next" :class="back" /></button>
        <button v-if="level === 'months'" type="button" class="tabular mx-auto inline-flex h-8 items-center gap-1 rounded-[var(--radius-md)] px-2 text-sm font-semibold hover:bg-[var(--c-surface-hover)]" :aria-label="`${calendar.number(at.year)}. ${l('Choose a year', 'انتخاب سال')}`" @click="level = 'years'">
          {{ calendar.number(at.year) }}<Icon name="down" :size="14" class="text-[var(--c-text-muted)]" />
        </button>
        <span v-else class="tabular mx-auto text-sm font-semibold">{{ calendar.number(years[0]!) }} – {{ calendar.number(years[11]!) }}</span>
        <button type="button" :class="nav" :aria-label="l('Later', 'بعدتر')" @click="step(level === 'months' ? 12 : 144)"><Icon name="next" :class="onward" /></button>
      </div>
      <div class="grid grid-cols-3 gap-1">
        <template v-if="level === 'months'">
          <button v-for="(name, i) in calendar.shortMonths" :key="name" type="button" :class="cell" :disabled="monthClosed(at.year, i + 1)" :aria-current="i + 1 === calendar.parts(cursor).month && at.year === calendar.parts(cursor).year" @click="toMonth(i + 1)">{{ name }}</button>
        </template>
        <template v-else>
          <button v-for="year in years" :key="year" type="button" :class="[cell, 'tabular']" :disabled="yearClosed(year)" :aria-current="year === calendar.parts(cursor).year" @click="toYear(year)">{{ calendar.number(year) }}</button>
        </template>
      </div>
    </div>
  </div>
</template>
