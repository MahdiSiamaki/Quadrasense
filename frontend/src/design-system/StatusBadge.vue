<script setup lang="ts">
import { computed } from 'vue'
import { statusLabel, statusTone, type ImportStatus } from '@/api/imports'

/** Import callers keep their status mapping. Other callers provide the visible words. */
const props = withDefaults(defineProps<{
  status?: ImportStatus
  tone?: 'neutral' | 'accent' | 'warning' | 'success' | 'danger'
  dot?: boolean
  compact?: boolean
}>(), { tone: 'neutral', dot: true })

const kind = computed(() => props.status ? statusTone(props.status) : props.tone)
const styles: Record<string, { bg: string; fg: string; dot: string }> = {
  success: { bg: 'var(--c-success-subtle)', fg: 'var(--c-success-text)', dot: 'var(--c-success)' },
  warning: { bg: 'var(--c-warning-subtle)', fg: 'var(--c-warning-text)', dot: 'var(--c-warning)' },
  danger: { bg: 'var(--c-danger-subtle)', fg: 'var(--c-danger-text)', dot: 'var(--c-danger)' },
  accent: { bg: 'var(--c-accent-subtle)', fg: 'var(--c-accent)', dot: 'var(--c-accent)' },
  neutral: {
    bg: 'var(--c-surface-sunken)',
    fg: 'var(--c-text-secondary)',
    dot: 'var(--c-text-muted)',
  },
}

const style = computed(() => styles[kind.value === 'running' ? 'accent' : kind.value] ?? styles['neutral']!)
</script>

<template>
  <span
    class="tabular inline-flex h-[calc(1.25rem*var(--text-scale))] items-center gap-[0.375rem] rounded-full text-xs whitespace-nowrap"
    :class="[
      compact ? 'px-[0.375rem]' : 'px-[0.5rem]',
      // Failed and Quarantined share a colour; the weight is what tells a failure apart.
      status === 'Failed' ? 'font-semibold' : 'font-medium',
    ]"
    :style="{ backgroundColor: style.bg, color: style.fg }"
  >
    <span
      v-if="dot"
      class="size-[0.375rem] shrink-0 rounded-full"
      :class="kind === 'running' ? 'animate-pulse' : ''"
      :style="{ backgroundColor: style.dot }"
      aria-hidden="true"
    />
    <slot>{{ status ? statusLabel(status) : '' }}</slot>
  </span>
</template>
