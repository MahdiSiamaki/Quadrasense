<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { calendarOf, readClock, writeClock } from '@/lib/calendars'
import type { PeriodSelection, ReadyPeriod } from '@/lib/periods'
import { gregorianTitle } from '@/lib/format'
import Button from './Button.vue'
import DatePanel from './DatePanel.vue'
import DateText from './DateText.vue'
import Icon from './Icon.vue'
import { usePopover } from './usePopover'

defineOptions({ inheritAttrs: false })
const props = defineProps<{
  presets: ReadyPeriod[]
  times?: boolean
  min?: string
  max?: string
  disabled?: boolean
}>()
const period = defineModel<PeriodSelection>({ required: true })
const { locale, t } = useI18n()
const calendar = computed(() => calendarOf(locale.value))
const clock = (time: string) => writeClock(calendar.value, time)
const trigger = ref<HTMLElement | null>(null)
const card = ref<HTMLElement | null>(null)
const id = useId()
const { open, home, place, close } = usePopover(trigger, card, {
  first: '[aria-pressed="true"], [data-day][tabindex="0"]:not([disabled])', dismissOffscreen: true,
})

const draft = ref<PeriodSelection>({ ...period.value })
const cursor = ref('')
const choosing = ref(false)
const startText = ref('')
const endText = ref('')
const start = computed(() => readClock(startText.value))
const end = computed(() => readClock(endText.value))
const active = computed(() => props.presets.find(p => p.id === period.value.preset))
const inside = (day: string) => (!props.min || day >= props.min) && (!props.max || day <= props.max)

function describe(value: PeriodSelection) {
  const { from, to, start, end } = value
  const cal = calendar.value
  if (!from && !to) return t('archive.all')
  // One end only comes from an old link: it runs from that day to the latest, or from the first day to that one.
  if (!to) return t('dateField.fromDay', { date: cal.read(from) })
  if (!from) return t('dateField.throughDay', { date: cal.read(to) })
  if (!props.times || !start || !end || (start === '00:00' && end === '23:59')) return cal.span(from, to)
  if (from === to) return t('dateField.hoursOfDay', { date: cal.read(from), start: clock(start), end: clock(end) })
  return t('dateField.timedRange', { from: cal.read(from), to: cal.read(to), start: clock(start), end: clock(end) })
}

const problem = computed(() => {
  const { from, to } = draft.value
  if (choosing.value || !from || !to) return t('dateField.chooseEnd')
  if (props.min && from < props.min) return t('dateField.tooEarly', { date: calendar.value.read(props.min) })
  if (props.max && to > props.max) return t('dateField.tooLate', { date: calendar.value.read(props.max) })
  if (props.times && (!start.value || !end.value)) return t('dateField.invalidTime')
  if (to < from || (props.times && from === to && end.value! < start.value!)) return t('dateField.reversed')
  return ''
})
const preview = computed(() => problem.value || describe({
  ...draft.value, start: start.value ?? undefined, end: end.value ?? undefined,
}))

function toggle() {
  if (open.value) return close()
  draft.value = active.value?.resolve() ?? { ...period.value }
  startText.value = clock(draft.value.start ?? '00:00')
  endText.value = clock(draft.value.end ?? '23:59')
  choosing.value = false
  cursor.value = active.value?.id ?? props.presets[0]?.id ?? ''
  open.value = true
}
watch(locale, () => close(false))
watch(() => props.disabled, disabled => { if (disabled) close(false) })

function along(event: KeyboardEvent, step: number) {
  const buttons = [...(event.currentTarget as HTMLElement).querySelectorAll<HTMLButtonElement>('button:not([disabled])')]
  const i = buttons.indexOf(event.target as HTMLButtonElement)
  buttons[(i + step + buttons.length) % buttons.length]?.focus()
}
function choose(option: ReadyPeriod) {
  const value = option.resolve()
  if (!inside(value.from) || !inside(value.to)) return
  period.value = value
  close()
}
function pick(day: string) {
  if (!choosing.value) {
    draft.value = { preset: '', from: day, to: '' }
  } else {
    const first = draft.value.from
    draft.value = { preset: '', from: first < day ? first : day, to: first < day ? day : first }
  }
  choosing.value = !choosing.value
}
function editTime() {
  draft.value.preset = ''
}
function apply() {
  if (problem.value || draft.value.preset) return
  const { from, to } = draft.value
  period.value = { preset: '', from, to, ...(props.times && { start: start.value!, end: end.value! }) }
  close()
}
</script>

