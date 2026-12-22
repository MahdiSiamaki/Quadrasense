<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { RiskOverviewRule } from '@/api/risk'
import { formatFull } from '@/lib/format'
import RiskLevelBadge from './RiskLevelBadge.vue'

/**
 * A list, by level. Each entry is judged by its own evidence (ADR-014), so one list holds both.
 * A list much longer than in the reference month is held as a whole, and says so with the two lengths.
 */
defineProps<{ count: RiskOverviewRule }>()
const { t } = useI18n()
</script>

<template>
  <template v-if="count.capped">
    <RiskLevelBadge level="Anomaly" capped compact />
    <span v-if="count.reference !== null" class="tabular text-2xs text-[var(--c-text-muted)]">
      {{ t('riskLists.reference', { n: formatFull(count.reference) }) }}
    </span>
  </template>
  <template v-else-if="count.listed">
    <RiskLevelBadge v-if="count.signals" level="RiskSignal" :count="count.signals" compact />
    <RiskLevelBadge v-if="count.anomalies" level="Anomaly" :count="count.anomalies" compact />
  </template>
  <RiskLevelBadge v-else :level="count.level" compact />
</template>
