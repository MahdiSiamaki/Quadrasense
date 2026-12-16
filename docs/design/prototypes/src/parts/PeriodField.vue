<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '@/design-system/Button.vue'
import { addDays, calendarOf, parseTime, TODAY, writeTime, type Calendar } from '../calendars'
import { l, stage } from '../useStage'
import { usePopover } from '../usePopover'
import DatePanel from './DatePanel.vue'
import Icon from './Icon.vue'

/**
 * Proposal 4: a time range. One button always says which range is on - a preset by its name, a custom one by its dates -
 * and opens the presets, two months and the two times together. Nothing changes until Apply, except a preset, which is
 * the whole answer already.
 */
export interface Period { preset: string; from: string; to: string; start: string; end: string }
const props = defineProps<{ id?: string; calendar?: Calendar; times?: boolean; all?: boolean }>()
const period = defineModel<Period>({ required: true })
const { t } = useI18n()

const calendar = computed(() => props.calendar ?? calendarOf(stage.lang))
const trigger = ref<HTMLElement | null>(null)
const card = ref<HTMLElement | null>(null)
const panel = ref<InstanceType<typeof DatePanel> | null>(null)
const { open, home, place, close } = usePopover(trigger, card, { first: ['[aria-pressed=true]', '[data-day][tabindex="0"]:enabled'] })
const draft = ref<Period>({ ...period.value })
const choosing = ref(false)
const pointed = ref<string | null>(null)

const presets = computed(() => [
  ['15m', l('Last 15 minutes', '۱۵ دقیقهٔ اخیر')], ['1h', l('Last hour', 'یک ساعت اخیر')], ['6h', l('Last 6 hours', '۶ ساعت اخیر')],
  ['1d', l('Last 24 hours', '۲۴ ساعت اخیر')], ['7d', l('Last 7 days', '۷ روز اخیر')], ['30d', l('Last 30 days', '۳۰ روز اخیر')],
  ['90d', l('Last 90 days', '۹۰ روز اخیر')], ...(props.all ? [['all', t('archive.all')]] : []),
] as Array<[string, string]>)
const clock = (time: string) => writeTime(time, calendar.value.system === 'jalali' ? 'fa' : 'en')
function words(p: Period): string {
  const named = presets.value.find(([id]) => id === p.preset)
  if (named) return named[1]
  const whole = !props.times || (p.start === '00:00' && p.end === '23:59')
  const [a, b] = [calendar.value.read(p.from), calendar.value.read(p.to)]
  if (whole) return calendar.value.span(p.from, p.to)
  return p.from === p.to ? `${a}، ${clock(p.start)}–${clock(p.end)}`.replace('،', calendar.value.system === 'jalali' ? '،' : ',') : `${a} ${clock(p.start)} – ${b} ${clock(p.end)}`
}
const startText = ref('')
const endText = ref('')
const times = computed(() => [parseTime(startText.value), parseTime(endText.value)])
const problem = computed(() =>
  !draft.value.from || !draft.value.to || choosing.value ? l('Choose the last day.', 'روز پایان را انتخاب کنید.')
    : props.times && !times.value.every(Boolean) ? l('Write each time as 18:30.', 'هر ساعت را به شکل ۱۸:۳۰ بنویسید.')
    : props.times && draft.value.from === draft.value.to && times.value[0]! > times.value[1]! ? l('The end is before the start.', 'پایان پیش از شروع است.') : '')

