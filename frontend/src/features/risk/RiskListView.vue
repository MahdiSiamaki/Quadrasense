<script setup lang="ts">
import { plain } from '@/lib/jalali'
import { param, useFilterAddress } from '@/lib/useFilterAddress'
import Select from '@/design-system/Select.vue'
import TextField from '@/design-system/TextField.vue'
import Field from '@/design-system/Field.vue'
import FilterResults from '@/design-system/FilterResults.vue'
import FilterBar from '@/design-system/FilterBar.vue'
import { I18nT, useI18n } from 'vue-i18n'
import { computed, ref, shallowRef, watch } from 'vue'
import { ApiError, saveFile } from '@/api/client'
import {
  CHECK_LABELS,
  RULE_TITLES,
  RULE_UNITS,
  riskReason,
  riskDeviceBasis,
  columnLabel,
  useRiskExport,
  useRiskList,
  type RiskListResult,
  type RiskRule,
  type RiskView,
} from '@/api/risk'
import Button from '@/design-system/Button.vue'
import DateText from '@/design-system/DateText.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import Pagination from '@/design-system/Pagination.vue'
import { formatFull } from '@/lib/format'
import ColumnHeading from './ColumnHeading.vue'
import RiskLevelBadge from './RiskLevelBadge.vue'
import RiskDistributionChart from './RiskDistributionChart.vue'
import RiskDailyChart from './RiskDailyChart.vue'
import RiskMeasure from './RiskMeasure.vue'
import DimensionTable from '@/design-system/DimensionTable.vue'
import SegmentedControl from '@/design-system/SegmentedControl.vue'
import { useRiskDaily, useRiskDeviceTypes, useRiskDistribution } from '@/api/risk'

const { t, locale } = useI18n()

/**
 * One family's lists: pick a rule, see who is over its threshold, open one.
 *
 * The threshold box starts at the configured value and may be changed for this view only - the
 * server audits the number and never saves it. Below the storage floor it refuses, and says so.
 * The data-quality view lists what crossed only through feed defects, in neutral colours and under
 * a caption that says it is not behaviour.
 */
const props = defineProps<{ rules: RiskRule[]; canExport: boolean; deviceTypes: string[] }>()
const emit = defineEmits<{ drill: [identifier: string] }>()

const selected = ref(props.rules[0]?.rule ?? '')
const rule = computed(() => props.rules.find((r) => r.rule === selected.value) ?? props.rules[0])
const view = ref<RiskView>('risk')
const threshold = ref<number | null>(null)
const tacsThreshold = ref<number | null>(null)
const page = ref(1)
const pageSize = ref(50)
/** One GSMA device type, or '' for all. Not offered for numbers, which have no handset. */
const deviceType = ref('')
const hasDeviceType = computed(() => rule.value !== undefined && rule.value.list !== 'Numbers')

const list = useRiskList(true)

// The analyses beside the list: where the threshold sits, and what the list is made of.
const ruleName = computed(() => rule.value?.rule ?? null)
const distribution = useRiskDistribution(ruleName)
const typeBreakdown = useRiskDeviceTypes(computed(() => (hasDeviceType.value ? ruleName.value : null)))
const daily = useRiskDaily(computed(() => rule.value?.list === 'Numbers'))
const showAnalysis = ref(true)

const deviceRows = computed(() => {
  const rows = typeBreakdown.data.value?.rows ?? []
  const total = rows.reduce((sum, r) => sum + r.entities, 0) || 1
  return rows.map((r) => ({ key: r.deviceType, count: r.entities, percent: (100 * r.entities) / total }))
})

function filterTo(type: string) {
  deviceType.value = deviceType.value === type ? '' : type
}
const exporter = useRiskExport()
const result = shallowRef<RiskListResult>()
watch(list.data, data => { if (data) result.value = data })

