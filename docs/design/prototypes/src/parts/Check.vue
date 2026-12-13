<script setup lang="ts">
import Icon from './Icon.vue'

/** A checkbox as tall as the controls beside it, so a row of filters has one line. */
defineProps<{ label: string; disabled?: boolean }>()
const value = defineModel<boolean>({ required: true })
</script>

<template>
  <label class="inline-flex h-(--control-h) items-center gap-2 text-sm" :class="disabled ? 'cursor-not-allowed text-[var(--c-text-muted)]' : 'cursor-pointer'">
    <span class="relative grid size-4 place-items-center">
      <input v-model="value" type="checkbox" :disabled="disabled" class="peer absolute -inset-1 z-1 cursor-[inherit] opacity-0" />
      <span class="absolute inset-0 rounded-[var(--radius-sm)] border border-[var(--c-control)] bg-[var(--c-surface)] peer-checked:border-[var(--c-accent)] peer-checked:bg-[var(--c-accent)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--c-accent)] peer-disabled:opacity-50" />
      <Icon name="check" :size="12" class="relative text-[var(--c-accent-text)] opacity-0 peer-checked:opacity-100" />
    </span>
    {{ label }}
  </label>
</template>
