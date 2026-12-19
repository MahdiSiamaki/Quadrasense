<script setup lang="ts">
import { useCardWarning } from '../../composables/cardWarnings'
import Notice from '@/design-system/Notice.vue'
import { I18nT, useI18n } from 'vue-i18n'
import { riskReadiness, riskWarning, type RiskStatus } from '@/api/risk'
import DateText from '@/design-system/DateText.vue'

/**
 * The two states that change how a risk figure may be read: not built yet, and built but stale.
 * Identical warnings share a notice only within the same dashboard or report page.
 */
const props = defineProps<{ status: RiskStatus | undefined; summary?: boolean }>()
const shared = props.summary ? false : useCardWarning(() => props.status)
const { t } = useI18n()
</script>

<template>
  <Notice v-if="!shared && status && !status.ready">
    <bdi v-if="status.notReady">{{ riskReadiness(status) }}</bdi>
    <template v-else>{{ t('dashboard.cards.risk.notBuilt') }}</template>
  </Notice>
  <Notice v-else-if="!shared && status?.run?.stale" tone="warning">
    <I18nT v-if="summary && status.run.staleCode === 'risk.measuresChanged'" keypath="dashboard.card.staleRisk" scope="global">
      <template #date><DateText :value="status.run.asOf" /></template>
    </I18nT>
    <template v-else>
      <bdi>{{ riskWarning(status.run) }}</bdi>{{ ' ' }}<I18nT keypath="dashboard.cards.risk.staleUntil" scope="global">
        <template #date><DateText :value="status.run.asOf" /></template>
      </I18nT>
    </template>
  </Notice>
</template>
