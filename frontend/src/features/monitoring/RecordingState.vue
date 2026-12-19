<script setup lang="ts">
import Notice from '@/design-system/Notice.vue'
import { useI18n } from 'vue-i18n'
import DateText from '@/design-system/DateText.vue'
import { formatFull } from '@/lib/format'
import type { ArchiveRange, Recording } from './archive'
import { computed } from 'vue'
const props = defineProps<{ quiet?: boolean; recording: Recording; range?: ArchiveRange }>()
const { t } = useI18n()
const lastMinute = computed(() => props.range && new Date(Date.parse(props.range.to) - 1).toISOString())
</script>

<template>
  <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--c-text-secondary)]">
    <span v-if="range">{{ t('logs.time') }} · <DateText :value="range.from" as="datetime" /> – <DateText :value="lastMinute" as="datetime" /></span>
    <Notice v-if="recording.retrying && !quiet" tone="warning">{{ t('archive.retrying') }}</Notice>
    <span v-else-if="!recording.retrying && recording.lastCommit" class="text-[var(--c-success-text)]">
      {{ t('archive.saved') }} <DateText :value="recording.lastCommit" as="time" />
    </span>
    <span v-else-if="!recording.retrying">{{ t('archive.waiting') }}</span>
    <span v-if="recording.pending">{{ t('archive.pending', { n: formatFull(recording.pending) }) }}</span>
    <Notice v-if="recording.dropped && !quiet" tone="danger">{{ t('archive.dropped', { n: formatFull(recording.dropped) }) }}</Notice>
  </div>
</template>
