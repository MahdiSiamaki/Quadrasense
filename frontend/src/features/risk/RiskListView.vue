<script setup lang="ts">
import IdentifierExportDialog from '@/features/exports/IdentifierExportDialog.vue'
import Notice from '@/design-system/Notice.vue'
import Icon from '@/design-system/Icon.vue'
import Checkbox from '@/design-system/Checkbox.vue'
import HelpTip from '@/design-system/HelpTip.vue'
import StatusBadge from '@/design-system/StatusBadge.vue'
import RiskTable from './RiskTable.vue'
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
  riskDeviceBasis,
  useRiskExport,
  useRiskList,
  useRiskOverview,
  LEVEL_LABELS,
  type RiskListLevel,
  type RiskListRequest,
  type RiskListResult,
  type RiskRule,
  type RiskView,
} from '@/api/risk'
import Button from '@/design-system/Button.vue'
import DateText from '@/design-system/DateText.vue'
import Pagination from '@/design-system/Pagination.vue'
import { formatFull } from '@/lib/format'
import RiskDistributionChart from './RiskDistributionChart.vue'
import RiskDailyChart from './RiskDailyChart.vue'
import RiskNew from './RiskNew.vue'
import DimensionTable from '@/design-system/DimensionTable.vue'
import { useRiskDaily, useRiskDeviceTypes, useRiskDistribution, useRiskRuns } from '@/api/risk'
import BarChart from '@/design-system/BarChart.vue'
import { Permission, useAuth } from '@/features/auth/useAuth'
import { formatDayMonth } from '@/lib/format'

const { t, locale } = useI18n()
const { can } = useAuth()

/**
 * One family's lists: pick a rule, see who is over its threshold, open one.
 *
 * The threshold box starts at the configured value and may be changed for this view only - the
 * server audits the number and never saves it. Below the storage floor it refuses, and says so.
 * The data-quality view lists what crossed only through feed defects, in neutral colours and under
 * a caption that says it is not behaviour.
 */
const props = defineProps<{ rules: RiskRule[]; canExport: boolean; deviceTypes: string[]; compact?: boolean }>()
const emit = defineEmits<{ drill: [identifier: string]; history: [identifier: string] }>()

const selected = ref(props.rules[0]?.rule ?? '')
const rule = computed(() => props.rules.find((r) => r.rule === selected.value) ?? props.rules[0])
const view = ref<RiskView>('risk')
const threshold = ref<number | null>(null)
const tacsThreshold = ref<number | null>(null)
const page = ref(1)
const pageSize = ref(50)
/** One GSMA device type, or '' for all. Not offered for numbers, which have no handset. */
const deviceType = ref('')
/** One level, or '' for both; and only what the run before did not have. */
const level = ref<RiskListLevel | ''>('')
const newOnly = ref(false)
/** Only what nobody has opened a case about. */
const withoutCase = ref(false)
/** What the list shows, as one choice: both risk levels, one of them, or what crossed through feed defects alone. */
const shown = computed<RiskListLevel | 'dataQuality' | ''>({
  get: () => (view.value === 'dataQuality' ? 'dataQuality' : level.value),
  set: (value) => {
    view.value = value === 'dataQuality' ? 'dataQuality' : 'risk'
    level.value = value === 'dataQuality' ? '' : value
  },
})
const hasDeviceType = computed(() => rule.value !== undefined && rule.value.list !== 'Numbers')

const list = useRiskList(true)
const overview = useRiskOverview(true)
const heldAsWhole = computed(() => overview.data.value?.rules.find((r) => r.rule === selected.value)?.capped === true)

