<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { addDays, calendarOf, monthGrid, shiftMonth, today } from '@/lib/calendars'
import { gregorianTitle } from '@/lib/format'
import Icon from './Icon.vue'

const props = withDefaults(defineProps<{
  from?: string
  to?: string
  min?: string
  max?: string
  months?: 1 | 2
  choosing?: boolean
}>(), { months: 1 })
const emit = defineEmits<{ pick: [iso: string] }>()
const { t, locale } = useI18n()
const cal = computed(() => calendarOf(locale.value))
const root = ref<HTMLElement>()
const level = ref<'days' | 'months' | 'years'>('days')
const now = today()
const preview = ref('')
const start = (day: string) => cal.value.iso({ ...cal.value.parts(day), day: 1 })!
const shift = (iso: string, count: number) => shiftMonth(cal.value, iso, count)
function clamp(day: string) {
  if (props.max && day > props.max) return props.max
  if (props.min && day < props.min) return props.min
  return day
}

// The cursor belongs to the whole picker, including when a week spans the two grids.
const cursor = ref(clamp(props.to || props.from || now))
const shown = ref(shift(start(cursor.value), 1 - props.months))
const visible = computed(() => Array.from({ length: props.months }, (_, index) => {
  const first = shift(shown.value, index)
  const { year, month } = cal.value.parts(first)
  const title = cal.value.months[month - 1] + ' ' + cal.value.number(year)
  return { first, year, month, title, weeks: monthGrid(cal.value, first) }
}))
const selection = computed(() => {
  const end = props.choosing ? preview.value : props.to
  return [props.from || '', end || props.from || ''].sort()
})
function endpoint(day: string) {
  return selection.value.includes(day)
}
function between(day: string) {
  const [a, b] = selection.value
  return !!a && !!b && a < day && day < b
}
function hint(day: string) {
  const reason = props.min && day < props.min ? t('dateField.tooEarly', { date: cal.value.read(props.min) })
    : props.max && day > props.max ? t('dateField.tooLate', { date: cal.value.read(props.max) }) : ''
  return reason || gregorianTitle(day) || cal.value.alternate(day)
}

function focus(selector: string) {
  void nextTick(() => root.value?.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true }))
}
function move(day: string) {
  cursor.value = clamp(day)
  const first = start(cursor.value)
  if (!visible.value.some(m => m.first === first)) {
    shown.value = first < shown.value ? first : shift(first, 1 - props.months)
  }
  preview.value = cursor.value
  focus('[data-day][tabindex="0"]')
}
watch(() => [props.min, props.max], () => {
  if (clamp(cursor.value) !== cursor.value) move(cursor.value)
})
function pick(day: string) {
  if (day !== clamp(day)) return
  cursor.value = day
  preview.value = ''
  emit('pick', day)
}
function navigate(event: KeyboardEvent) {
  if (event.altKey || event.ctrlKey || event.metaKey) return
  const forward = cal.value.dir === 'rtl' ? -1 : 1
  const day = cursor.value
  const column = cal.value.weekday(day)
  const steps: Record<string, number> = {
    ArrowLeft: -forward, ArrowRight: forward, ArrowDown: 7, ArrowUp: -7, Home: -column, End: 6 - column,
  }
  const step = steps[event.key]
  if (step !== undefined) move(addDays(day, step))
  else if (event.key === 'PageDown') move(shift(day, event.shiftKey ? 12 : 1))
  else if (event.key === 'PageUp') move(shift(day, event.shiftKey ? -12 : -1))
  else if (event.key === 'Enter' || event.key === ' ') pick(day)
  else return
  event.preventDefault()
}

const year = ref(cal.value.parts(cursor.value).year)
const slot = ref(0)
const years = computed(() => {
  const first = year.value - ((year.value - 1) % 12)
  return Array.from({ length: 12 }, (_, i) => first + i)
})
function unavailable(y: number, month?: number) {
  const first = cal.value.iso({ year: y, month: month ?? 1, day: 1 })
  const last = cal.value.iso({ year: y, month: month ?? 12, day: cal.value.length(y, month ?? 12) })
  return !first || !last || !!(props.min && last < props.min) || !!(props.max && first > props.max)
}
function showMonths(y: number, index = slot.value) {
  slot.value = index
  year.value = y
  level.value = 'months'
  focus('[data-month]:not([disabled])')
}
function showYears() {
  level.value = 'years'
  focus('[data-year]:not([disabled])')
}
function showDays(month: number) {
  const first = cal.value.iso({ year: year.value, month, day: 1 })!
  level.value = 'days'
  shown.value = shift(first, -slot.value)
  move(start(cursor.value) === first ? cursor.value : first)
}
function canStep(by: number) {
  const first = shift(shown.value, by < 0 ? -1 : props.months)
  const parts = cal.value.parts(first)
  return first !== shown.value && !unavailable(parts.year, parts.month)
}
function turn(by: number) {
  shown.value = shift(shown.value, by)
  move(shift(cursor.value, by))
}
function turnYears(by: number) {
  year.value += by * (level.value === 'months' ? 1 : 12)
}
function canTurnYears(by: number) {
  return level.value === 'months' ? !unavailable(year.value + by) : years.value.some(y => !unavailable(y + by * 12))
}