async function toggle() {
  open.value = !open.value
  if (!open.value) return
  draft.value = { ...period.value, ...(period.value.preset && windowOf(period.value.preset)) }
  choosing.value = false
  startText.value = clock(draft.value.start)
  endText.value = clock(draft.value.end)
  await nextTick()
  panel.value?.show(draft.value.to)
  stop.value = draft.value.preset || presets.value[0]![0]
}
/** The presets are one stop for Tab; the up and down arrows go along them. */
const stop = ref('')
function along(event: KeyboardEvent, by: 1 | -1) {
  const all = [...(event.currentTarget as HTMLElement).querySelectorAll('button')]
  all[(all.indexOf(event.target as HTMLButtonElement) + by + all.length) % all.length]?.focus()
}
const MINUTES: Record<string, number> = { '15m': 15, '1h': 60, '6h': 360, '1d': 1440, '7d': 10080, '30d': 43200, '90d': 129600, all: 129600 }
/** What a ready period means now: back from this minute where times count, and whole days elsewhere. */
function windowOf(id: string): Omit<Period, 'preset'> {
  const minutes = MINUTES[id]!
  if (!props.times) return { from: addDays(TODAY, 1 - Math.ceil(minutes / 1440)), to: TODAY, start: '00:00', end: '23:59' }
  const now = new Date()
  const at = now.getHours() * 60 + now.getMinutes()
  const time = (total: number) => { const m = ((total % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` }
  return { from: addDays(TODAY, Math.floor((at - minutes) / 1440)), to: TODAY, start: time(at - minutes), end: time(at) }
}
function preset(id: string) {
  period.value = { preset: id, ...windowOf(id) }
  close()
}
function pick(day: string) {
  if (!choosing.value) { draft.value = { ...draft.value, preset: '', from: day, to: '' }; choosing.value = true; return }
  const [from, to] = [draft.value.from, day].sort() as [string, string]
  draft.value = { ...draft.value, from, to }
  choosing.value = false
}
function apply() {
  if (problem.value) return
  period.value = { ...draft.value, preset: '', start: times.value[0] ?? '00:00', end: times.value[1] ?? '23:59' }
  close()
}
</script>

<template>
  <span class="flex min-w-0" :dir="calendar.dir">
    <button :id="id" ref="trigger" type="button" class="control tabular flex w-full cursor-pointer items-center gap-2 text-start whitespace-nowrap" aria-haspopup="dialog" :aria-expanded="open" @click="toggle">
      <Icon name="calendar" :size="15" class="text-[var(--c-text-secondary)]" />
      <span class="min-w-0 flex-1 truncate">{{ words(period) }}</span>
      <Icon name="down" :size="14" class="text-[var(--c-text-secondary)]" />
    </button>
    <Teleport :to="home">
      <div
        v-if="open" ref="card" role="dialog" :aria-label="t('analysis.window')" :dir="calendar.dir" :lang="calendar.system === 'jalali' ? 'fa' : 'en'" :style="place"
        class="fixed z-50 flex rounded-[var(--radius-lg)] border bg-[var(--c-surface)] shadow-[var(--shadow-md)] transition-[opacity,scale] duration-(--duration-popover) ease-out starting:opacity-0 motion-safe:starting:scale-[0.97]"
      >
        <ul class="flex w-40 flex-col gap-0.5 border-e p-2" @keydown.down.prevent="along($event, 1)" @keydown.up.prevent="along($event, -1)">
          <li v-for="[id_, name] in presets" :key="id_">
            <button type="button" :tabindex="stop === id_ ? 0 : -1" @focus="stop = id_" class="flex h-8 w-full items-center rounded-[var(--radius-md)] px-2 text-start text-sm hover:bg-[var(--c-surface-hover)] aria-pressed:bg-[var(--c-accent-subtle)] aria-pressed:font-medium aria-pressed:text-[var(--c-accent)]" :aria-pressed="draft.preset === id_" @click="preset(id_)">{{ name }}</button>
          </li>
        </ul>
        <div class="p-3">
          <DatePanel ref="panel" :calendar="calendar" :months="2" :from="draft.from || null" :to="draft.to || null" :preview="choosing ? pointed : null" :max="TODAY" @pick="pick" @point="pointed = $event" />
          <div v-if="times" class="mt-3 grid grid-cols-2 gap-5 border-t pt-3">
            <div v-for="side in (['from', 'to'] as const)" :key="side" class="flex items-end gap-2">
              <div class="min-w-0 flex-1">
                <p class="mb-(--field-gap) text-xs font-medium text-[var(--c-text-secondary)]">{{ side === 'from' ? l('From', 'از') : l('Through', 'تا پایان') }}</p>
                <p class="tabular flex h-(--control-h) items-center text-sm" :title="draft[side] ? calendar.other(draft[side]) : undefined">{{ draft[side] ? calendar.read(draft[side]) : '—' }}</p>
              </div>
              <input v-if="side === 'from'" v-model="startText" class="control tabular w-18 text-center" inputmode="numeric" :aria-label="l('Start time, 24-hour', 'ساعت شروع، ۲۴ساعته')" :aria-invalid="!times[0]" />
              <input v-else v-model="endText" class="control tabular w-18 text-center" inputmode="numeric" :aria-label="l('End time, 24-hour', 'ساعت پایان، ۲۴ساعته')" :aria-invalid="!times[1]" />
            </div>
          </div>
          <div class="mt-3 flex items-center gap-2 border-t pt-3">
            <p class="min-w-0 flex-1 text-xs" :class="problem && !choosing ? 'text-[var(--c-danger-text)]' : 'text-[var(--c-text-muted)]'" role="status">{{ problem || words({ ...draft, preset: '', start: times[0] ?? draft.start, end: times[1] ?? draft.end }) }}</p>
            <Button size="sm" variant="ghost" @click="close()">{{ t('actions.cancel') }}</Button>
            <Button size="sm" variant="primary" :disabled="!!problem" @click="apply">{{ t('actions.apply') }}</Button>
          </div>
        </div>
      </div>
    </Teleport>
  </span>
</template>