<template>
  <button
    ref="trigger" v-bind="$attrs" type="button" class="control tabular flex w-full min-w-0 items-center gap-2 text-start"
    :disabled="disabled" aria-haspopup="dialog" :aria-expanded="open" :aria-controls="id" @click="toggle"
  >
    <Icon name="calendar" :size="15" class="text-[var(--c-text-secondary)]" />
    <bdi class="truncate-name min-w-0 flex-1" :title="!active && period.from ? gregorianTitle(period.from, { to: period.to }) : undefined">
      {{ active?.label ?? describe(period) }}
    </bdi>
    <Icon name="down" :size="14" class="text-[var(--c-text-secondary)]" />
  </button>
  <Teleport :to="home">
    <div
      v-if="open" :id="id" ref="card" role="dialog" :dir="calendar.dir" :aria-label="t('analysis.window')" :style="place"
      class="fixed z-50 flex overflow-y-auto rounded-[var(--radius-lg)] border bg-[var(--c-surface)] text-sm text-[var(--c-text)] shadow-[var(--shadow-md)] transition-[opacity,scale] duration-(--duration-popover) ease-out starting:opacity-0 motion-safe:starting:scale-[0.97]"
    >
      <ul class="flex w-40 shrink-0 flex-col gap-0.5 border-e p-2" @keydown.down.prevent="along($event, 1)" @keydown.up.prevent="along($event, -1)">
        <li v-for="item in presets" :key="item.id">
          <button type="button" :data-period="item.id" :tabindex="cursor === item.id ? 0 : -1" :aria-pressed="draft.preset === item.id"
            class="flex min-h-8 w-full items-center rounded-[var(--radius-md)] px-2 text-start text-sm hover:bg-[var(--c-surface-hover)] aria-pressed:bg-[var(--c-accent-subtle)] aria-pressed:font-medium aria-pressed:text-[var(--c-accent)]"
            @focus="cursor = item.id" @click="choose(item)">
            {{ item.label }}
          </button>
        </li>
      </ul>
      <div class="p-3">
        <DatePanel :months="2" :from="draft.from" :to="draft.to" :choosing="choosing" :min="min" :max="max" @pick="pick" />
        <div v-if="times" class="mt-3 grid grid-cols-2 gap-5 border-t pt-3">
          <div v-for="side in (['from', 'to'] as const)" :key="side" class="flex items-end gap-2">
            <div class="min-w-0 flex-1">
              <p class="mb-(--field-gap) text-xs font-medium text-[var(--c-text-secondary)]">{{ t(side === 'from' ? 'dateField.from' : 'dateField.through') }}</p>
              <p class="tabular flex h-(--control-h) items-center"><DateText :value="draft[side] || null" /></p>
            </div>
            <input v-if="side === 'from'" v-model="startText" class="control tabular w-18 text-center" dir="ltr" inputmode="numeric"
              :aria-label="t('dateField.startTime')" :aria-invalid="!start" @input="editTime" @change="start && (startText = clock(start))" />
            <input v-else v-model="endText" class="control tabular w-18 text-center" dir="ltr" inputmode="numeric"
              :aria-label="t('dateField.endTime')" :aria-invalid="!end" @input="editTime" @change="end && (endText = clock(end))" />
          </div>
        </div>
        <div class="mt-3 flex items-center gap-2 border-t pt-3">
          <p role="status" class="min-w-0 flex-1 text-xs" :class="problem && !choosing ? 'text-[var(--c-danger-text)]' : 'text-[var(--c-text-muted)]'">{{ preview }}</p>
          <Button size="sm" variant="ghost" @click="close()">{{ t('actions.cancel') }}</Button>
          <Button size="sm" variant="primary" :disabled="!!problem || !!draft.preset" @click="apply">{{ t('actions.apply') }}</Button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
