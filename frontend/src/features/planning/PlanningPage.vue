<script setup lang="ts">
import DataTable from '@/design-system/DataTable.vue'
import { classifyTerm, useDeviceFacets, useDeviceSearch } from '@/api/devices'
import { param, useFilterAddress, useFilterText } from '@/lib/useFilterAddress'
import Notice from '@/design-system/Notice.vue'
import Search from '@/design-system/Search.vue'
import Select from '@/design-system/Select.vue'
import Field from '@/design-system/Field.vue'
import FilterResults from '@/design-system/FilterResults.vue'
import FilterBar from '@/design-system/FilterBar.vue'
import PageHeader from '@/design-system/PageHeader.vue'
import { serviceText } from '@/i18n/service'
import { I18nT, useI18n } from 'vue-i18n'
import { computed, ref, useId, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useEsim, useIot, usePlanningStatus, useSunset, type PlanningFilter, type PlanningModelTrendPoint } from '@/api/planning'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import Button from '@/design-system/Button.vue'
import Card from '@/design-system/Card.vue'
import DateText from '@/design-system/DateText.vue'
import { Permission, useAuth } from '@/features/auth/useAuth'
import { formatDateTimeBoth, formatFull, formatPercent, formatSequenceBoth } from '@/lib/format'
import type { ExportSubject, IdentifierExportRequest } from '@/api/identifierExports'
import IdentifierExportDialog from '@/features/exports/IdentifierExportDialog.vue'
import { CLASS_COLORS, classSeries } from './classes'
import PlanningBandsView from './PlanningBandsView.vue'
import PlanningLifecycleView from './PlanningLifecycleView.vue'
import PlanningBreakdown from './PlanningBreakdown.vue'
import PlanningNtnView from './PlanningNtnView.vue'
import PlanningNumbers from './PlanningNumbers.vue'
import PlanningSlotsView from './PlanningSlotsView.vue'
import NotesButton from '@/features/notes/NotesButton.vue'
import DeliveryText from './DeliveryText.vue'
import PlanningTrendChart from './PlanningTrendChart.vue'
import { trendPoint, type TrendPoint } from './trend'
import HelpTip from '@/design-system/HelpTip.vue'

const { t } = useI18n()

/**
 * Network and product planning: what the devices on the network can do, counted by the numbers that
 * hold them (docs/architecture/19-network-planning.md).
 *
 * The page decides nothing. Every class comes from the server, from the planning run the import
 * worker built for a delivery; the page shows it, narrows it by vendor, model or device type, and
 * says plainly what the data cannot answer. The tab and the filters are in the address; numbers never
 * are.
 */
const { can } = useAuth()
const route = useRoute()

type Tab = 'sunset' | 'bands' | 'esim' | 'slots' | 'lifecycle' | 'iot' | 'ntn'
const TABS: { value: Tab; label: string }[] = [
  { value: 'sunset', get label() { return t('screens.planning.label2g3GSunset') } },
  { value: 'bands', get label() { return t('screens.planning.bandsAnd5G') } },
  { value: 'esim', get label() { return t('dashboard.widget.options.esim') } },
  { value: 'slots', get label() { return t('slots.tab') } },
  { value: 'lifecycle', get label() { return t('screens.planning.lifecycle') } },
  { value: 'iot', get label() { return t('screens.planning.iotFleet') } },
  { value: 'ntn', get label() { return t('screens.planning.satellite') } },
]

const tab = computed<Tab>(() => (TABS.some((t) => t.value === route.query['tab']) ? (route.query['tab'] as Tab) : 'sunset'))
const links = computed(() => TABS.map(({ value, label }) => ({
  id: value, label, to: { query: { ...route.query, tab: value } },
})))
const vendor = ref('')
const model = ref('')
const deviceType = ref('')
const runKey = ref('')
useFilterAddress({
  run: param(runKey, value => /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value))),
  vendor: param(vendor), model: param(model), deviceType: param(deviceType),
}, { keep: ['tab'] })

const filter = computed<PlanningFilter>(() => ({
  vendor: vendor.value || undefined,
  model: model.value || undefined,
  deviceType: deviceType.value || undefined,
}))
const chips = computed(() => [vendor, model, deviceType].map(field =>
  field.value && { text: field.value, remove: () => { field.value = '' } }))