const nav = 'grid size-8 place-items-center rounded-[var(--radius-md)] text-[var(--c-text-secondary)] enabled:hover:bg-[var(--c-surface-hover)] disabled:opacity-35'
const heading = 'tabular mx-auto inline-flex h-8 items-center gap-1 rounded-[var(--radius-md)] px-2 text-sm font-semibold hover:bg-[var(--c-surface-hover)]'
const option = 'tabular h-9 rounded-[var(--radius-md)] text-sm enabled:hover:bg-[var(--c-surface-hover)] disabled:opacity-35 aria-[current=true]:bg-[var(--c-accent)] aria-[current=true]:text-[var(--c-accent-text)]'
</script>

<template>
  <div ref="root" :dir="cal.dir" class="select-none" @mouseleave="preview = ''">
    <span class="sr-only" aria-live="polite">{{ visible.map(pane => pane.title).join(' – ') }}</span>
    <div v-if="level === 'days'" class="flex gap-5">
      <div v-for="(pane, index) in visible" :key="pane.first" class="w-[15.75rem]">
        <div class="mb-1 flex h-8 items-center">
          <button v-if="!index" type="button" :class="nav" :disabled="!canStep(-1)" :aria-label="t('dateField.previousMonth')" @click="turn(-1)">
            <Icon name="next" class="rotate-180" />
          </button>
          <span v-else class="size-8" />
          <button type="button" :class="heading" :aria-label="t('dateField.pickMonth', { month: pane.title })" @click="showMonths(pane.year, index)">
            {{ pane.title }}<Icon name="down" :size="14" />
          </button>
          <button v-if="index === months - 1" type="button" :class="nav" :disabled="!canStep(1)" :aria-label="t('dateField.nextMonth')" @click="turn(1)">
            <Icon name="next" />
          </button>
          <span v-else class="size-8" />
        </div>
        <table class="w-full table-fixed border-separate border-spacing-y-0.5 text-center" role="grid" :aria-label="pane.title" @keydown="navigate">
          <thead>
            <tr>
              <th v-for="d in cal.weekdays" :key="d.name" :abbr="d.name" scope="col" class="h-7 p-0 text-xs font-normal text-[var(--c-text-muted)]">{{ d.letter }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(week, row) in pane.weeks" :key="row">
              <td v-for="(day, col) in week" :key="col" class="h-8 p-0"
                :class="{
                  'bg-[var(--c-accent-subtle)]': day && selection[0] !== selection[1] && (between(day) || endpoint(day)),
                  'rounded-s-[var(--radius-md)]': day && day === selection[0],
                  'rounded-e-[var(--radius-md)]': day && day === selection[1],
                }"
                :aria-selected="day ? endpoint(day) || between(day) : undefined">
                <button v-if="day" type="button" :data-day="day" :tabindex="day === cursor ? 0 : -1"
                  :aria-label="cal.say(day)" :aria-current="day === now ? 'date' : undefined"
                  :title="hint(day)" :aria-description="day !== clamp(day) ? hint(day) : undefined" :disabled="day !== clamp(day)"
                  class="tabular relative h-8 w-full rounded-[var(--radius-md)] text-sm disabled:opacity-35"
                  :class="endpoint(day) ? 'bg-[var(--c-accent)] font-semibold text-[var(--c-accent-text)]' : 'enabled:hover:bg-[var(--c-surface-hover)]'"
                  @mouseenter="preview = clamp(day)" @click="pick(day)">
                  {{ cal.number(cal.parts(day).day) }}
                  <span v-if="day === now" class="absolute inset-x-0 bottom-1 mx-auto h-0.5 w-3 rounded-full"
                    :class="endpoint(day) ? 'bg-[var(--c-accent-text)]' : 'bg-[var(--c-accent)]'" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
    <div v-else :data-level="level" class="w-[15.75rem]">
      <div class="mb-2 flex h-8 items-center">
        <button type="button" :class="nav" :disabled="!canTurnYears(-1)" :aria-label="t('dateField.earlier')" @click="turnYears(-1)">
          <Icon name="next" class="rotate-180" />
        </button>
        <button v-if="level === 'months'" type="button" :class="heading" :aria-label="t('dateField.pickYear', { year: cal.number(year) })" @click="showYears">
          {{ cal.number(year) }}<Icon name="down" :size="14" />
        </button>
        <span v-else class="tabular mx-auto text-sm font-semibold" aria-live="polite">{{ cal.number(years[0]!) }} – {{ cal.number(years[11]!) }}</span>
        <button type="button" :class="nav" :disabled="!canTurnYears(1)" :aria-label="t('dateField.later')" @click="turnYears(1)">
          <Icon name="next" />
        </button>
      </div>
      <div class="grid grid-cols-3 gap-1">
        <template v-if="level === 'months'">
          <button v-for="(name, i) in cal.shortMonths" :key="name" type="button" :data-month="i + 1"
            :disabled="unavailable(year, i + 1)" :class="option" :aria-current="year === cal.parts(cursor).year && i + 1 === cal.parts(cursor).month"
            @click="showDays(i + 1)">{{ name }}</button>
        </template>
        <template v-else>
          <button v-for="y in years" :key="y" type="button" :data-year="y" :disabled="unavailable(y)" :class="option"
            :aria-current="y === cal.parts(cursor).year" @click="showMonths(y)">{{ cal.number(y) }}</button>
        </template>
      </div>
    </div>
  </div>
</template>