const typed = ref('')
const typedTacs = ref('')
const randomisation = computed(() => rule.value?.rule === 'Randomisation20')
function display(value: number | null) {
  return value == null ? '' : formatFull(value).replace(/[,٬]/g, '')
}
function reset() {
  threshold.value = rule.value?.threshold ?? null
  tacsThreshold.value = rule.value?.tacsThreshold ?? null
  typed.value = display(threshold.value)
  typedTacs.value = display(tacsThreshold.value)
}
watch(locale, () => {
  if (!changed.value) {
    typed.value = display(threshold.value)
    typedTacs.value = display(tacsThreshold.value)
  }
})
function read(text: string) {
  const value = plain(text)
  return /^\d+$/.test(value) && Number(value) < 2147483647 ? Number(value) : null
}
const changed = computed(() => read(typed.value) !== threshold.value || read(typedTacs.value) !== tacsThreshold.value)
const thresholdError = computed(() => {
  const n = read(typed.value)
  if (n == null) return t('filterBar.whole')
  if (rule.value && n + 1 < rule.value.floor) return t('filterBar.floor', { n: formatFull(rule.value.floor) })
  return ''
})
const tacsError = computed(() => randomisation.value && read(typedTacs.value) === null ? t('filterBar.whole') : '')
function apply() {
  if (thresholdError.value || tacsError.value || !changed.value) return
  threshold.value = read(typed.value)
  if (randomisation.value) tacsThreshold.value = read(typedTacs.value)
}

watch(selected, () => {
  if (!rule.value?.hasDataQualityView) view.value = 'risk'
  reset()
}, { immediate: true, flush: 'sync' })
const chips = computed(() => [
  deviceType.value && { text: deviceType.value, remove: () => { deviceType.value = '' } },
])
useFilterAddress({
  rule: param(selected, name => props.rules.some(r => r.rule === name)),
  view: param(view, v => v === 'risk' || (v === 'dataQuality' && !!rule.value?.hasDataQualityView)),
  deviceTypes: param(deviceType, v => hasDeviceType.value && props.deviceTypes.includes(v)),
  pageSize: param(pageSize, [50, 100, 500]),
}, { page, privateFilters: [threshold, tacsThreshold], keep: ['tab'], scope: 'tab' })

// One change can replace the rule, reset both thresholds and go to page one.
// Submit once after those synchronous changes. Each submission is audited.
watch([selected, view, threshold, tacsThreshold, deviceType, page, pageSize], () => {
  if (!rule.value || threshold.value == null || (randomisation.value && tacsThreshold.value == null)) return
  list.mutate({
    rule: rule.value.rule,
    view: view.value,
    threshold: threshold.value !== rule.value.threshold ? threshold.value : null,
    tacsThreshold: tacsThreshold.value !== rule.value.tacsThreshold ? tacsThreshold.value : null,
    page: page.value,
    pageSize: pageSize.value,
    deviceTypes: hasDeviceType.value && deviceType.value ? [deviceType.value] : [],
  })
}, { immediate: true })

async function exportCsv() {
  if (!rule.value) return
  const file = await exporter.mutateAsync({
    rule: rule.value.rule,
    view: view.value,
    threshold: threshold.value !== rule.value.threshold ? threshold.value : null,
    tacsThreshold: tacsThreshold.value !== rule.value.tacsThreshold ? tacsThreshold.value : null,
    deviceTypes: hasDeviceType.value && deviceType.value ? [deviceType.value] : [],
  })
  saveFile(file, `risk-${rule.value.rule}-${view.value}.csv`)
}

const error = computed(() => {
  const e = list.error.value
  if (!e) return null
  return e instanceof ApiError ? (e.problem?.detail ?? e.problem?.title ?? e.message) : t('dashboard.cards.risk.list.loadError')
})

const expanded = ref<Set<string>>(new Set())
function toggle(key: string) {
  const next = new Set(expanded.value)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  expanded.value = next
}

const kindLabel = computed(() =>
  ({ get msisdn() { return t('dashboard.cards.risk.list.kind.msisdn') }, get imsi() { return t('dashboard.cards.risk.list.kind.imsi') }, get imei() { return t('dashboard.cards.risk.list.kind.imei') } })[result.value?.kind ?? 'imsi'],
)
</script>