const { draft: vendorText, apply: commitVendor } = useFilterText(vendor, true)
const { draft: modelText, apply: commitModel } = useFilterText(model, true)
const { draft: typeText, apply: commitType } = useFilterText(deviceType, true)
const vendorList = useId()
const modelList = useId()
const catalogue = computed(() => can(Permission.DeviceView))
const facets = catalogue.value ? useDeviceFacets() : null
const vendors = computed(() => facets?.data.value?.manufacturers.map(item => item.value) ?? [])
const types = computed(() => facets?.data.value?.deviceTypes ?? [])

// Model suggestions may never cause an audited number lookup. Only submit text
// that the device catalogue classifies as a model name.
const lookup = ref('')
watch(modelText, (value, _, cleanup) => {
  lookup.value = ''
  const timer = setTimeout(() => { lookup.value = value.trim() }, 300)
  cleanup(() => clearTimeout(timer))
})
const suggestions = catalogue.value ? useDeviceSearch(
  () => ({ query: lookup.value, manufacturer: vendor.value || null }),
  () => catalogue.value && !!lookup.value && /\p{L}/u.test(lookup.value) && classifyTerm(lookup.value).kind === 'Text',
) : null
const models = computed(() => {
  if (!lookup.value || !suggestions || suggestions.isPlaceholderData.value) return []
  return [...new Set(suggestions.data.value?.items.flatMap(item => item.model ? [item.model] : []) ?? [])]
})
function suggest(event: Event, options: string[], field: 'model' | 'vendor') {
  const { inputType, isComposing } = event as InputEvent
  if (isComposing || (inputType && inputType !== 'insertReplacementText')) return
  const value = (event.target as HTMLInputElement).value
  if (!options.includes(value)) return
  if (field === 'model') model.value = value
  else vendor.value = value
}

const status = usePlanningStatus()
const data = computed(() => status.data.value ?? null)
const runs = computed(() => data.value?.runs ?? [])
const runId = computed(() => Number(runKey.value) || null)
watch([runs, runKey], ([available, key]) => {
  if (key && available.length && !available.some(item => item.runId === Number(key))) runKey.value = ''
}, { immediate: true })
// Keep the run the page opened on if a status refresh republishes that delivery.
watch(runs, (current, [opened]) => {
  if (runId.value === null && opened && current.some((r) => r.asOfSequence === opened.asOfSequence && r.runId > opened.runId)) {
    runKey.value = String(opened.runId)
  }
})
const run = computed(() => runs.value.find((r) => r.runId === runId.value) ?? runs.value[0] ?? null)

const deliveryId = computed({
  get: () => run.value?.runId ?? 0,
  set: (value: number) => { runKey.value = String(value) },
})

// The API orders runs newest first. Only the displayed run may appear beside its replacement.
const deliveries = computed(() => {
  const seen = new Set<number>()
  return runs.value.flatMap((r) => {
    const older = seen.has(r.asOfSequence)
    if (older && r.runId !== run.value?.runId) return []
    seen.add(r.asOfSequence)
    const delivery = formatSequenceBoth(r.asOfSequence, r.asOfDate)
    const label = older
      ? t('screens.planning.deliveryPublished', { delivery, time: formatDateTimeBoth(r.publishedAt) })
      : delivery
    return [{ run: r, label }]
  })
})
const ready = computed(() => !!run.value)

const sunset = useSunset(() => run.value?.runId ?? null, filter, () => ready.value && tab.value === 'sunset')
const esim = useEsim(() => run.value?.runId ?? null, filter, () => ready.value && tab.value === 'esim')
const iot = useIot(() => run.value?.runId ?? null, filter, () => ready.value && tab.value === 'iot')

const primary = computed(() => {
  const view = tab.value === 'sunset' ? sunset : tab.value === 'esim' ? esim : tab.value === 'iot' ? iot : undefined
  if (!view) return
  const result = view.data.value
  return {
    count: result && ('devices' in result ? result.devices.numbers : result.totalNumbers),
    pending: view.isPlaceholderData?.value, revision: view.dataUpdatedAt?.value,
  }
})

/** The class the breakdown and the list below the cards show. */
const chosen = ref<Record<'sunset' | 'esim', string>>({ sunset: 'exposed', esim: 'capable' })
const reason = ref<string | null>(null)

// The filtered views have no trend. Published runs still identify the first delivery
// of the next method for the selected run, even after more than one change.
const methodChanges = computed(() => {
  if (tab.value !== 'sunset' && tab.value !== 'esim') return []
  const ordered = [...runs.value].sort((a, b) => a.method - b.method || a.asOfSequence - b.asOfSequence)
  return ordered.filter((r, i) => i > 0 && r.method !== ordered[i - 1]!.method)
})
const nextMethod = computed(() => methodChanges.value.find((r) => run.value && r.method > run.value.method))
const latestMethod = computed(() => methodChanges.value.at(-1))

