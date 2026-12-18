<script setup lang="ts">
import { computed, useId } from 'vue'

const props = defineProps<{
  label: string
  group?: boolean
  controlId?: string
  hideLabel?: boolean
  required?: boolean
  hint?: string
  optionalNote?: string
  error?: string | null
}>()

const generated = useId()
const id = computed(() => props.controlId ?? generated)
const description = computed(() => props.error ? id.value + '-error' : props.hint ? id.value + '-hint' : undefined)
const control = computed(() => ({
  id: id.value,
  'aria-describedby': description.value,
  'aria-invalid': props.error ? 'true' as const : undefined,
}))
</script>

<template>
  <div class="flex min-w-0 flex-col gap-(--field-gap)">
    <div class="flex items-center gap-1" :class="{ 'sr-only': hideLabel }">
      <span v-if="group" class="text-xs font-medium text-[var(--c-text-secondary)]">{{ label }}</span>
      <label v-else :for="id" class="text-xs font-medium text-[var(--c-text-secondary)]">
        <slot name="label">{{ label }}</slot>
        <span v-if="required" aria-hidden="true" class="text-[var(--c-danger-text)]">*</span>
      </label>
      <slot name="help" />
      <span v-if="optionalNote" class="ms-auto text-xs text-[var(--c-text-muted)]">{{ optionalNote }}</span>
    </div>
    <slot :control="control" />
    <p
      v-if="description"
      :id="description"
      :role="error ? 'alert' : undefined"
      class="text-xs"
      :class="error ? 'text-[var(--c-danger-text)]' : 'text-[var(--c-text-muted)]'"
    ><bdi>{{ error || hint }}</bdi></p>
  </div>
</template>
