<script setup lang="ts">
import { I18nT, useI18n } from 'vue-i18n'
import { computed, watch } from 'vue'
import { ApiError } from '@/api/client'
import { useRiskEntity, columnLabel, riskReason } from '@/api/risk'
import DateText from '@/design-system/DateText.vue'
import { formatFull } from '@/lib/format'
import RiskLevelBadge from './RiskLevelBadge.vue'
import RiskMeasure from './RiskMeasure.vue'

const { t } = useI18n()

/**
 * One entity's risk verdicts, exactly as the server wrote them.
 *
 * Shown inside the entity panel to holders of risk.view. Before calibration, or without the lookup
 * permission of the entity's kind, it says so in one line rather than failing the panel around it.
 */
const props = defineProps<{ identifier: string }>()

const entity = useRiskEntity()
watch(
  () => props.identifier,
  (identifier) => entity.mutate(identifier),
  { immediate: true },
)

const data = computed(() => entity.data.value ?? null)
const unavailable = computed(() => {
  const e = entity.error.value
  if (!e) return null
  if (e instanceof ApiError && e.status === 400) return t('screens.risk.riskMeasuresExistForNumbersSIMsAnd')
  return e instanceof ApiError ? (e.problem?.detail ?? e.problem?.title ?? e.message) : t('screens.risk.riskMeasuresCouldNotBeLoaded')
})

const KIND: Record<string, string> = { get msisdn() { return t('service.numberName') }, get imsi() { return t('screens.explorer.sim') }, get imei() { return t('dashboard.cards.risk.list.kind.imei') } }
// Singular and plural, so a count of one reads "1 IMEI" and not "1 IMEI(s)".
function family(name: string, count: number): string {
  if (name === 'Number') return t(count === 1 ? 'service.numberName' : 'service.numberPlural')
  if (name === 'Imei') return t(count === 1 ? 'dashboard.cards.risk.list.kind.imei' : 'risk.rules.HighDeviceCount30.unit')
  if (name === 'Sim') return t(count === 1 ? 'screens.explorer.sim' : 'dashboard.cards.risk.deviceTypes.unit.sims')
  return name
}
</script>

<template>
  <section class="flex flex-col gap-2" :aria-label="t('nav.risk')">
    <div class="flex items-center justify-between gap-2">
      <h3 class="text-xs font-semibold text-[var(--c-text)]">{{ t('nav.risk') }}</h3>
      <RiskLevelBadge v-if="data?.stored" :level="data.level" compact />
    </div>

    <p v-if="entity.isPending.value" class="text-2xs text-[var(--c-text-muted)]">{{ t('dashboard.sharing.loading') }}</p>
    <p v-else-if="unavailable" class="text-2xs text-[var(--c-text-muted)]">{{ unavailable }}</p>

    <template v-else-if="data">
      <p v-if="!data.stored" class="text-2xs text-[var(--c-text-secondary)]">
        <I18nT keypath="screens.risk.noneAboveFloor" scope="global">
          <template #day><DateText :value="data.asOf" /></template>
        </I18nT>
      </p>
      <template v-else>
        <p v-if="!data.assessable" class="text-2xs text-[var(--c-text-secondary)]">
          {{ t('screens.risk.mostOfItsEvidenceWasSetAside') }}
        </p>
        <ul class="flex flex-col gap-1.5">
          <li v-for="r in data.reasons" :key="r.rule" class="flex items-start gap-2 text-2xs text-[var(--c-text-secondary)]">
            <RiskLevelBadge :level="r.level" compact class="mt-px" />
            <span>{{ riskReason(r) }}</span>
          </li>
        </ul>
        <dl class="grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 text-2xs">
          <template v-for="c in data.columns" :key="c.name">
            <dt v-if="data.values[c.name] !== undefined" class="text-[var(--c-text-muted)]">{{ columnLabel(c) }}</dt>
            <dd v-if="data.values[c.name] !== undefined" class="tabular text-end text-[var(--c-text)]"><RiskMeasure :value="data.values[c.name]" :type="c.type" /></dd>
          </template>
        </dl>
      </template>
      <!-- For information, beside the rules: what the data shows about the IMEI itself (NF-04). -->
      <p v-if="data.imeiClass" class="text-2xs text-[var(--c-text-secondary)]">
        {{ t('imeiClasses.one') }}: <span class="font-medium text-[var(--c-text)]">{{ t(`imeiClasses.name.${data.imeiClass.class}`) }}</span>
        <template v-if="data.imeiClass.class !== 'nothing'"> · {{ t(`imeiClasses.why.${data.imeiClass.class}`, { n: formatFull(data.imeiClass.limit) }) }}</template>
      </p>
      <div v-if="data.pattern === 'SuspiciousPattern'" class="flex flex-col gap-1 rounded-[var(--radius-md)] bg-[var(--c-warning-subtle)] px-3 py-2">
        <RiskLevelBadge level="SuspiciousPattern" compact class="w-fit" />
        <p class="text-2xs text-[var(--c-text)]">
          <I18nT keypath="screens.risk.linkedSignals" scope="global">
            <template #kind>{{ KIND[data.kind] }}</template>
            <template #day><DateText :value="data.asOf" /></template>
          </I18nT>
        </p>
      </div>
      <p v-if="data.linked.length" class="text-2xs text-[var(--c-text-secondary)]">
        {{ t('screens.risk.boundInThe30DaysWithStored') }}
        <template v-for="(l, i) in data.linked" :key="l.family">
          {{ i > 0 ? '; ' : '' }}{{ formatFull(l.stored) }} {{ family(l.family, l.stored) }}
          <template v-if="l.riskSignals || l.anomalies">
            ({{ [l.riskSignals ? t('screens.risk.atRiskSignal', { v0: formatFull(l.riskSignals) }) : '', l.anomalies ? t('screens.risk.atAnomaly', { v0: formatFull(l.anomalies) }) : ''].filter(Boolean).join(', ') }})
          </template>
        </template>.
      </p>
      <p class="text-2xs text-[var(--c-text-muted)]">
  <I18nT keypath="screens.risk.versionAsOf" scope="global">
    <template #version><bdi dir="ltr">{{ data.ruleSetVersion }}</bdi></template>
    <template #day><DateText :value="data.asOf" /></template>
  </I18nT>
</p>
    </template>
  </section>
</template>
