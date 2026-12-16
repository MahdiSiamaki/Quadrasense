<script setup lang="ts">
import { I18nT, useI18n } from 'vue-i18n'
import { riskWarning, type RiskStatus } from '@/api/risk'
import DateText from '@/design-system/DateText.vue'

/**
 * The two states that change how a risk figure may be read: not built yet, and built but stale.
 * Said on every risk widget, because each may be the only one on a dashboard.
 */
defineProps<{ status: RiskStatus | undefined }>()
const { t } = useI18n()
</script>

<template>
  <p
    v-if="status && !status.ready"
    class="rounded-[var(--radius-md)] border bg-[var(--c-surface-sunken)] px-3 py-2 text-xs text-[var(--c-text-secondary)]"
    role="status"
  >
    <!-- The API's own sentence, English until the API's words are translated (doc 22, step 5). -->
    <bdi v-if="status.notReady">{{ status.notReady }}</bdi>
    <template v-else>{{ t('dashboard.cards.risk.notBuilt') }}</template>
  </p>
  <p
    v-else-if="status?.run?.stale"
    class="rounded-[var(--radius-md)] border border-[var(--c-warning)] bg-[var(--c-warning-subtle)] px-3 py-2 text-xs text-[var(--c-text)]"
    role="status"
  >
    <bdi>{{ riskWarning(status.run) }}</bdi>{{ ' ' }}<I18nT keypath="dashboard.cards.risk.staleUntil" scope="global">
      <template #date><DateText :value="status.run.asOf" /></template>
    </I18nT>
  </p>
</template>