// The analyses beside the list: where the threshold sits, and what the list is made of.
const ruleName = computed(() => rule.value?.rule ?? null)
const distribution = useRiskDistribution(ruleName)
const typeBreakdown = useRiskDeviceTypes(computed(() => (hasDeviceType.value ? ruleName.value : null)))
const daily = useRiskDaily(computed(() => rule.value?.list === 'Numbers'))
const runs = useRiskRuns(ruleName, threshold)
const earlier = computed(() => (runs.data.value?.runs ?? []).map((r) => ({ key: formatDayMonth(r.asOf), count: r.listed, percent: 0 })))
const range = computed(() => {
  const all = (runs.data.value?.runs ?? []).map((r) => r.listed)
  return all.length > 1 ? { n: all.length, least: Math.min(...all), most: Math.max(...all) } : null
})
const analysisKey = 'sqm.risk.analysis'
const showAnalysis = ref(false)
try {
  showAnalysis.value = localStorage.getItem(analysisKey) === 'true'
} catch { /* Storage is optional. */ }
watch(showAnalysis, open => {
  try {
    localStorage.setItem(analysisKey, String(open))
  } catch { /* Keep the choice for this page. */ }
})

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
  level.value = ''
  reset()
}, { immediate: true, flush: 'sync' })
const chips = computed(() => [
  deviceType.value && { text: deviceType.value, remove: () => { deviceType.value = '' } },
  view.value === 'risk' && level.value && { text: LEVEL_LABELS[level.value], remove: () => { level.value = '' } },
  view.value === 'risk' && newOnly.value && { text: t('riskLists.newOnly'), remove: () => { newOnly.value = false } },
  view.value === 'risk' && withoutCase.value && { text: t('cases.mark.without'), remove: () => { withoutCase.value = false } },
])
useFilterAddress({
  rule: param(selected, name => props.rules.some(r => r.rule === name)),
  view: param(view, v => v === 'risk' || (v === 'dataQuality' && !!rule.value?.hasDataQualityView)),
  deviceTypes: param(deviceType, v => hasDeviceType.value && props.deviceTypes.includes(v)),
  level: param(level, ['RiskSignal', 'Anomaly']),
  newOnly: param(newOnly),
  withoutCase: param(withoutCase),
  pageSize: param(pageSize, [50, 100, 500]),
}, { page, privateFilters: [threshold, tacsThreshold], keep: ['tab'], scope: 'tab' })

function narrowing() {
  return view.value === 'risk' ? { level: level.value || null, newOnly: newOnly.value, withoutCase: withoutCase.value } : {}
}

// One change can replace the rule, reset both thresholds and go to page one.
// Submit once after those synchronous changes. Each submission is audited.
function requestList() {
  if (!rule.value || threshold.value == null || (randomisation.value && tacsThreshold.value == null)) return
  list.mutate({
    rule: rule.value.rule,
    view: view.value,
    threshold: threshold.value !== rule.value.threshold ? threshold.value : null,
    tacsThreshold: tacsThreshold.value !== rule.value.tacsThreshold ? tacsThreshold.value : null,
    page: page.value,
    pageSize: pageSize.value,
    deviceTypes: hasDeviceType.value && deviceType.value ? [deviceType.value] : [],
    ...narrowing(),
  })
}
watch([selected, view, threshold, tacsThreshold, deviceType, level, newOnly, withoutCase, page, pageSize], requestList, { immediate: true })

/** The list on screen as a file: whole, not a page of it. */
const wanted = computed<RiskListRequest>(() => ({
  rule: selected.value,
  view: view.value,
  threshold: threshold.value !== rule.value?.threshold ? threshold.value : null,
  tacsThreshold: tacsThreshold.value !== rule.value?.tacsThreshold ? tacsThreshold.value : null,
  deviceTypes: hasDeviceType.value && deviceType.value ? [deviceType.value] : [],
  ...narrowing(),
}))
const fileName = computed(() => `risk-${selected.value}-${view.value}.csv`)
const asking = ref(false)

/** A list whose identifiers are masked names nobody, so it needs no reason (NF-24). */
async function exportCsv() {
  if (!result.value?.masked) asking.value = true
  else saveFile(await exporter.mutateAsync(wanted.value), fileName.value)
}

const error = computed(() => {
  const e = list.error.value
  if (!e) return null
  return e instanceof ApiError ? (e.problem?.detail ?? e.problem?.title ?? e.message) : t('dashboard.cards.risk.list.loadError')
})

