<script setup lang="ts">
import Icon from './Icon.vue'

withDefaults(defineProps<{ tone?: 'info' | 'warning' | 'danger' }>(), { tone: 'info' })
const surface = {
  info: 'bg-[var(--c-surface)] text-[var(--c-text-secondary)]',
  warning: 'border-[var(--c-warning)] bg-[var(--c-warning-subtle)]',
  danger: 'border-[var(--c-danger)] bg-[var(--c-danger-subtle)]',
}
const mark = {
  info: 'text-[var(--c-text-muted)]',
  warning: 'text-[var(--c-warning-text)]',
  danger: 'text-[var(--c-danger-text)]',
}
</script>

<template>
  <div
    :role="tone === 'danger' ? 'alert' : 'status'"
    class="flex min-h-[2.25rem] items-center gap-2.5 rounded-[var(--radius-md)] border px-3 py-1.5 text-base"
    :class="surface[tone]"
  >
    <Icon :name="tone === 'info' ? 'info' : 'warning'" :class="mark[tone]" />
    <div class="min-w-0 flex-1 text-pretty"><slot /></div>
    <slot name="action" />
  </div>
</template>
