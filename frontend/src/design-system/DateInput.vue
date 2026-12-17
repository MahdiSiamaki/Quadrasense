<script setup lang="ts">
import { computed, nextTick, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { calendarOf, gregorian, today } from '@/lib/calendars'
import { gregorianTitle } from '@/lib/format'
import DatePanel from './DatePanel.vue'
import Icon from './Icon.vue'
import { usePopover } from './usePopover'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    /** "2026-10-06", or nothing. */
    modelValue: string
    /** For the `<label for>` that names it. */
    id?: string
    /** Its name where no label points at it. */
    label?: string
    min?: string
    max?: string
    required?: boolean
    disabled?: boolean
  }>(),
  { id: undefined, label: undefined, min: undefined, max: undefined, required: false, disabled: false },
)

const emit = defineEmits<{ 'update:modelValue': [day: string] }>()

const { t, locale } = useI18n()
const calendar = computed(() => calendarOf(locale.value))
const field = ref<HTMLInputElement | null>(null)
const root = ref<HTMLElement | null>(null)
const trigger = ref<HTMLButtonElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const ownId = useId()
const { open, home, place, close } = usePopover(root, panel, {
  first: '[data-day][tabindex="0"]:not([disabled])', restoreTo: trigger, dismissOffscreen: true, gap: 4, preferBelow: true,
})

function written(value: string) {
  const valid = gregorian.parse(value)
  return valid ? calendar.value.write(valid) : ''
}

const text = ref(written(props.modelValue))
/** The person has finished typing: what is wrong may be said. */
const finished = ref(false)
const day = computed(() => calendar.value.parse(text.value) ?? '')

watch(
  () => props.modelValue,
  (value) => {
    if (value === day.value) return
    text.value = written(value)
    finished.value = false
  },
)

// A paste can dispatch input and change before the parent has rendered its new value.
let pending: string | undefined
function send(value: string) {
  if (value === (pending ?? props.modelValue)) return
  pending = value
  emit('update:modelValue', value)
  void nextTick(() => { pending = undefined })
}

/** A day of one digit may be half of one: «۱۴۰۵/۰۷/۱» on the way to the fourteenth. */
const WHOLE = /[0-9۰-۹٠-٩]{2}\s*$/

function onInput(event: Event) {
  text.value = (event.target as HTMLInputElement).value
  finished.value = false
  if (day.value && WHOLE.test(text.value)) send(day.value)
}

function onChange() {
  if (day.value) text.value = calendar.value.write(day.value)
  finished.value = true
  send(day.value)
}

const problem = computed(() => {
  if (!text.value.trim()) return ''
  if (!day.value) return t('dateField.unreadable', { example: calendar.value.write(today()) })
  if (props.min && day.value < props.min) return t('dateField.tooEarly', { date: calendar.value.read(props.min) })
  if (props.max && day.value > props.max) return t('dateField.tooLate', { date: calendar.value.read(props.max) })
  return ''
})

const said = computed(() => finished.value || (!!day.value && day.value === props.modelValue) ? problem.value : '')

watch([field, problem], () => field.value?.setCustomValidity(problem.value), { flush: 'post' })
watch(locale, () => {
  close(false)
  text.value = written(props.modelValue)
  finished.value = false
})
watch(() => props.disabled, disabled => { if (disabled) close(false) })

function choose(picked: string) {
  text.value = written(picked)
  finished.value = false
  send(picked)
  close()
}

function escape(event: KeyboardEvent) {
  if (!open.value) return
  event.preventDefault()
  event.stopPropagation()
  close()
}

function leave(event: FocusEvent) {
  const next = event.relatedTarget
  if (next instanceof Node && !panel.value?.contains(next) && !root.value?.contains(next)) close(false)
}
const current = computed(() => open.value ? today() : '')
const allowed = computed(() => (!props.min || current.value >= props.min) && (!props.max || current.value <= props.max))
</script>

<template>
  <div
    ref="root" v-bind="$attrs" @keydown.esc="escape" :dir="calendar.dir"
    class="control tabular relative inline-flex min-w-0 items-center gap-1 has-[input:disabled]:opacity-60 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-[var(--c-accent)]"
    :style="said ? { borderColor: 'var(--c-danger)' } : undefined"
    :data-problem="said ? '' : undefined"
  >
    <input
      :id="id" ref="field" type="text" dir="ltr" inputmode="numeric" autocomplete="off" size="10"
      class="min-h-6 min-w-0 flex-1 bg-transparent outline-none placeholder:text-[var(--c-text-muted)]"
      :class="calendar.dir === 'rtl' ? 'text-end' : 'text-start'"
      :value="text" :placeholder="t('dateField.placeholder')"
      :title="day ? gregorianTitle(day) || calendar.alternate(day) : undefined"
      :min="min" :max="max" :required="required" :disabled="disabled" :aria-label="label"
      :aria-invalid="said ? 'true' : undefined"
      :aria-describedby="said ? `${ownId}-problem` : undefined"
      @input="onInput" @change="onChange" @keydown.enter="onChange" @keydown.down.prevent="open = true"
    />
    <button
      ref="trigger" type="button" :disabled="disabled"
      class="-my-1 grid size-6 shrink-0 place-items-center rounded-[var(--radius-sm)] text-[var(--c-text-secondary)] enabled:hover:bg-[var(--c-surface-hover)] disabled:cursor-not-allowed"
      :aria-label="t('dateField.open')" aria-haspopup="dialog" :aria-expanded="open" :aria-controls="`${ownId}-calendar`"
      @click="open = !open"
    >
      <Icon name="calendar" :size="15" />
    </button>
    <!-- As wide as the field: a line of its own width ran off the window beside a field at its edge, and widened the page. -->
    <p
      v-if="said"
      :id="`${ownId}-problem`"
      role="alert"
      class="absolute -inset-x-px top-full z-30 mt-1 rounded-[var(--radius-md)] border bg-[var(--c-surface-raised)] px-2 py-1 font-sans text-2xs tracking-normal whitespace-normal text-[var(--c-danger-text)] shadow-[var(--shadow-sm)]"
    >
      {{ said }}
    </p>

    <Teleport :to="home">
      <div
        v-if="open" :id="`${ownId}-calendar`" ref="panel" role="dialog" :dir="calendar.dir"
        :aria-label="t('dateField.calendar')" :style="place" @focusout="leave" @keydown.esc.stop.prevent="close()"
        class="fixed z-50 overflow-y-auto rounded-[var(--radius-lg)] border bg-[var(--c-surface)] p-3 text-sm text-[var(--c-text)] shadow-[var(--shadow-md)] transition-[opacity,scale] duration-(--duration-popover) ease-out starting:opacity-0 motion-safe:starting:scale-[0.97]"
      >
        <DatePanel :from="day" :to="day" :min="min" :max="max" @pick="choose" />
        <div class="mt-2 flex items-center justify-between border-t pt-2">
          <button type="button" :disabled="!allowed" class="h-7 rounded-[var(--radius-md)] px-2 text-xs font-medium text-[var(--c-accent)] enabled:hover:bg-[var(--c-surface-hover)] disabled:opacity-35" @click="choose(current)">
            {{ t('dateField.today') }}
          </button>
          <button v-if="!required" type="button" :disabled="!text" class="h-7 rounded-[var(--radius-md)] px-2 text-xs text-[var(--c-text-secondary)] enabled:hover:bg-[var(--c-surface-hover)] disabled:opacity-35" @click="choose('')">
            {{ t('dateField.clear') }}
          </button>
        </div>
      </div>
    </Teleport>
  </div>
</template>