function resetList() {
  reset()
  deviceType.value = ''
  level.value = ''
  newOnly.value = withoutCase.value = false
  page.value = 1
}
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
          @keydown.enter="apply" @focusout="apply">
          <template #help>
            <HelpTip :label="t('riskGuides.threshold')" article="threshold" :text="t('riskGuides.threshold')">
              <I18nT v-if="rule.windowFrom && rule.daysWithData != null && rule.windowDays"
                keypath="screens.risk.dataWindow" scope="global" :plural="rule.daysWithData">
                <template #period><DateText :value="rule.windowFrom" :to="rule.windowTo" /></template>
                <template #days>{{ formatFull(rule.daysWithData) }}</template>
                <template #total>{{ formatFull(rule.windowDays) }}</template>
              </I18nT>
              <template v-else>{{ t('screens.risk.allTimeFromCurrentStateAtMost') }}</template>{{ ' ' }}
              {{ rule.threshold === null
                ? t('screens.risk.unconfiguredFloor', { floor: formatFull(rule.floor) })
                : t('screens.risk.configuredFloor', { threshold: formatFull(rule.threshold), floor: formatFull(rule.floor) }) }}
            </HelpTip>
          </template>
        </TextField>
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
      <Field :label="t('filterBar.show')" class="w-56">
        <!-- Why data quality cannot be chosen, said where a keyboard reaches it too (R26). -->
        <template v-if="!rule.hasDataQualityView" #help>
          <HelpTip article="risk" :label="t('dashboard.widget.options.dataQualityNotRisk')" :text="t('dashboard.cards.risk.evidenceQuality.naTitle')" />
        </template>
        <template #default="{ control }">
          <Select v-bind="control" v-model="shown">
            <option value="">{{ t('riskLists.both') }}</option>
            <option value="RiskSignal">{{ LEVEL_LABELS.RiskSignal }}</option>
            <option value="Anomaly">{{ LEVEL_LABELS.Anomaly }}</option>
            <option value="dataQuality" :disabled="!rule.hasDataQualityView">{{ t('dashboard.widget.options.dataQualityNotRisk') }}</option>
          </Select>
        </template>
      </Field>
      <template v-if="view === 'risk' && (result?.comparedWith || can(Permission.CaseView))" #check>
        <div class="flex flex-wrap gap-x-5 gap-y-1">
          <Checkbox v-if="result?.comparedWith" v-model="newOnly" :label="t('riskLists.newOnly')" />
          <Checkbox v-if="can(Permission.CaseView)" v-model="withoutCase" :label="t('cases.mark.without')" />
        </div>
      </template>
    </FilterBar>
    <FilterResults :count="result?.total" :pending="list.isPending.value" :failed="!!error" :revision="list.submittedAt.value" />

    <section v-if="showAnalysis" :aria-label="t('screens.risk.analysis')" class="flex flex-col gap-2">
      <div class="grid gap-3" :class="hasDeviceType || rule?.list === 'Numbers' ? 'xl:grid-cols-2' : ''">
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
        <div v-if="earlier.length > 1" class="rounded-[var(--radius-lg)] border bg-[var(--c-surface)] p-4 xl:col-span-full">
          <h3 class="text-xs font-semibold text-[var(--c-text)]">{{ t('riskRuns.title') }}</h3>
          <p class="mb-2 text-2xs text-[var(--c-text-muted)]">{{ t('riskRuns.subtitle', { n: formatFull(runs.data.value!.threshold) }) }}</p>
          <BarChart :data="earlier" :horizontal="false" height="11rem" :unit="RULE_UNITS[rule?.rule ?? ''] ?? ''" :show-percent="false" />
        </div>
      </div>
    </section>

    <section v-if="rule" class="min-w-0 rounded-[var(--radius-lg)] border bg-[var(--c-surface)]">
      <header class="flex flex-wrap items-center gap-3 border-b px-4 py-3">
        <h2 class="tabular text-sm font-semibold">
          {{ result ? t(`riskHeading.${result.kind}`, { n: formatFull(result.total) }, result.total) : '…' }}
        </h2>
        <span class="inline-flex items-center gap-2 text-xs text-[var(--c-text-secondary)]">
          <I18nT v-if="rule.windowDays && rule.windowTo" keypath="riskHeading.days" scope="global">
            <template #n>{{ formatFull(rule.windowDays) }}</template>
            <template #day><DateText :value="rule.windowTo" /></template>
          </I18nT>
          <template v-else>{{ t('dashboard.cards.risk.status.allTime') }}</template>
        </span>
        <span v-if="rule.flaggedDays.length && rule.windowDays" class="inline-flex items-center gap-2">
          <StatusBadge tone="warning" :dot="false">{{ t('riskHeading.flag', {
            n: formatFull(rule.flaggedDays.length), total: formatFull(rule.windowDays),
          }) }}</StatusBadge>
          <StatusBadge v-if="heldAsWhole" tone="warning" :dot="false">{{ t('riskLists.held') }}</StatusBadge>
          <HelpTip :label="t('riskHeading.flagged')" article="risk" :text="t('screens.risk.screenedRows')">
            <I18nT keypath="screens.risk.flaggedWindow" scope="global" :plural="rule.flaggedDays.length">
              <template #n>{{ formatFull(rule.flaggedDays.length) }}</template>
              <template #checks>{{ rule.cappingChecks.map(c => CHECK_LABELS[c] ?? c).join(t('auth.noAccess.or')) }}</template>
              <template #period><DateText :value="rule.flaggedDays[0]" :to="rule.flaggedDays.at(-1)" /></template>
            </I18nT>{{ ' ' }}{{ t('screens.risk.screenedRows') }}
            <template v-if="heldAsWhole">{{ ' ' }}{{ t('riskLists.heldLong') }}</template>
          </HelpTip>
        </span>
        <span v-if="range && view === 'risk'" class="tabular text-xs text-[var(--c-text-secondary)]">{{ t('riskRuns.range', { n: formatFull(range.n), least: formatFull(range.least), most: formatFull(range.most) }, range.n) }}</span>
        <RiskNew v-if="view === 'risk'" :count="result?.newEntries ?? null" :since="result?.comparedWith ?? null" />
        <div class="ms-auto flex flex-wrap items-center gap-2">
          <Button variant="ghost" :aria-expanded="showAnalysis" @click="showAnalysis = !showAnalysis">
            {{ showAnalysis ? t('screens.risk.hideTheAnalysis') : t('screens.risk.showTheAnalysis') }}
          </Button>
          <Button v-if="canExport" :pending="exporter.isPending.value"
            :disabled="!result?.total || changed || !!thresholdError || !!tacsError || list.isPending.value || !!error" @click="exportCsv">
            <Icon name="download" :size="15" />
            {{ exporter.isPending.value ? t('dashboard.cards.run.exporting') : t('dashboard.page.export') }}
          </Button>
        </div>
      </header>
      <p v-if="view === 'dataQuality'" class="border-b px-4 py-2 text-sm">{{ t('screens.risk.notBehaviourTheseEntitiesCrossTheThreshold') }}</p>
      <div v-if="error" class="p-4">
        <Notice tone="danger">
          {{ t('riskHeading.error') }}
          <span class="block text-xs">{{ error }}</span>
          <template #action><Button size="sm" @click="requestList">{{ t('states.tryAgain') }}</Button></template>
        </Notice>
      </div>
      <div v-else-if="list.isPending.value" class="divide-y" aria-busy="true">
        <div v-for="i in 8" :key="i" class="flex h-[3rem] items-center px-4">
          <span class="h-3 w-full rounded-full bg-[var(--c-surface-sunken)] motion-safe:animate-pulse" />
        </div>
      </div>
      <p v-else-if="!result" class="p-4 text-sm">{{ t('screens.risk.unconfiguredFloor', { floor: formatFull(rule.floor) }) }}</p>
      <div v-else-if="!result.rows.length" class="flex flex-col items-center gap-2 px-4 py-14 text-center text-sm">
        <p class="font-medium">{{ t(view === 'risk' ? `riskHeading.empty${rule.family}` : 'dashboard.cards.risk.list.nothing') }}</p>
        <template v-if="rule.threshold != null">
          <p class="text-[var(--c-text-secondary)]">{{ t('riskHeading.configured', { n: formatFull(rule.threshold) }) }}</p>
          <Button size="sm" @click="resetList">{{ t(hasDeviceType ? 'riskHeading.reset' : 'riskHeading.resetNumber', { n: formatFull(rule.threshold) }) }}</Button>
        </template>
      </div>
      <template v-else>
        <RiskTable :page="result" :compact="compact" :label="RULE_TITLES[rule.rule] ?? rule.rule"
          @drill="emit('drill', $event)" @history="emit('history', $event)" />
        <footer class="flex flex-wrap items-center gap-3 border-t">
          <Pagination class="flex-1 border-t-0!" :page="result.page" :page-size="result.pageSize"
            :total="result.reachable" :loading="list.isPending.value" @update:page="page = $event" />
          <span v-if="result.total > result.reachable" class="text-xs">{{ t('riskHeading.limit', { n: formatFull(result.reachable) }) }}</span>
          <div class="me-4">
            <Select v-model="pageSize" :aria-label="t('riskHeading.per')">
              <option v-for="size in [50, 100, 500]" :key="size" :value="size">{{ t('riskHeading.rows', { n: formatFull(size) }) }}</option>
            </Select>
          </div>
        </footer>
        <p class="border-t px-4 py-2 text-xs text-[var(--c-text-secondary)]">
          {{ t('riskHeading.observed') }} {{ t('dashboard.widget.labels.rules') }} <bdi dir="ltr">{{ result.ruleSetVersion }}</bdi>
          <template v-if="result.masked">{{ ' ' }}{{ t('dashboard.cards.risk.list.masked') }}</template>
        </p>
      </template>
    </section>

    <IdentifierExportDialog
      v-if="result && !result.masked"
      :open="asking"
      :request="{ source: 'risk', list: wanted }"
      :subject="{ source: 'risk', rule: selected, view, asOf: result.asOf }"
      :identifiers="[result.kind]"
      :rows="result.reachable"
      :file-name="fileName"
      @close="asking = false"
    />
  </div>
</template>
