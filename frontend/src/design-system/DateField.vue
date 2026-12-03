<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import JalaliCalendar from '@/design-system/JalaliCalendar.vue'
import { gregorianTitle } from '@/lib/format'
import { parseDay, today, writeDay } from '@/lib/jalali'

/**
 * A date a person types or picks.
 *
 * In English it is the browser's own date field, as it always was. The browser's field is Gregorian whatever language
 * the page is in, so in Persian it is one of ours: a Jalali date, typed as «۱۴۰۵/۰۷/۱۴» in either digits or picked from a
 * Jalali calendar, with its Gregorian date one hover away (the owner, 2026-12-02; ADR-033). What goes in and what comes
 * out is the same in both, "2026-10-06" or nothing, so a page does not know which one it has.
 *
 * A Gregorian date pasted into it is read as one and shown as Jalali: the files are named by theirs.
 *
 * While it is being typed, the page is told of a whole date and of nothing less: a page that asks the server at every
 * change would otherwise ask for days nobody meant. What was left half typed is settled when the field is left.
 *
 * Like the browser's field, what is not a date counts as no date and keeps its form from being sent, and a day outside
 * the days allowed keeps the form from being sent too. Here the reason is also said, under the field, once the person
 * has finished typing.
 *
 * The calendar stands against the window, so no card or dialog cuts it off, and follows its field as the page moves.
 * It is not moved to the end of the document, so it works inside a dialog, where Escape closes the calendar and leaves
 * the dialog open.
 */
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

/** The day as a person writes it. What the page holds may come from an address typed by hand, and be no date at all. */
function written(value: string): string {
  const day = parseDay(value)
  return day ? writeDay(day) : ''
}

const text = ref(written(props.modelValue))
/** The person has finished typing: what is wrong may be said. */
const finished = ref(false)
const day = computed(() => parseDay(text.value) ?? '')

watch(
  () => props.modelValue,
  (value) => {
    if (value === day.value) return
    text.value = written(value)
    finished.value = false
  },
)

function send(value: string) {
  if (value !== props.modelValue) emit('update:modelValue', value)
}

/** A day of one digit may be half of one: «۱۴۰۵/۰۷/۱» on the way to the fourteenth. */
const WHOLE = /[0-9۰-۹٠-٩]{2}\s*$/

function onInput(event: Event) {
  text.value = (event.target as HTMLInputElement).value
  finished.value = false
  if (day.value && WHOLE.test(text.value)) send(day.value)
}

function onChange() {
  if (day.value) text.value = writeDay(day.value)
  finished.value = true
  send(day.value)
}

const problem = computed(() => {
  if (!text.value.trim()) return ''
  if (!day.value) return t('dateField.unreadable', { example: writeDay(today()) })
  if (props.min && day.value < props.min) return t('dateField.tooEarly', { date: writeDay(props.min) })
  if (props.max && day.value > props.max) return t('dateField.tooLate', { date: writeDay(props.max) })
  return ''
})

const said = computed(() => (finished.value ? problem.value : ''))

const field = ref<HTMLInputElement | null>(null)

watch([field, problem], () => field.value?.setCustomValidity(problem.value), { flush: 'post' })

const root = ref<HTMLElement | null>(null)
const trigger = ref<HTMLButtonElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const calendar = ref<InstanceType<typeof JalaliCalendar> | null>(null)
const open = ref(false)
const ownId = useId()

const GAP = 4
const EDGE = 8
const place = ref<Record<string, string>>({})

/**
 * Under the field, or above it where only there is room, its right edge on the field's: the side a Persian page starts.
 * Moved as far as it takes to be wholly in the window. A field that has left the window takes its calendar with it.
 */
function position() {
  const at = root.value?.getBoundingClientRect()
  if (!at || !panel.value) return
  if (at.bottom < 0 || at.top > window.innerHeight) {
    open.value = false
    return
  }
  const { offsetWidth: width, offsetHeight: height } = panel.value
  const inside = (wanted: number, size: number, room: number) => Math.max(EDGE, Math.min(wanted, room - size - EDGE))
  const under = at.bottom + GAP
  const fits = under + height + EDGE <= window.innerHeight || at.top - GAP - height < EDGE
  place.value = {
    left: `${inside(at.right - width, width, document.documentElement.clientWidth)}px`,
    top: `${inside(fits ? under : at.top - GAP - height, height, window.innerHeight)}px`,
  }
}

