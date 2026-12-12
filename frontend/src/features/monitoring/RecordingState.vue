<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import DateText from '@/design-system/DateText.vue'
import { formatFull } from '@/lib/format'
import type { ArchiveRange, Recording } from './archive'
import { computed } from 'vue'
const props = defineProps<{ recording: Recording; range?: ArchiveRange }>()
const { t } = useI18n()
const lastMinute = computed(() => props.range && new Date(Date.parse(props.range.to) - 1).toISOString())
</script>

<template>
  <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--c-text-secondary)]">
    <span v-if="range">{{ t('logs.time') }} · <DateText :value="range.from" as="datetime" /> – <DateText :value="lastMinute" as="datetime" /></span>
    <span v-if="recording.retrying" role="status" class="font-medium text-[var(--c-warning-text)]">{{ t('archive.retrying') }}</span>
    <span v-else-if="recording.lastCommit" class="text-[var(--c-success-text)]">
      {{ t('archive.saved') }} <DateText :value="recording.lastCommit" as="time" />
    </span>
    <span v-else>{{ t('archive.waiting') }}</span>
    <span v-if="recording.pending">{{ t('archive.pending', { n: formatFull(recording.pending) }) }}</span>
    <span v-if="recording.dropped" role="alert" class="text-[var(--c-danger-text)]">{{ t('archive.dropped', { n: formatFull(recording.dropped) }) }}</span>
  </div>
</template>