function modelPoints(points: PlanningModelTrendPoint[] | undefined) {
  const bySeq = new Map<number, TrendPoint>()
  for (const p of points ?? []) {
    const entry = bySeq.get(p.sequence) ?? trendPoint(p.sequence, p.date)
    entry.values[p.class] = (entry.values[p.class] ?? 0) + p.bindings
    bySeq.set(p.sequence, entry)
  }
  return [...bySeq.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v)
}

const canNumbers = computed(() => can(Permission.LookupSubscriber))

/**
 * Whether a class's list can be narrowed by vendor, model or type: in a run that holds every number's
 * models, always; in one built before, for the exposed, LTE-M / NB-IoT-only and not-assessable classes
 * only (the server refuses the rest).
 */
const filtered = computed(() => !!(filter.value.vendor || filter.value.model || filter.value.deviceType))
const narrowable = (view: 'sunset' | 'esim', planningClass: string) =>
  !filtered.value ||
  !!run.value?.hasModelIndex ||
  (view === 'sunset' && ['ready-lpwan', 'exposed', 'not-assessable'].includes(planningClass))
const canCampaign = computed(() => can(Permission.CampaignExport) && can(Permission.LookupSubscriber))
const requesting = ref<'sunset' | 'esim' | null>(null)
const NOT_NARROWABLE = computed(() => t('phrases.olderDelivery'))

/** What the open request asks for, and the size of its class where the page already knows it. */
const campaign = computed<{ request: IdentifierExportRequest; subject: ExportSubject; rows: number | null } | null>(() => {
  const view = requesting.value ?? 'sunset'
  const planningClass = chosen.value[view]
  const why = view === 'sunset' && planningClass === 'not-assessable' ? reason.value : null
  const data = view === 'esim' ? esim.data.value : sunset.data.value
  if (!run.value) return null
  return {
    request: { source: 'campaign', view, class: planningClass, reason: why, runId: run.value.runId, ...filter.value },
    subject: {
      source: 'campaign', view, class: planningClass, reason: why,
      filter: { vendor: filter.value.vendor ?? null, model: filter.value.model ?? null, deviceType: filter.value.deviceType ?? null },
      asOfSequence: run.value.asOfSequence, asOfDate: run.value.asOfDate,
    },
    rows: why ? null : (data?.classes.find((c) => c.class === planningClass)?.numbers ?? null),
  }
})
</script>