<template>
  <div class="flex flex-col gap-4">
    <FilterBar v-if="rule" layout="risk" :chips="chips">
      <Field v-slot="{ control }" :label="t('dashboard.widget.labels.rule')" class="flex-[2]">
        <Select v-bind="control" v-model="selected" :options="rules.map(r => ({ value: r.rule, label: RULE_TITLES[r.rule] ?? r.rule }))" />
      </Field>
      <div class="w-40 min-w-0">
        <TextField v-model="typed" :label="t('filterBar.moreThan')" inputmode="numeric" :error="thresholdError"
          :unit="RULE_UNITS[rule.rule] ?? rule.unit" :hint="read(typed) === rule.threshold ? t('filterBar.configured') : undefined"
          @keydown.enter="apply" @focusout="apply" />
        <Button v-if="rule.threshold != null && !thresholdError && (read(typed) !== rule.threshold || read(typedTacs) !== rule.tacsThreshold)"
          variant="link" size="sm" @click="reset">{{ t('filterBar.backTo', { n: formatFull(rule.threshold) }) }}</Button>
      </div>
      <TextField v-if="randomisation" v-model="typedTacs" class="w-28" :label="t('screens.risk.andMoreThanTACs')"
        inputmode="numeric" :error="tacsError" @keydown.enter="apply" @focusout="apply" />
      <Field v-if="hasDeviceType && deviceTypes.length" v-slot="{ control }" :label="t('dashboard.lens.filters.deviceType')" class="flex-1">
        <Select v-bind="control" v-model="deviceType">
          <option value="">{{ t('dashboard.form.all') }}</option>
          <option v-for="type in deviceTypes" :key="type" :value="type">{{ type }}</option>
        </Select>
      </Field>
      <Field group :label="t('filterBar.show')">
        <SegmentedControl v-model="view" :label="t('filterBar.show')" :options="[
          { value: 'risk', label: t('dashboard.widget.options.risk') },
          {
            value: 'dataQuality',
            label: t('dashboard.widget.options.dataQualityNotRisk'),
            disabled: rule.hasDataQualityView ? null : t('dashboard.cards.risk.evidenceQuality.naTitle'),
          },
        ]" />
      </Field>
    </FilterBar>
    <FilterResults :count="result?.total" :pending="list.isPending.value" :failed="!!error" :revision="list.submittedAt.value" />

    <div v-if="rule" class="flex flex-col gap-1 text-xs text-[var(--c-text-secondary)]">
      <h2 class="font-medium text-[var(--c-text)]">{{ RULE_TITLES[rule.rule] ?? rule.rule }}</h2>
      <p>
        <I18nT v-if="rule.windowFrom && rule.daysWithData !== null && rule.windowDays !== null"
          keypath="screens.risk.dataWindow" scope="global" :plural="rule.daysWithData">
          <template #period><DateText :value="rule.windowFrom" :to="rule.windowTo" /></template>
          <template #days>{{ formatFull(rule.daysWithData) }}</template>
          <template #total>{{ formatFull(rule.windowDays) }}</template>
        </I18nT>
        <template v-else>{{ t('screens.risk.allTimeFromCurrentStateAtMost') }}</template>{{ ' ' }}
        {{ rule.threshold === null
          ? t('screens.risk.unconfiguredFloor', { floor: formatFull(rule.floor) })
          : t('screens.risk.configuredFloor', { threshold: formatFull(rule.threshold), floor: formatFull(rule.floor) }) }}
      </p>
      <p
        v-if="rule.flaggedDays.length > 0"
        class="rounded-[var(--radius-md)] border border-[var(--c-warning)] bg-[var(--c-warning-subtle)] px-3 py-2 text-[var(--c-text)]"
        role="note"
      >
        <I18nT keypath="screens.risk.flaggedWindow" scope="global" :plural="rule.flaggedDays.length">
          <template #n>{{ formatFull(rule.flaggedDays.length) }}</template>
          <template #checks>{{ rule.cappingChecks.map((c) => CHECK_LABELS[c] ?? c).join(t('auth.noAccess.or')) }}</template>
          <template #period><DateText :value="rule.flaggedDays[0]" :to="rule.flaggedDays[rule.flaggedDays.length - 1]" /></template>
        </I18nT>{{ ' ' }}{{ t('screens.risk.screenedRows') }}
      </p>
      <p v-if="view === 'dataQuality'" class="font-medium text-[var(--c-text)]">
        {{ t('screens.risk.notBehaviourTheseEntitiesCrossTheThreshold') }}
      </p>
    </div>

    <section :aria-label="t('screens.risk.analysis')" class="flex flex-col gap-2">
      <div v-if="showAnalysis" class="grid gap-3" :class="hasDeviceType || rule?.list === 'Numbers' ? 'xl:grid-cols-2' : ''">
        <div class="rounded-[var(--radius-lg)] border bg-[var(--c-surface)] p-4">
          <h3 class="text-xs font-semibold text-[var(--c-text)]">{{ t('screens.risk.whereTheThresholdSits') }}</h3>
          <p class="mb-2 text-2xs text-[var(--c-text-muted)]">
            <I18nT keypath="screens.risk.distributionFloor" scope="global">
              <template #day><DateText :value="distribution.data.value?.asOf" empty="…" /></template>
              <template #floor>{{ rule ? formatFull(rule.floor) : '…' }}</template>
            </I18nT>
          </p>
          <RiskDistributionChart v-if="distribution.data.value" :data="distribution.data.value" />
          <p v-else class="py-10 text-center text-2xs text-[var(--c-text-muted)]">
            {{ distribution.isError.value ? t('screens.risk.theDistributionCouldNotBeLoaded') : t('dashboard.sharing.loading') }}
          </p>
        </div>
        <div v-if="hasDeviceType" class="rounded-[var(--radius-lg)] border bg-[var(--c-surface)]">
          <div class="px-4 pt-4">
            <h3 class="text-xs font-semibold text-[var(--c-text)]">{{ t('screens.risk.whatTheListIsMadeOf') }}</h3>
            <p class="text-2xs text-[var(--c-text-muted)]">
              {{ t('screens.risk.deviceTypesByBasis', { basis: riskDeviceBasis(typeBreakdown.data.value?.basis) }) }}
            </p>
          </div>
          <!-- Capped: with a dozen device types this card stretched the chart card beside it into a blank block. -->
          <div v-if="deviceRows.length" class="max-h-[20rem] overflow-y-auto">
            <DimensionTable
              :rows="deviceRows"
              :header="t('dashboard.lens.filters.deviceType')"
              :unit="rule?.family === 'Sim' ? t('dashboard.cards.risk.deviceTypes.unit.sims') : t('risk.rules.HighDeviceCount30.unit')"
              @select="filterTo"
            />
          </div>
          <p v-else class="px-4 py-10 text-center text-2xs text-[var(--c-text-muted)]">
            {{ typeBreakdown.isError.value ? t('screens.risk.notAvailableForThisRule') : typeBreakdown.isPending.value ? t('dashboard.sharing.loading') : t('screens.risk.nothingListed') }}
          </p>
        </div>
        <div v-if="rule?.list === 'Numbers'" class="rounded-[var(--radius-lg)] border bg-[var(--c-surface)] p-4">
          <h3 class="text-xs font-semibold text-[var(--c-text)]">{{ t('screens.risk.simChangesPerDay') }}</h3>
          <p class="mb-2 text-2xs text-[var(--c-text-muted)]">
            {{ t('screens.risk.numbersWhoseSIMChangedByDayCounted') }}
          </p>
          <RiskDailyChart v-if="daily.data.value" :days="daily.data.value.days" />
          <p v-else class="py-10 text-center text-2xs text-[var(--c-text-muted)]">{{ t('dashboard.sharing.loading') }}</p>
        </div>
      </div>
    </section>

    <p v-if="error" class="rounded-[var(--radius-md)] border px-3 py-2 text-sm text-[var(--c-text-secondary)]" role="alert">
      {{ error }}
    </p>

    <div v-else class="overflow-hidden rounded-[var(--radius-lg)] border bg-[var(--c-surface)]">
      <div class="flex items-center justify-between gap-3 border-b px-4 py-2">
        <Button size="sm" :aria-expanded="showAnalysis" @click="showAnalysis = !showAnalysis">
          {{ showAnalysis ? t('screens.risk.hideTheAnalysis') : t('screens.risk.showTheAnalysis') }}
        </Button>
        <Button v-if="canExport" size="sm" :pending="exporter.isPending.value"
          :disabled="!result?.total || changed || !!thresholdError || !!tacsError || list.isPending.value" @click="exportCsv">
          {{ exporter.isPending.value ? t('dashboard.cards.run.exporting') : t('dashboard.cards.run.export') }}
        </Button>
      </div>
      <div class="overflow-x-auto" :class="{ 'opacity-60': result && list.isPending.value }">
        <table class="w-full text-xs" :aria-busy="list.isPending.value">
          <!-- Top-aligned, one line per part: every title on the first row, its window beneath. -->
          <thead class="bg-[var(--c-surface-sunken)] text-start align-top text-2xs text-[var(--c-text-muted)]">
            <tr>
              <th scope="col" class="px-3 py-2 font-medium">{{ view === 'risk' ? t('dashboard.cards.risk.overview.column.level') : t('dashboard.cards.risk.list.column.status') }}</th>
              <th scope="col" class="px-3 py-2 font-medium"><ColumnHeading :label="kindLabel" /></th>
              <th
                v-for="c in result?.columns ?? []"
                :key="c.name"
                scope="col"
                class="px-3 py-2 font-medium"
                :class="c.type === 'Number' ? 'text-end' : ''"
              >
                <ColumnHeading :label="columnLabel(c)" />
              </th>
              <th scope="col" class="min-w-[28rem] px-3 py-2 font-medium">{{ t('screens.risk.reasons') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="result && result.rows.length === 0">
              <td :colspan="(result.columns.length ?? 0) + 3" class="px-3 py-8 text-center text-[var(--c-text-muted)]">
                {{ t('dashboard.cards.risk.list.nothing') }}
              </td>
            </tr>
            <tr v-for="row in result?.rows ?? []" :key="row.key" class="border-t align-top">
              <td class="px-3 py-2">
                <RiskLevelBadge v-if="view === 'risk'" :level="row.level" compact />
                <span v-else class="text-2xs text-[var(--c-text-secondary)]">
                  {{ row.assessable ? t('dashboard.cards.risk.list.overBeforeScreens') : t('dashboard.cards.risk.list.mostlySetAside') }}
                </span>
              </td>
              <td class="px-3 py-2">
                <button
                  v-if="row.drillable"
                  type="button"
                  class="font-mono tabular text-[var(--c-accent)] hover:underline"
                  @click="emit('drill', row.key)"
                >
                  <IdentifierText :value="row.key" />
                </button>
                <span v-else class="font-mono tabular" :title="t('dashboard.cards.risk.list.maskedTitle')"><IdentifierText :value="row.key" /></span>
              </td>
              <td
                v-for="c in result?.columns ?? []"
                :key="c.name"
                class="px-3 py-2 whitespace-nowrap"
                :class="c.type === 'Number' ? 'tabular text-end' : c.type === 'Tags' ? 'font-mono' : ''"
              >
                <RiskMeasure :value="row.values[c.name]" :type="c.type" />
              </td>
              <td class="px-3 py-2 text-[var(--c-text-secondary)]">
                <p>{{ riskReason(row.reasons[0]) }}</p>
                <template v-if="row.reasons.length > 1">
                  <ul v-if="expanded.has(row.key)" class="mt-1 flex flex-col gap-1">
                    <li v-for="r in row.reasons.slice(1)" :key="r.rule">{{ riskReason(r) }}</li>
                  </ul>
                  <button type="button" class="mt-1 text-2xs text-[var(--c-accent)] hover:underline" @click="toggle(row.key)">
                    {{ expanded.has(row.key) ? t('screens.risk.fewerReasons') : t('screens.risk.more', { v0: formatFull(row.reasons.length - 1) }) }}
                  </button>
                </template>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-if="result" class="flex items-center gap-3 border-t">
        <Pagination class="flex-1 border-t-0!" :page="result.page" :page-size="result.pageSize"
          :total="result.reachable" :loading="list.isPending.value" @update:page="page = $event" />
        <Select v-model="pageSize" class="me-4 w-28" :aria-label="t('dashboard.widget.options.rows')">
          <option v-for="size in [50, 100, 500]" :key="size" :value="size">{{ formatFull(size) }}</option>
        </Select>
      </div>
      <p v-if="result" class="border-t px-4 py-2 text-2xs text-[var(--c-text-muted)]">
        {{ result.total > result.reachable
          ? t('screens.risk.listedLimit', { total: formatFull(result.total), reachable: formatFull(result.reachable) })
          : t('screens.risk.listedAll', { total: formatFull(result.total) }) }}
        {{ t(result.tacsThreshold === null
          ? result.overridden ? 'screens.risk.viewThreshold' : 'screens.risk.listThreshold'
          : result.overridden ? 'screens.risk.viewThresholdTacs' : 'screens.risk.listThresholdTacs',
          { threshold: formatFull(result.threshold), tacs: result.tacsThreshold === null ? '' : formatFull(result.tacsThreshold) }) }}{{ ' ' }}
        <I18nT keypath="screens.risk.versionAsOf" scope="global">
          <template #version><bdi dir="ltr">{{ result.ruleSetVersion }}</bdi></template>
          <template #day><DateText :value="result.asOf" /></template>
        </I18nT>
        <template v-if="result.masked">{{ ' ' }}{{ t('dashboard.cards.risk.list.masked') }}</template>
      </p>
    </div>
  </div>
</template>
