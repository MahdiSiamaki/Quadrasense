<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { calendarOf, TODAY, type Calendar } from '../calendars'
import { stage } from '../useStage'
import { usePopover } from '../usePopover'
import DatePanel from './DatePanel.vue'
import Icon from './Icon.vue'

/** Proposal 4: one day, typed or picked, the same control in both calendars. */
const props = defineProps<{ id?: string; calendar?: Calendar; min?: string; max?: string; disabled?: boolean; describedBy?: string; forced?: string }>()
const day = defineModel<string>({ required: true })
const emit = defineEmits<{ problem: [text: string] }>()
const { t } = useI18n()

const calendar = computed(() => props.calendar ?? calendarOf(stage.lang))
const box = ref<HTMLElement | null>(null)
const card = ref<HTMLElement | null>(null)
const panel = ref<InstanceType<typeof DatePanel> | null>(null)
const { open, home, place, close } = usePopover(box, card, { first: ['[data-day][tabindex="0"]:enabled'] })
const text = ref(day.value ? calendar.value.write(day.value) : '')
const invalid = ref(false)
/** Past the days allowed from the start, as an address typed by hand can be. */
const outside = computed(() => !!day.value && ((!!props.max && day.value > props.max) || (!!props.min && day.value < props.min)))

watch([day, calendar], () => { text.value = day.value ? calendar.value.write(day.value) : ''; invalid.value = false })
/** When the field is left: a day is written out whole, and what is no day, or not allowed, says so. */
function finish() {
  const read = text.value.trim() ? calendar.value.parse(text.value) : ''
  const problem = read === null ? t('dateField.unreadable', { example: calendar.value.write(TODAY) })
    : read && props.max && read > props.max ? t('dateField.tooLate', { date: calendar.value.read(props.max) })
    : read && props.min && read < props.min ? t('dateField.tooEarly', { date: calendar.value.read(props.min) }) : ''
  invalid.value = !!problem
  emit('problem', problem)
  if (read !== null) { day.value = read; if (read) text.value = calendar.value.write(read) }
}
function pick(chosen: string) {
  day.value = chosen
  invalid.value = false
  emit('problem', '')
  close()
}
async function toggle() {
  open.value = !open.value
  if (!open.value) return
  await nextTick()
  panel.value?.show(day.value || TODAY)
}
</script>

<template>
  <span ref="box" :dir="calendar.dir" class="relative flex min-w-0">
    <input
      :id="id" v-model="text" type="text" inputmode="numeric" autocomplete="off" :disabled="disabled"
      :placeholder="calendar.system === 'jalali' ? '۱۴۰۵/۰۹/۲۲' : 'YYYY-MM-DD'"
      :aria-invalid="invalid || outside" :aria-describedby="describedBy" :title="day ? calendar.other(day) : undefined"
      class="control tabular w-full pe-9" :data-show="forced"
      @change="finish" @keydown.enter.prevent="finish" @keydown.down.alt.prevent="toggle"
    />
    <button type="button" :disabled="disabled" class="absolute end-1 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-[var(--radius-sm)] text-[var(--c-text-secondary)] hover:bg-[var(--c-surface-hover)] disabled:opacity-40" :aria-label="t('dateField.open')" aria-haspopup="dialog" :aria-expanded="open" @click="toggle">
      <Icon name="calendar" :size="15" />
    </button>
    <Teleport :to="home">
      <div
        v-if="open" ref="card" role="dialog" :aria-label="t('dateField.calendar')" :dir="calendar.dir" :lang="calendar.system === 'jalali' ? 'fa' : 'en'" :style="place"
        class="fixed z-50 rounded-[var(--radius-lg)] border bg-[var(--c-surface)] p-3 shadow-[var(--shadow-md)] transition-[opacity,scale] duration-(--duration-popover) ease-out starting:opacity-0 motion-safe:starting:scale-[0.97]"
      >
        <DatePanel ref="panel" :calendar="calendar" :from="day || null" :to="day || null" :min="min" :max="max" @pick="pick" />
        <div class="mt-2 flex items-center justify-between border-t pt-2">
          <button type="button" class="h-7 rounded-[var(--radius-md)] px-2 text-xs font-medium text-[var(--c-accent)] hover:bg-[var(--c-surface-hover)]" @click="pick(TODAY)">{{ calendar.system === 'jalali' ? 'امروز' : 'Today' }}</button>
          <button v-if="day" type="button" class="h-7 rounded-[var(--radius-md)] px-2 text-xs text-[var(--c-text-secondary)] hover:bg-[var(--c-surface-hover)]" @click="pick('')">{{ calendar.system === 'jalali' ? 'پاک کردن' : 'Clear' }}</button>
        </div>
      </div>
    </Teleport>
  </span>
</template>