function onScroll(event: Event) {
  if (!(event.target instanceof Node && panel.value?.contains(event.target))) position()
}

function onPointerDown(event: PointerEvent) {
  if (!root.value?.contains(event.target as Node)) open.value = false
}

function listen(on: boolean) {
  const change = on ? 'addEventListener' : 'removeEventListener'
  document[change]('pointerdown', onPointerDown as EventListener)
  window[change]('scroll', onScroll, true)
  window[change]('resize', position)
}

watch(open, async (isOpen) => {
  listen(isOpen)
  if (!isOpen) return
  // Drawn once to be measured, then put in its place.
  place.value = { visibility: 'hidden' }
  await nextTick()
  position()
  await nextTick()
  calendar.value?.focus()
})

// Another language: the browser's field has no calendar of ours to leave open.
watch(locale, () => (open.value = false))

onBeforeUnmount(() => listen(false))

/** Back to the button, not the text: on a phone the text brings the keyboard up. */
function close() {
  open.value = false
  trigger.value?.focus()
}

function choose(picked: string) {
  text.value = written(picked)
  finished.value = false
  close()
  send(picked)
}

function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || !open.value) return
  event.preventDefault()
  event.stopPropagation()
  close()
}

function onFocusOut(event: FocusEvent) {
  const next = event.relatedTarget as Node | null
  if (open.value && next && !root.value?.contains(next)) open.value = false
}
</script>

<template>
  <input
    v-if="locale !== 'fa'"
    v-bind="$attrs"
    :id="id"
    type="date"
    :value="modelValue"
    :min="min"
    :max="max"
    :required="required"
    :disabled="disabled"
    :aria-label="label"
    @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)"
  />

  <div
    v-else
    ref="root"
    v-bind="$attrs"
    class="relative inline-flex items-center gap-1 has-[input:disabled]:opacity-60 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-[var(--c-accent)]"
    :style="said ? { borderColor: 'var(--c-danger)' } : undefined"
    :data-problem="said ? '' : undefined"
    @keydown="onKeydown"
    @focusout="onFocusOut"
  >
    <!-- Left to right, or the slash jumps to the other end while the date is being typed; its end is the page's start. -->
    <input
      :id="id"
      ref="field"
      type="text"
      dir="ltr"
      inputmode="numeric"
      autocomplete="off"
      size="10"
      class="min-w-0 flex-1 bg-transparent text-end outline-none placeholder:text-[var(--c-text-muted)]"
      :value="text"
      :placeholder="t('dateField.placeholder')"
      :title="gregorianTitle(day) || undefined"
      :required="required"
      :disabled="disabled"
      :aria-label="label"
      :aria-invalid="said ? 'true' : undefined"
      :aria-describedby="said ? `${ownId}-problem` : undefined"
      @input="onInput"
      @change="onChange"
      @keydown.down.prevent="open = true"
    />

    <button
      ref="trigger"
      type="button"
      class="-my-1 grid size-6 shrink-0 place-items-center rounded-[var(--radius-sm)] text-[var(--c-text-muted)] enabled:hover:text-[var(--c-text)] disabled:cursor-not-allowed"
      :disabled="disabled"
      :aria-label="t('dateField.open')"
      :title="t('dateField.open')"
      aria-haspopup="dialog"
      :aria-expanded="open"
      :aria-controls="`${ownId}-calendar`"
      @click="open = !open"
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M3 10h18M8 3v4M16 3v4" />
      </svg>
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

    <div
      v-if="open"
      :id="`${ownId}-calendar`"
      ref="panel"
      role="dialog"
      :aria-label="t('dateField.calendar')"
      class="fixed z-40 max-h-[calc(100dvh-1rem)] origin-top overflow-y-auto rounded-[var(--radius-lg)] border bg-[var(--c-surface)] p-2 text-sm text-[var(--c-text)] shadow-[var(--shadow-md)] transition-[opacity,scale] duration-(--duration-popover) ease-out starting:opacity-0 motion-safe:starting:scale-[0.97]"
      :style="place"
    >
      <JalaliCalendar ref="calendar" :value="day" :min="min" :max="max" :required="required" @choose="choose" />
    </div>
  </div>
</template>
