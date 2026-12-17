<script setup lang="ts">
import { computed } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { CHECK_LABELS, RULE_TITLES, RULE_UNITS, type RiskRule } from '@/api/risk'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import DateText from '@/design-system/DateText.vue'
import RiskLevelBadge from '@/features/risk/RiskLevelBadge.vue'
import type { WidgetViewProps } from '@/features/dashboard/types/widget'
import { formatDateTimeBoth, formatFull } from '@/lib/format'
import type { RiskStatusConfig } from './config'
import RiskNotice from './RiskNotice.vue'
import { useRiskSource } from './shared'

/**
 * Whether the risk figures can be read, and as of when: data through, the published run and its
 * staleness, the rule set's version, and optionally the rules themselves - windows, thresholds and
 * what holds a rule at anomaly. Names nobody.
 */
const props = defineProps<WidgetViewProps<RiskStatusConfig>>()
const { t } = useI18n()

const { status } = useRiskSource(props)
const data = computed(() => status.data.value)

/** The feed checks that hold a rule at anomaly, as a list in the reader's language. */
function checks(codes: string[]): string {
  return codes.map((c) => CHECK_LABELS[c] ?? c).join(t('lists.separator'))
}

function heldBy(r: RiskRule) {
  if (!r.cappingChecks.length) return '—'
  if (!r.flaggedDays.length) return checks(r.cappingChecks)
  return t('dashboard.cards.risk.status.flagged', {
    checks: checks(r.cappingChecks), n: formatFull(r.flaggedDays.length),
  }, r.flaggedDays.length)
}
</script>

<template>
  <div class="flex h-full min-h-0 flex-col gap-3">
    <AsyncBoundary
      class="min-h-0 flex-1"
      :is-loading="status.isPending.value"
      :is-error="status.isError.value"
      :error="status.error.value"
      min-height="5rem"
      gap="none"
      @retry="status.refetch()"
    >
      <template v-if="data">
        <div class="wide-cell flex flex-wrap gap-2 text-xs text-[var(--c-text-secondary)]">
          <span v-if="data.dataThrough" class="tabular inline-flex items-center rounded-full border px-2.5 py-1 whitespace-nowrap">
            <I18nT keypath="dashboard.cards.risk.status.dataThrough" tag="span" scope="global">
              <template #date><DateText :value="data.dataThrough" /></template>
            </I18nT>
          </span>
          <span
            v-if="data.run"
            class="tabular inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 whitespace-nowrap"
            :title="t('dashboard.cards.risk.status.published', { time: formatDateTimeBoth(data.run.publishedAt) })"
          >
            <span class="size-1.5 shrink-0 rounded-full" :class="data.run.stale ? 'bg-[var(--c-warning)]' : 'bg-[var(--c-success)]'" aria-hidden="true" />
            <I18nT :keypath="data.run.stale ? 'dashboard.cards.risk.status.asOfStale' : 'dashboard.cards.risk.status.asOf'" tag="span" scope="global">
              <template #date><DateText :value="data.run.asOf" /></template>
            </I18nT>
          </span>
          <span class="tabular inline-flex items-center rounded-full border px-2.5 py-1 whitespace-nowrap" :title="t('dashboard.cards.risk.status.rulesTitle')">
            <!-- A version is a code: it keeps its own direction. -->
            <I18nT keypath="dashboard.cards.risk.status.rules" tag="span" scope="global">
              <template #version><bdi>{{ data.ruleSetVersion }}</bdi></template>
            </I18nT>
          </span>
          <span v-if="!data.calibrated" class="inline-flex items-center rounded-full border px-2.5 py-1">
            {{ t('dashboard.cards.risk.status.notCalibrated') }}
          </span>
        </div>

        <RiskNotice :status="data" />

        <div v-if="instance.config.showRules && data.ready" class="min-h-0 flex-1">
          <table class="w-full text-xs">
            <thead class="bg-[var(--c-surface-sunken)] text-start text-xs text-[var(--c-text-muted)]">
              <tr>
                <th scope="col" class="px-2 py-1.5 font-medium">{{ t('dashboard.cards.risk.status.column.rule') }}</th>
                <th scope="col" class="wide-cell px-2 py-1.5 font-medium">{{ t('dashboard.cards.risk.status.column.window') }}</th>
                <th scope="col" class="px-2 py-1.5 text-end font-medium">{{ t('dashboard.cards.risk.status.column.moreThan') }}</th>
                <th scope="col" class="px-2 py-1.5 font-medium">{{ t('dashboard.cards.risk.status.column.atMost') }}</th>
                <th scope="col" class="wide-cell px-2 py-1.5 font-medium">{{ t('dashboard.cards.risk.status.column.heldBy') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in data.rules" :key="r.rule" class="border-t align-top">
                <td class="px-2 py-1.5">
                  <span class="font-medium text-[var(--c-text)]">{{ RULE_TITLES[r.rule] ?? r.rule }}</span>
                  <span class="narrow-cell hidden text-xs text-[var(--c-text-secondary)]">{{ heldBy(r) }}</span>
                  <span class="wide-cell block text-xs text-[var(--c-text-muted)]">{{ RULE_UNITS[r.rule] ?? r.unit }}</span>
                </td>
                <td class="wide-cell tabular px-2 py-1.5 whitespace-nowrap">
                  <template v-if="r.windowFrom">
                    <I18nT keypath="dashboard.cards.risk.status.window" :plural="r.windowDays ?? 0" scope="global">
                      <template #n>{{ formatFull(r.windowDays ?? 0) }}</template>
                      <template #date><DateText :value="r.windowTo" /></template>
                    </I18nT>
                    <span class="block text-xs text-[var(--c-text-muted)]">{{
                      t('dashboard.cards.risk.status.withData', { withData: formatFull(r.daysWithData ?? 0), n: formatFull(r.windowDays ?? 0) })
                    }}</span>
                  </template>
                  <template v-else>{{ t('dashboard.cards.risk.status.allTime') }}</template>
                </td>
                <td class="tabular px-2 py-1.5 text-end">
                  <template v-if="r.threshold !== null">
                    <template v-if="r.tacsThreshold !== null">{{
                      t('dashboard.cards.risk.status.tacs', { threshold: formatFull(r.threshold), tacs: formatFull(r.tacsThreshold) })
                    }}</template>
                    <template v-else>{{ formatFull(r.threshold) }}</template>
                  </template>
                  <span v-else class="text-[var(--c-text-muted)]">{{ t('dashboard.cards.risk.status.notCalibratedShort') }}</span>
                </td>
                <td class="px-2 py-1.5"><RiskLevelBadge :level="r.ceiling" compact /></td>
                <td class="wide-cell px-2 py-1.5 text-xs text-[var(--c-text-secondary)]">{{ heldBy(r) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </AsyncBoundary>
    <p class="shrink-0 text-xs text-[var(--c-text-secondary)]">{{ t('dashboard.cards.risk.observedLevel') }}</p>
  </div>
</template>
