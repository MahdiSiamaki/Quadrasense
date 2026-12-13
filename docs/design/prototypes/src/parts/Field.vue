<script setup lang="ts">
import { useId } from 'vue'

/** Proposal 3: a control with its label, its hint and its error, always the same distance apart. */
defineProps<{ label: string; hint?: string; error?: string; hideLabel?: boolean }>()
const id = useId()
</script>

<template>
  <div class="flex min-w-0 flex-col gap-(--field-gap)">
    <div class="flex items-center gap-1" :class="hideLabel ? 'sr-only' : ''">
      <label :for="id" class="text-xs font-medium text-[var(--c-text-secondary)]">{{ label }}</label>
      <slot name="help" />
    </div>
    <slot :id="id" :described="error || hint ? `${id}-note` : undefined" :invalid="!!error" />
    <p v-if="error || hint" :id="`${id}-note`" class="flex items-center gap-1 text-xs" :class="error ? 'text-[var(--c-danger-text)]' : 'text-[var(--c-text-muted)]'" :role="error ? 'alert' : undefined">
      {{ error || hint }}
    </p>
  </div>
</template>