<template>
  <div class="flex flex-col gap-5">
    <PageHeader fresh :title="t('pages.planning')" article="planning" :help="t('screens.planning.whatTheHandsetsOnTheNetworkCan')" :tabs="links" :tab="tab">
      <template v-if="data?.catalogue" #actions>
        <span class="tabular text-xs whitespace-nowrap text-[var(--c-text-secondary)]">
          {{ t('shell.catalogueVersion', { n: formatFull(data.catalogue.tacVersionId) }) }}
        </span>
      </template>
    </PageHeader>

    <AsyncBoundary
      :is-loading="status.isPending.value"
      :is-error="status.isError.value"
      :error="status.error.value"
      min-height="12rem"
      @retry="status.refetch()"
    >
      <template v-if="data">
        <Notice v-if="!data.deployed || !run">
          <template v-if="!data.deployed">{{ t('screens.planning.thePlanningTablesAreNotInstalledYet') }}</template>
          <template v-else-if="data.running">
            <I18nT keypath="screens.planning.firstRun" scope="global">
              <template #delivery><DeliveryText :sequence="data.running.asOfSequence" :date="data.running.asOfDate" /></template>
              <template #done>{{ formatFull(data.running.chunksDone) }}</template>
              <template #total>{{ formatFull(data.running.chunksTotal) }}</template>
            </I18nT>
          </template>
          <template v-else>{{ t('screens.planning.noPlanningRunIsPublishedYetThe') }}</template>
        </Notice>

        <template v-if="run">
          <Notice v-if="data.stale" tone="warning">
            <I18nT
              v-if="data.staleCode === 'planning.newerDelivery' && data.dataThrough && data.runs[0]?.asOfDate"
              keypath="screens.planning.newerDelivery"
              scope="global"
            >
              <template #through><DateText :value="data.dataThrough" /></template>
              <template #asOf><DateText :value="data.runs[0].asOfDate" /></template>
            </I18nT>
            <bdi v-else>{{ data.stale }}</bdi>
          </Notice>

          <FilterBar :chips="chips">
            <Field v-slot="{ control }" :label="t('screens.planning.delivery')">
              <Select v-bind="control" v-model="deliveryId">
                <option v-for="{ run: r, label } in deliveries" :key="r.runId" :value="r.runId">
                  {{ r.hasNumbers ? label : t('screens.planning.figuresOnlyDelivery', { delivery: label }) }}
                </option>
              </Select>
            </Field>
            <Field v-slot="{ control }" :label="t('dashboard.lens.filters.vendor')">
              <Search v-bind="control" v-model="vendorText" :list="catalogue ? vendorList : undefined"
                :placeholder="t('dashboard.widget.options.any')" @input="suggest($event, vendors, 'vendor')"
                @keydown.enter="commitVendor" @blur="commitVendor" @clear="commitVendor" />
              <datalist v-if="catalogue" :id="vendorList">
                <option v-for="name in vendors" :key="name" :value="name" />
              </datalist>
            </Field>
            <Field v-slot="{ control }" :label="t('risk.columns.model')">
              <Search v-bind="control" v-model="modelText" :list="catalogue ? modelList : undefined"
                :placeholder="t('dashboard.widget.options.any')" @input="suggest($event, models, 'model')"
                @keydown.enter="commitModel" @blur="commitModel" @clear="commitModel" />
              <datalist v-if="catalogue" :id="modelList">
                <option v-for="name in models" :key="name" :value="name" />
              </datalist>
            </Field>
            <Field v-slot="{ control }" :label="t('dashboard.lens.filters.deviceType')">
              <Select v-if="catalogue" v-bind="control" v-model="deviceType">
                <option value="">{{ t('dashboard.widget.options.any') }}</option>
                <option v-if="deviceType && !types.some(item => item.value === deviceType)" :value="deviceType">{{ deviceType }}</option>
                <option v-for="item in types" :key="item.value" :value="item.value">{{ item.value }}</option>
              </Select>
              <Search v-else v-bind="control" v-model="typeText" :placeholder="t('dashboard.widget.options.any')"
                @keydown.enter="commitType" @blur="commitType" @clear="commitType" />
            </Field>
          </FilterBar>
          <FilterResults v-if="primary" :count="primary.count" :pending="primary.pending" :revision="primary.revision" />

          <section class="flex flex-col gap-4" :class="{ 'opacity-60': primary?.pending }">
            <!-- An older delivery was counted by another method (W1b): said between the filters and the figures. -->
            <Notice v-if="nextMethod">
              <I18nT keypath="screens.planning.olderDelivery" scope="global">
                <template #date><DateText :value="nextMethod.asOfDate" /></template>
              </I18nT>
            </Notice>
            <!-- ====================================================== N1 -->
            <template v-if="tab === 'sunset'">
              <Notice v-if="sunset.isError.value" tone="danger">{{ t('dashboard.cards.risk.overview.notAvailable') }}</Notice>
              <template v-else-if="sunset.data.value">
                <p v-if="sunset.data.value.filtered" class="text-xs text-[var(--c-text-secondary)]">
                  {{ t('screens.planning.narrowedToNumbersHoldingSuchAHandset') }}
                </p>
                <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <button
                    v-for="c in sunset.data.value.classes"
                    :key="c.class"
                    type="button"
                    class="rounded-[var(--radius-lg)] border bg-[var(--c-surface)] p-4 text-start transition-colors hover:border-[var(--c-border-strong)]"
                    :class="chosen.sunset === c.class ? 'border-[var(--c-accent)] ring-1 ring-[var(--c-accent)]' : ''"
                    :aria-pressed="chosen.sunset === c.class"
                    @click="chosen.sunset = c.class; reason = null"
                  >
                    <p class="flex items-center gap-2 text-xs text-[var(--c-text-secondary)]">
                      <span class="size-2 rounded-full" :style="{ background: `var(${CLASS_COLORS[c.class]})` }" aria-hidden="true" />
                      {{ serviceText(c.label) }}
                    </p>
                    <p class="tabular mt-1 text-2xl font-semibold">{{ formatFull(c.numbers) }}</p>
                    <p class="tabular text-2xs text-[var(--c-text-muted)]">
                      {{ t('screens.planning.classFigures', { share: formatPercent(c.sharePercent), bindings: formatFull(c.bindings), handsets: formatFull(c.handsets) }) }}
                    </p>
                  </button>
                </div>

                <div class="grid gap-3 lg:grid-cols-2">
                  <Card :title="t('screens.planning.notAssessableByReason')" :subtitle="t('screens.planning.theFirstReasonThatAppliesToEach')">
                    <DataTable
                      :label="t('screens.planning.notAssessableByReason')"
                      :rows="sunset.data.value.notAssessable"
                      :row-key="r => r.class"
                      compact
                    >
                      <template #cells="{ row: r }">
                        <td>
                          <Button
                            :class="reason === r.class ? 'font-medium text-[var(--c-accent)]' : ''"
                            @click="chosen.sunset = 'not-assessable'; reason = r.class"
                            variant="link"
                            size="sm"
                            wrap
                          >
                            {{ serviceText(r.label) }}
                          </Button>
                        </td>
                        <td class="tabular text-end">{{ formatFull(r.numbers) }}</td>
                        <td class="tabular text-end text-[var(--c-text-muted)]">{{ formatPercent(r.sharePercent) }}</td>
                      </template>
                    </DataTable>
                  </Card>
                  <Card :title="t('screens.planning.insideTheExposedClass')">
                    <dl class="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-xs">
                      <dt class="text-[var(--c-text-secondary)]">{{ t('screens.planning.gsm2GOnlyStrandedByA2G') }}</dt>
                      <dd class="tabular text-end">{{ formatFull(sunset.data.value.exposedGsmOnly) }}</dd>
                      <dt class="text-[var(--c-text-secondary)]">{{ t('screens.planning.holdingAnIoTM2MDevice') }}</dt>
                      <dd class="tabular text-end">{{ formatFull(sunset.data.value.exposedIot) }}</dd>
                      <template v-if="!sunset.data.value.filtered">
                        <dt class="flex items-center gap-1 text-[var(--c-text-secondary)]">
                          <span>{{ t('screens.planning.handsetsAssessedThroughTheirDualSIMPartner') }}</span>
                          <HelpTip article="planning"
                            :label="t('screens.planning.handsetsAssessedThroughTheirDualSIMPartner')"
                            :text="t('screens.planning.sameTACAndASerialOneApart')"
                          />
                        </dt>
                        <dd class="tabular text-end">{{ formatFull(sunset.data.value.paired) }}</dd>
                      </template>
                    </dl>
                    <div v-for="n in sunset.data.value.noData" :key="n.topic" class="mt-3 border-t pt-3 text-xs">
                      <p class="font-medium">{{ t('screens.planning.missingTopic', { topic: serviceText(n.topic) }) }}</p>
                      <p class="mt-0.5 text-[var(--c-text-secondary)]">{{ serviceText(n.reason) }}</p>
                    </div>
                  </Card>
                </div>

                <div class="grid gap-3 lg:grid-cols-2">
                  <Card :title="t('screens.planning.numbersByClassPerPlanningRun')" :subtitle="t('screens.planning.onePointPerDeliveryARunWas')">
                    <template #actions><NotesButton /></template>
                    <PlanningTrendChart
                      v-if="!sunset.data.value.filtered && sunset.data.value.trend.length"
                      :points="sunset.data.value.trend"
                      :series="classSeries('sunset', sunset.data.value.classes)"
                      :unit="t('risk.rules.SharedImeiNumbers30.unit')"
                    />
                    <p v-else class="py-10 text-center text-2xs text-[var(--c-text-muted)]">
                      {{ sunset.data.value.filtered ? t('screens.planning.theTrendIsUnfilteredOnlyOlderRuns') : t('screens.planning.noRunYet') }}
                    </p>
                  </Card>
                  <Card
                    :title="t('screens.planning.bindingsOnEachModelClassPerDelivery')"
                    :subtitle="t('screens.planning.perModelFromTheDashboardSOwn')"
                  >
                    <PlanningTrendChart
                      fill
                      :points="modelPoints(sunset.data.value.modelTrend)"
                      :series="classSeries('sunset', sunset.data.value.classes)"
                      :unit="t('units.bindings')"
                    />
                  </Card>
                </div>

                <Card :title="t('screens.planning.whoHoldsWhat', { v0: serviceText(sunset.data.value.classes.find((c) => c.class === chosen.sunset)?.label) })">
                  <PlanningBreakdown
                    view="sunset"
                    :planning-class="chosen.sunset"
                    :run="run.runId"
                    :filter="filter"
                    :can-export="can(Permission.DataExport)"
                    :can-open-device="can(Permission.DeviceView)"
                  />
                </Card>

                <Card v-if="canNumbers && run.hasNumbers" :title="t('screens.planning.theNumbers')">
                  <template v-if="narrowable('sunset', chosen.sunset)">
                    <div v-if="canCampaign" class="mb-2 flex justify-end">
                      <Button size="sm" variant="secondary" @click="requesting = 'sunset'">{{ t('screens.planning.requestACampaignList') }}</Button>
                    </div>
                    <PlanningNumbers view="sunset" :planning-class="chosen.sunset" :reason="reason" :run="run.runId" :filter="filter" />
                  </template>
                  <p v-else class="text-xs text-[var(--c-text-secondary)]">{{ NOT_NARROWABLE }}</p>
                </Card>
              </template>
              <p v-else class="py-10 text-center text-2xs text-[var(--c-text-muted)]">{{ t('dashboard.sharing.loading') }}</p>
            </template>

            <!-- ====================================================== N3 -->
            <template v-else-if="tab === 'esim'">
              <Notice v-if="esim.isError.value" tone="danger">{{ t('dashboard.cards.risk.overview.notAvailable') }}</Notice>
              <template v-else-if="esim.data.value">
                <div class="grid gap-3 sm:grid-cols-3">
                  <button
                    v-for="c in esim.data.value.classes"
                    :key="c.class"
                    type="button"
                    class="rounded-[var(--radius-lg)] border bg-[var(--c-surface)] p-4 text-start transition-colors hover:border-[var(--c-border-strong)]"
                    :class="chosen.esim === c.class ? 'border-[var(--c-accent)] ring-1 ring-[var(--c-accent)]' : ''"
                    :aria-pressed="chosen.esim === c.class"
                    @click="chosen.esim = c.class"
                  >
                    <p class="flex items-center gap-2 text-xs text-[var(--c-text-secondary)]">
                      <span class="size-2 rounded-full" :style="{ background: `var(${CLASS_COLORS[c.class]})` }" aria-hidden="true" />
                      {{ serviceText(c.label) }}
                    </p>
                    <p class="tabular mt-1 text-2xl font-semibold">{{ formatFull(c.numbers) }}</p>
                    <p class="tabular text-2xs text-[var(--c-text-muted)]">
                      {{ t('screens.planning.classFigures', { share: formatPercent(c.sharePercent), bindings: formatFull(c.bindings), handsets: formatFull(c.handsets) }) }}
                    </p>
                  </button>
                </div>
                <p class="text-2xs text-[var(--c-text-muted)]">
                  {{ t('screens.planning.notStatedIsMostlyOlderHandsetsGSMA') }}
                </p>

                <div v-for="n in esim.data.value.noData" :key="n.topic" class="rounded-[var(--radius-md)] border bg-[var(--c-surface-sunken)] px-4 py-3 text-xs">
                  <p class="font-medium">{{ t('screens.planning.missingTopic', { topic: serviceText(n.topic) }) }}</p>
                  <p class="mt-0.5 text-[var(--c-text-secondary)]">{{ serviceText(n.reason) }}</p>
                </div>

                <div class="grid gap-3 lg:grid-cols-2">
                  <Card :title="t('screens.planning.numbersByClassPerPlanningRun')">
                    <template #actions><NotesButton /></template>
                    <PlanningTrendChart
                      v-if="!esim.data.value.filtered && esim.data.value.trend.length"
                      :points="esim.data.value.trend"
                      :series="classSeries('esim', esim.data.value.classes)"
                      :unit="t('risk.rules.SharedImeiNumbers30.unit')"
                    />
                    <p v-else class="py-10 text-center text-2xs text-[var(--c-text-muted)]">
                      {{ esim.data.value.filtered ? t('screens.planning.theTrendIsUnfilteredOnly') : t('screens.planning.noRunYet') }}
                    </p>
                  </Card>
                  <Card :title="t('screens.planning.bindingsOnESIMCapableModelsPerDelivery')" :subtitle="t('screens.planning.perModelUnderTodaySCatalogueBindings')">
                    <PlanningTrendChart
                      fill
                      :points="modelPoints(esim.data.value.modelTrend)"
                      :series="classSeries('esim', esim.data.value.classes)"
                      :unit="t('units.bindings')"
                    />
                  </Card>
                </div>

                <Card :title="t('screens.planning.whoHoldsWhat', { v0: serviceText(esim.data.value.classes.find((c) => c.class === chosen.esim)?.label) })">
                  <PlanningBreakdown
                    view="esim"
                    :planning-class="chosen.esim"
                    :run="run.runId"
                    :filter="filter"
                    :can-export="can(Permission.DataExport)"
                    :can-open-device="can(Permission.DeviceView)"
                  />
                </Card>

                <Card v-if="canNumbers && run.hasNumbers" :title="t('screens.planning.theNumbers')">
                  <template v-if="narrowable('esim', chosen.esim)">
                    <div v-if="canCampaign" class="mb-2 flex justify-end">
                      <Button size="sm" variant="secondary" @click="requesting = 'esim'">{{ t('screens.planning.requestACampaignList') }}</Button>
                    </div>
                    <PlanningNumbers view="esim" :planning-class="chosen.esim" :run="run.runId" :filter="filter" />
                  </template>
                  <p v-else class="text-xs text-[var(--c-text-secondary)]">{{ NOT_NARROWABLE }}</p>
                </Card>
              </template>
              <p v-else class="py-10 text-center text-2xs text-[var(--c-text-muted)]">{{ t('dashboard.sharing.loading') }}</p>
            </template>

            <!-- ====================================================== N2 -->
            <PlanningBandsView
              v-else-if="tab === 'bands'"
              :run="run.runId"
              :filter="filter"
              :can-export="can(Permission.DataExport)"
              :can-open-device="can(Permission.DeviceView)"
            />

            <!-- ====================================================== NF-06 -->
            <PlanningSlotsView
              v-else-if="tab === 'slots'"
              :run="run"
              :filter="filter"
              :can-export="can(Permission.DataExport)"
              :can-open-device="can(Permission.DeviceView)"
            />

            <!-- ====================================================== N4 -->
            <template v-else-if="tab === 'lifecycle'">
              <PlanningLifecycleView v-if="run.hasNumbers" :run="run.runId" :filter="filter" :can-export="can(Permission.DataExport)" />
              <p v-else class="py-10 text-center text-xs text-[var(--c-text-secondary)]">
                {{ t('screens.planning.theLifecycleFiguresAreKeptForThe') }}
              </p>
            </template>

            <!-- ====================================================== N6 -->
            <PlanningNtnView
              v-else-if="tab === 'ntn'"
              :run="run.runId"
              :filter="filter"
              :can-export="can(Permission.DataExport)"
              :can-open-device="can(Permission.DeviceView)"
            />

            <!-- ====================================================== N5 -->
            <template v-else>
              <Notice v-if="iot.isError.value" tone="danger">{{ t('dashboard.cards.risk.overview.notAvailable') }}</Notice>
              <template v-else-if="iot.data.value">
                <div class="grid gap-3 sm:grid-cols-2">
                  <Card :title="serviceText(iot.data.value.devices.label)" :subtitle="t('screens.planning.modulesModemsDonglesRoutersIoTDevicesAnd')">
                    <p class="tabular text-2xl font-semibold">{{ formatFull(iot.data.value.devices.handsets) }} <span class="text-sm font-normal text-[var(--c-text-secondary)]">{{ t('screens.planning.devicesEstimated') }}</span></p>
                    <p class="tabular text-2xs text-[var(--c-text-muted)]">
                      {{ t('screens.planning.iotFigures', { numbers: formatFull(iot.data.value.devices.numbers), share: formatPercent(iot.data.value.devices.sharePercent), bindings: formatFull(iot.data.value.devices.bindings) }) }}
                    </p>
                  </Card>
                  <Card :title="serviceText(iot.data.value.notClassified.label)">
                    <p class="tabular text-2xl font-semibold">{{ formatFull(iot.data.value.notClassified.bindings) }} <span class="text-sm font-normal text-[var(--c-text-secondary)]">{{ t('units.bindings') }}</span></p>
                    <p class="text-2xs text-[var(--c-text-muted)]">{{ t('screens.planning.neitherPhoneNorIoTCanBeSaid') }}</p>
                  </Card>
                </div>

                <div class="grid gap-3 lg:grid-cols-3">
                  <Card v-for="block in [
                    { title: t('phrases.iotType'), rows: iot.data.value.byDeviceType, count: 'handsets', stored: true },
                    { title: t('phrases.iotExposure'), rows: iot.data.value.exposure, count: 'handsets', stored: false },
                    { title: t('phrases.iotSims'), rows: iot.data.value.simRotation, count: 'numbers', stored: false },
                  ]" :key="block.title" :title="block.title" flush>
                    <DataTable :label="block.title" :rows="block.rows" :row-key="r => r.key" compact>
                      <template #cells="{ row: r }">
                        <td>{{ block.stored ? r.label : serviceText(r.label) }}</td>
                        <td class="tabular text-end">
                          {{ formatFull(block.count === 'numbers' ? r.numbers : r.handsets) }}
                        </td>
                      </template>
                      <template #summary v-if="!block.rows.length">
                        <td class="text-[var(--c-text-muted)]">{{ t('dashboard.cards.risk.overview.notAvailable') }}</td>
                      </template>
                    </DataTable>
                  </Card>
                </div>
                <p class="text-2xs text-[var(--c-text-muted)]">
                  {{ t('screens.planning.devicesAreDistinctIMEIsEstimatedSIMsCarried') }}
                </p>

                <div v-for="n in iot.data.value.noData" :key="n.topic" class="rounded-[var(--radius-md)] border bg-[var(--c-surface-sunken)] px-4 py-3 text-xs">
                  <p class="font-medium">{{ t('screens.planning.missingTopic', { topic: serviceText(n.topic) }) }}</p>
                  <p class="mt-0.5 text-[var(--c-text-secondary)]">{{ serviceText(n.reason) }}</p>
                </div>

                <Card :title="t('screens.planning.iotM2MDevicesByVendorModelAnd')" :subtitle="t('screens.planning.moduleMakersQuectelSIMComFibocomAndOthers')">
                  <PlanningBreakdown
                    view="iot"
                    planning-class="iot"
                    :run="run.runId"
                    :filter="filter"
                    :can-export="can(Permission.DataExport)"
                    :can-open-device="can(Permission.DeviceView)"
                  />
                </Card>
              </template>
              <p v-else class="py-10 text-center text-2xs text-[var(--c-text-muted)]">{{ t('dashboard.sharing.loading') }}</p>
            </template>
          </section>

          <IdentifierExportDialog
            v-if="canCampaign && campaign"
            :open="requesting !== null"
            :request="campaign.request"
            :subject="campaign.subject"
            :identifiers="['msisdn']"
            :rows="campaign.rows"
            file-name="campaign.csv"
            @close="requesting = null"
          />

          <details class="rounded-[var(--radius-md)] border px-4 py-3 text-xs text-[var(--c-text-secondary)]">
            <summary class="cursor-pointer font-medium text-[var(--c-text)]">{{ t('screens.planning.howTheseAreCounted') }}</summary>
            <ul class="mt-2 list-disc space-y-1 ps-5">
              <li>
  <I18nT keypath="screens.planning.countTerms" scope="global">
    <template #number><strong>{{ t('screens.planning.aNumber') }}</strong></template>
    <template #binding><strong>{{ t('dashboard.page.bindingTerm') }}</strong></template>
    <template #handset><strong>{{ t('dashboard.cards.risk.deviceTypes.basis.handset') }}</strong></template>
  </I18nT>
