<script setup lang="ts">
import { I18nT, useI18n } from 'vue-i18n'
import DateText from '@/design-system/DateText.vue'
import { formatFull } from '@/lib/format'

/**
 * How many entries of a list were not on it in the run before (IM-17). Nothing to say is nothing drawn.
 * `brief` leaves the day to the place it stands in, which says it once for every list.
 */
defineProps<{ count: number | null; since: string | null; brief?: boolean }>()
const { t } = useI18n()
</script>

<template>
  <span v-if="count && since" class="tabular text-xs font-medium text-[var(--c-accent)]">
    <template v-if="brief">{{ t('riskLists.newCount', { n: formatFull(count) }, count) }}</template>
    <I18nT v-else keypath="riskLists.newCountSince" :plural="count" scope="global">
      <template #n>{{ formatFull(count) }}</template>
      <template #day><DateText :value="since" /></template>
    </I18nT>
  </span>
</template>
