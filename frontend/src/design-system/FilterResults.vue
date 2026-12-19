<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { formatFull } from '@/lib/format'

defineProps<{ count?: number; pending?: boolean; failed?: boolean; revision?: string | number }>()
const { t } = useI18n()
</script>

<template>
  <div class="sr-only" role="status" aria-atomic="true">
    <span v-if="count != null && !pending && !failed" :key="revision">{{ t('filterBar.results', { n: formatFull(count) }) }}</span>
  </div>
  <div v-if="$slots.default" class="min-w-0" :aria-busy="pending" :class="{ 'opacity-60': pending && count != null }"><slot /></div>
</template>
