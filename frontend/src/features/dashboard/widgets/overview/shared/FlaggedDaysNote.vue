<script setup lang="ts">
import { I18nT, useI18n } from 'vue-i18n'
import { formatFull } from '@/lib/format'
import { useReportMode } from '@/lib/report-mode'

withDefaults(defineProps<{ days: number; grain?: 'day' | 'week' | 'month'; buckets?: number }>(), {
  grain: 'day',
  buckets: 0,
})
const { t } = useI18n()
const messages = useReportMode() ? 'dashboard.cards.days.flagged.report' : 'dashboard.cards.days.flagged'
</script>

<template>
  <p v-if="days">
    <I18nT v-if="grain === 'day'" :keypath="`${messages}.byDay`" scope="global">
      <template #count>
        <strong>{{ t('dashboard.cards.days.flagged.days', { n: formatFull(days) }, days) }}</strong>
      </template>
    </I18nT>
    <I18nT v-else :keypath="`${messages}.${grain === 'week' ? 'byWeek' : 'byMonth'}`" :plural="buckets" scope="global">
      <template #count>
        <strong>{{ t(`dashboard.cards.days.flagged.${grain}s`, { n: formatFull(buckets) }, buckets) }}</strong>
      </template>
      <template #days>{{ t('dashboard.cards.days.flagged.dayCount', { n: formatFull(days) }, days) }}</template>
    </I18nT>
  </p>
</template>
