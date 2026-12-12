<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { formatBytes, isolated } from '@/lib/format'
import ProgressBar from '@/design-system/ProgressBar.vue'
import { percent, severity, type Capacity } from './monitor'
defineProps<{ label: string; space?: Capacity | null; note?: string }>()
const { t } = useI18n()
</script>

<template>
  <div class="space-y-2 py-4">
    <template v-if="space">
      <ProgressBar :label="label" :percent="percent(space)" :tone="percent(space) >= 95 ? 'danger' : percent(space) >= 85 ? 'warning' : 'accent'"
        :detail="t('monitor.' + severity(percent(space)))" />
      <div class="flex flex-wrap justify-between gap-2 text-xs text-[var(--c-text-secondary)]">
        <span>{{ t('monitor.used', { used: isolated(formatBytes(space.totalBytes - space.availableBytes)), total: isolated(formatBytes(space.totalBytes)) }) }}</span>
        <strong class="font-medium text-[var(--c-text)]">{{ t('monitor.free', { amount: isolated(formatBytes(space.availableBytes)) }) }}</strong>
      </div>
    </template>
    <p v-else class="flex justify-between gap-2 text-sm"><span>{{ label }}</span><span>{{ t('monitor.unknown') }}</span></p>
    <p v-if="note" class="text-xs text-[var(--c-text-muted)]">{{ note }}</p>
  </div>
</template>
