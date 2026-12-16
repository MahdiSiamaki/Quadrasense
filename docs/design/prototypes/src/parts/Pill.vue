<script setup lang="ts">
/**
 * Proposal 9: the one status pill, in place of the 26 written by hand. A dot and words, never a colour alone. `dot` is off only
 * where the words name a kind and not a state: a dashboard that is a template, or one's own.
 */
withDefaults(defineProps<{ tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'accent'; dot?: boolean }>(), { tone: 'neutral', dot: true })
const look = {
  neutral: ['bg-[var(--c-surface-sunken)] text-[var(--c-text-secondary)]', 'bg-[var(--c-text-muted)]'],
  success: ['bg-[var(--c-success-subtle)] text-[var(--c-success-text)]', 'bg-[var(--c-success)]'],
  warning: ['bg-[var(--c-warning-subtle)] text-[var(--c-warning-text)]', 'bg-[var(--c-warning)]'],
  danger: ['bg-[var(--c-danger-subtle)] text-[var(--c-danger-text)]', 'bg-[var(--c-danger)]'],
  accent: ['bg-[var(--c-accent-subtle)] text-[var(--c-accent)]', 'bg-[var(--c-accent)]'],
} as const
</script>

<template>
  <span class="tabular inline-flex h-5 items-center gap-1.5 rounded-full px-2 text-xs font-medium whitespace-nowrap" :class="look[tone][0]">
    <span v-if="dot" class="size-1.5 rounded-full" :class="look[tone][1]" aria-hidden="true" />
    <span><slot /></span>
  </span>
</template>