</li>
              <li>
  <I18nT keypath="screens.planning.activeMeaning" scope="global">
    <template #active><strong>{{ t('screens.users.active2') }}</strong></template>
  </I18nT>
</li>
              <li>{{ t('screens.planning.shareBase', { total: formatFull(sunset.data.value?.totalNumbers ?? esim.data.value?.totalNumbers ?? 0) }) }}</li>
              <li>{{ t('screens.planning.aNumberSClassIsDecidedBy') }}</li>
              <I18nT
                v-if="latestMethod"
                :keypath="tab === 'esim' ? 'screens.planning.beforeEsim' : 'screens.planning.beforeSunset'"
                tag="li"
                scope="global"
              >
                <template #date><DateText :value="latestMethod.asOfDate" /></template>
                <template #label>{{ t('service.planningNotStatedForAtLeastOneHandset') }}</template>
              </I18nT>
              <li>{{ t('screens.planning.handsetsAreDistinctIMEIsCountedWithHyperLogLog') }}</li>
              <li>
  <I18nT keypath="screens.planning.runPublication" scope="global">
    <template #time><DateText :value="run.publishedAt" as="datetime" /></template>
    <template #delivery><DeliveryText :sequence="run.asOfSequence" :date="run.asOfDate" /><template v-if="run.asOfDate"> (<DateText :value="run.asOfDate" />)</template></template>
  </I18nT>
</li>
            </ul>
          </details>
        </template>
        <p v-if="data.catalogue" class="tabular text-xs text-[var(--c-text-secondary)]">
          {{ t('shell.catalogueModels', { n: formatFull(data.catalogue.models) }, data.catalogue.models) }}
          {{ t('screens.planning.modelsCarryABandEntryNoRule', { v0: formatFull(data.catalogue.unparsedModels) }) }}
        </p>
      </template>
    </AsyncBoundary>
  </div>
</template>
