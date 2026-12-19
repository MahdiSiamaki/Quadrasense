<script setup lang="ts" generic="T extends string | boolean">
import { ref } from 'vue'

/** A radio group. Arrows focus and choose the next enabled value in reading order. */
export interface SegmentOption<V> {
  value: V
  label: string
  /**
   * Why it cannot be chosen; null or absent when it can. Screen readers hear it with the option; the page says it beside
   * the control, in words or a help tip - never in a note only a pointer finds (R26).
   */
  disabled?: string | null
  /** The language of the label when it is not the page's: a language named in its own words. */
  lang?: string
}

const props = withDefaults(
  defineProps<{
    modelValue: T
    options: SegmentOption<T>[]
    /** Names the group for assistive technology; every group has one. */
    label: string
    /** As wide as its container, the options sharing it: a column of choices, as in the account menu. */
    block?: boolean
    size?: 'sm' | 'md'
    /** Tall enough for a finger, 36 px against 24: in the phone's drawer. */
    tall?: boolean
  }>(),
  { block: false, tall: false, size: 'md' },
)

const emit = defineEmits<{ 'update:modelValue': [value: T] }>()

const group = ref<HTMLElement | null>(null)

/**
 * The button for an option, read from the DOM when needed. Not a ref array: Vue does not promise
 * its order, and refs kept by index go stale when a leading option is removed.
 */
const button = (index: number): HTMLButtonElement | undefined =>
  group.value?.querySelectorAll<HTMLButtonElement>(':scope > button')[index]

const isOn = (option: SegmentOption<T>): boolean => option.value === props.modelValue
const isDisabled = (option: SegmentOption<T>): boolean => !!option.disabled

/** The one option in the Tab order: the chosen one, or the first enabled if none is chosen. */
function tabStop(index: number): boolean {
  const chosen = props.options.findIndex((o) => isOn(o) && !isDisabled(o))
  return index === (chosen >= 0 ? chosen : props.options.findIndex((o) => !isDisabled(o)))
}

function choose(option: SegmentOption<T>) {
  if (isDisabled(option) || isOn(option)) return
  emit('update:modelValue', option.value)
}

/** Whether the options run from the right: what the page says, or a part of it that says otherwise. */
const rightToLeft = (): boolean => group.value?.closest('[dir]')?.getAttribute('dir') === 'rtl'

function onKeydown(event: KeyboardEvent, index: number) {
  // Alt+Arrow is the browser's Back and Forward; Ctrl and Meta combinations are not ours either.
  if (event.altKey || event.ctrlKey || event.metaKey) return
  const enabled = props.options.map((o, i) => (isDisabled(o) ? -1 : i)).filter((i) => i >= 0)
  if (enabled.length === 0) return
  // From a disabled option (a mouse click can focus one), the nearest enabled one that way.
  const after = enabled.find((i) => i > index) ?? enabled[0]
  const before = [...enabled].reverse().find((i) => i < index) ?? enabled[enabled.length - 1]
  let next: number | undefined
  switch (event.key) {
    case 'ArrowRight':
      next = rightToLeft() ? before : after
      break
    case 'ArrowLeft':
      next = rightToLeft() ? after : before
      break
    case 'ArrowDown':
      next = after
      break
    case 'ArrowUp':
      next = before
      break
    case 'Home':
      next = enabled[0]
      break
    case 'End':
      next = enabled[enabled.length - 1]
      break
    default:
      return
  }
  event.preventDefault()
  if (next === undefined) return
  button(next)?.focus()
  const option = props.options[next]
  if (option) choose(option)
}

const key = (value: T): string => String(value)
</script>

<template>
  <!--
    The frame is rounded and clips, so the buttons need no radius of their own (rounded-none also
    stops the base focus rule rounding single corners into notches), and the focus ring is drawn
    inside the button (-outline-offset-2), where the clip cannot hide it.
  -->
  <div
    ref="group"
    class="flex-wrap overflow-hidden relative rounded-[var(--radius-md)] after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:border after:border-[var(--c-control)]"
    :class="block ? 'flex w-full' : 'inline-flex max-w-full'"
    role="radiogroup"
    :aria-label="label"
  >
    <button
      v-for="(option, index) in options"
      :key="key(option.value)"
      type="button"
      role="radio"
      :aria-checked="isOn(option)"
      :aria-disabled="isDisabled(option) || undefined"
      :tabindex="tabStop(index) ? 0 : -1"
      :aria-description="option.disabled || undefined"
      :lang="option.lang"
      class="rounded-none px-2.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--c-accent)] aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
      :class="[
        block ? 'flex-1' : '',
        tall ? 'h-9' : size === 'sm' ? 'h-(--control-h-sm)' : 'h-(--control-h)',
        isOn(option)
          ? 'bg-[var(--c-accent-subtle)] text-[var(--c-accent)]'
          : 'bg-[var(--c-surface)] text-[var(--c-text-secondary)] not-aria-disabled:hover:bg-[var(--c-surface-hover)]',
      ]"
      @click="choose(option)"
      @keydown="onKeydown($event, index)"
    >
      {{ option.label }}
    </button>
  </div>
</template>
