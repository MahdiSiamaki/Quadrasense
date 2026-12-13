<script setup lang="ts">
import Icon from './Icon.vue'

/** Proposal 9: the one notice, in place of the 14 boxes written by hand. An icon, a sentence, at most one action. */
withDefaults(defineProps<{ tone?: 'info' | 'warning' | 'danger' }>(), { tone: 'info' })
const look = {
  info: 'border-[var(--c-border)] bg-[var(--c-surface)] text-[var(--c-text-secondary)] [--mark:var(--c-text-muted)]',
  warning: 'border-[var(--c-warning)] bg-[var(--c-warning-subtle)] text-[var(--c-text)] [--mark:var(--c-warning-text)]',
  danger: 'border-[var(--c-danger)] bg-[var(--c-danger-subtle)] text-[var(--c-text)] [--mark:var(--c-danger-text)]',
} as const
</script>

<template>
  <div class="flex min-h-9 items-center gap-2.5 rounded-[var(--radius-md)] border px-3 py-1.5 text-sm" :class="look[tone]" :role="tone === 'danger' ? 'alert' : 'status'">
    <Icon :name="tone === 'info' ? 'info' : 'warning'" class="text-(--mark)" />
    <p class="min-w-0 flex-1 text-pretty"><slot /></p>
    <slot name="action" />
  </div>
</template>
