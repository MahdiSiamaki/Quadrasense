<script setup lang="ts">
import { computed, useId } from 'vue'
import { useI18n } from 'vue-i18n'

/**
 * A switch.
 *
 * A real `<button role="switch">` with `aria-checked`, not a styled checkbox: a screen reader
 * then announces "on"/"off" rather than "checked", which is what the control actually means when
 * it enables or disables an account.
 *
 * The state is always spelled out next to it as well. A toggle whose only signal is its position
 * is ambiguous at a glance - people genuinely disagree about which side means on - and this one
 * controls whether a person can sign in.
 *
 * In Persian the knob starts on the right and moves left, as the page reads.
 */
const props = withDefaults(
  defineProps<{
    modelValue: boolean
    label: string
    description?: string
    onLabel?: string
    offLabel?: string
    disabled?: boolean
    /** Paints the "on" state in the success colour, for switches that grant something. */
    tone?: 'accent' | 'success'
  }>(),
  { onLabel: undefined, offLabel: undefined, disabled: false, tone: 'accent' },
)

const { t } = useI18n()
const shownOn = computed(() => props.onLabel ?? t('common.on'))
const shownOff = computed(() => props.offLabel ?? t('common.off'))

const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()

const id = useId()
</script>

<template>
  <div class="flex items-start justify-between gap-4">
    <div class="min-w-0">
      <!-- for + the switch's id: clicking the words toggles it, not only the 36x20px track. -->
      <label
        :id="`${id}-label`"
        :for="id"
        class="text-sm font-medium"
        :class="disabled ? 'cursor-not-allowed' : 'cursor-pointer'"
      >
        {{ label }}
      </label>
      <p v-if="description" class="mt-0.5 text-xs text-[var(--c-text-muted)]">
        {{ description }}
      </p>
    </div>

    <div class="flex shrink-0 items-center gap-2">
      <span
        class="tabular text-xs font-medium"
        :style="{
          color: modelValue
            ? tone === 'success'
              ? 'var(--c-success-text)'
              : 'var(--c-accent)'
            : 'var(--c-text-muted)',
        }"
      >
        {{ modelValue ? shownOn : shownOff }}
      </span>

      <button
        :id="id"
        type="button"
        role="switch"
        :aria-checked="modelValue"
        :aria-labelledby="`${id}-label`"
        :disabled="disabled"
        class="relative inline-grid h-[1.5rem] w-[2.25rem] shrink-0 place-items-center rounded-full disabled:cursor-not-allowed disabled:opacity-50"
        @click="emit('update:modelValue', !modelValue)"
      >
        <span
          aria-hidden="true"
          class="relative h-[1.25rem] w-full rounded-full border transition-colors"
          :style="{
            backgroundColor: modelValue ? tone === 'success' ? 'var(--c-success)' : 'var(--c-accent)' : 'var(--c-surface-sunken)',
            borderColor: modelValue ? 'transparent' : 'var(--c-control)',
          }"
        >
          <span
            class="absolute top-[0.125rem] start-[0.125rem] size-[0.875rem] rounded-full bg-white shadow-[var(--shadow-xs)] transition-transform duration-150 ease-in-out motion-reduce:transition-none"
            :class="modelValue ? 'translate-x-[1rem] rtl:-translate-x-[1rem]' : 'translate-x-0'"
          />
        </span>
      </button>
    </div>
  </div>
</template>
