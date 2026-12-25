<script setup lang="ts">
import Button from '@/design-system/Button.vue'
import { computed, ref } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { useKpiSummary } from '@/api/dashboard'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import DateText from '@/design-system/DateText.vue'
import DayRuns from '@/design-system/DayRuns.vue'
import { useQueryActive, useWidgetData } from '@/features/dashboard/composables/useWidgetData'
import type { SnapshotData } from '@/features/dashboard/types/snapshot'
import type { WidgetViewProps } from '@/features/dashboard/types/widget'
import { useFreshness, useWorkerHealth } from '@/features/imports/useImportQueries'
import { useTacVersions } from '@/features/imports/useTacVersions'
import { dayRuns } from '@/lib/calendar'
import { formatFull } from '@/lib/format'
import type { FreshnessConfig } from './config'
import HelpTip from '@/design-system/HelpTip.vue'

/**
 * How current the dashboard's data is - the old page's top card, unchanged in what it says.
 *
 * Every figure on a dashboard is only as trustworthy as this answer: a vendor share of 41.8% means one
 * thing if it describes yesterday and something else if the last import was six weeks ago. Three
 * facts, in the order they change a reader's interpretation: how recent the data is, which days are
 * missing, and which TAC mapping the names come from - and, optionally, the pipeline.
 *
 * The figures and the day named here come from two places, the KPI marts and the import history.
 * During a mart rebuild they disagree - the dashboard serves the newest delivery whose marts are
 * complete - and the card says so rather than show one delivery's numbers under another's date. The
 * KPI is deliberately the unfiltered one, spelled as "no filter" is everywhere, so it shares one
 * cache entry with the page.
 */
const props = defineProps<WidgetViewProps<FreshnessConfig>>()
const { t } = useI18n()
type Snapshot = SnapshotData<'ops.freshness'>

const config = computed(() => props.instance.config)
const active = useQueryActive(props)

const freshnessQuery = useFreshness({ enabled: active })
const healthQuery = useWorkerHealth({ enabled: () => active.value && config.value.showPipeline })
const tacQuery = useTacVersions({ enabled: () => active.value && config.value.showTac })
const kpiQuery = useKpiSummary(() => ({ includeUnknownDevice: false }), { enabled: active })

const freshness = useWidgetData(props, freshnessQuery, (raw) => (raw as Snapshot).freshness)
const health = useWidgetData(props, healthQuery, (raw) => (raw as Snapshot).workerHealth)
const tacVersions = useWidgetData(props, tacQuery, (raw) => (raw as Snapshot).tacVersions)
const kpi = useWidgetData(props, kpiQuery, (raw) => (raw as Snapshot).kpi ?? undefined)

const sqm = computed(() => freshness.data.value?.find((f) => f.sourceCode === 'SQM') ?? null)
const activeTac = computed(() => tacVersions.data.value?.find((v) => v.status === 'Active') ?? null)
const pendingTac = computed(() => tacVersions.data.value?.filter((v) => v.status === 'Ready') ?? [])

const martBehind = computed(() => {
  const served = kpi.data.value?.deliveryDate ?? null
  const imported = sqm.value?.latestBusinessDate ?? null
  if (!imported || !kpi.data.value || served === imported) return null
  return { served, imported }
})

/**
 * How to read the days-behind figure. From the one delivery pattern observed: files arrive about four
 * weeks behind the day they describe. 35 days is that lag plus a week; past 45 the delivery has
 * stopped rather than slipped. Stated here rather than hidden in a colour.
 */
const lagTone = computed(() => {
  const days = sqm.value?.daysBehind
  if (days === null || days === undefined) return 'var(--c-text-muted)'
  if (days > 45) return 'var(--c-danger-text)'
  if (days > 35) return 'var(--c-warning-text)'
  return 'var(--c-success-text)'
})

const RUNS_SHOWN = 4
const showAllRuns = ref(false)
/** Distinct missing days: the source's list may name one twice. */
const missing = computed(() => [...new Set(sqm.value?.missingBusinessDates ?? [])])
const hiddenRuns = computed(() => Math.max(0, dayRuns(missing.value).length - RUNS_SHOWN))
const link = computed(() => props.mode === 'view')
</script>

<template>
  <AsyncBoundary
    class="h-full"
    :is-loading="freshness.isPending.value"
    :is-error="freshness.isError.value"
    :error="freshness.error.value"
    min-height="4rem"
    gap="none"
    @retry="freshness.refetch()"
  >
    <dl class="grid h-full content-start gap-x-8 gap-y-4 overflow-auto sm:grid-cols-2 lg:grid-cols-4">
      <div>
        <dt class="text-xs text-[var(--c-text-muted)]">{{ t('dashboard.cards.freshness.dataThrough') }}</dt>
        <dd class="tabular mt-1 text-lg font-semibold tracking-tight"><DateText :value="sqm?.latestBusinessDate" /></dd>
        <dd class="mt-0.5 text-xs" :style="{ color: lagTone }">
          <template v-if="sqm?.daysBehind !== null && sqm?.daysBehind !== undefined">{{
            t('dashboard.cards.freshness.behind', { n: formatFull(sqm.daysBehind) }, sqm.daysBehind)
          }}</template>
          <template v-else>{{ t('dashboard.cards.freshness.noImport') }}</template>
        </dd>
        <dd v-if="martBehind" class="mt-1 flex items-center gap-1 text-xs text-[var(--c-warning-text)]">
          <span>
            <I18nT keypath="dashboard.cards.freshness.figuresFrom" scope="global">
              <template #date><DateText :value="martBehind.served" :empty="t('dashboard.cards.freshness.initialDump')" /></template>
            </I18nT>
          </span>
          <HelpTip article="freshness" :label="t('dashboard.cards.freshness.whyOlder')" :text="t('dashboard.cards.freshness.rebuildingTitle')" />
        </dd>
        <dd v-if="sqm?.dashboardPendingSince" class="mt-1 text-xs text-[var(--c-warning-text)]">
          {{ t('dashboard.cards.freshness.pending') }}
          <span class="text-[var(--c-text-muted)]"><I18nT keypath="dashboard.cards.freshness.pendingSince" scope="global">
            <template #time><DateText :value="sqm.dashboardPendingSince" as="datetime" /></template>
          </I18nT></span>
        </dd>
      </div>

      <div>
        <dt class="text-xs text-[var(--c-text-muted)]">{{ t('dashboard.cards.freshness.notDelivered') }}</dt>
        <dd class="tabular mt-1 text-lg font-semibold tracking-tight" :style="{ color: missing.length ? 'var(--c-warning-text)' : 'var(--c-success-text)' }">
          {{ formatFull(missing.length) }}
        </dd>
        <dd class="mt-0.5 text-xs text-[var(--c-text-secondary)]">
          <I18nT
            v-if="missing.length"
            :keypath="hiddenRuns > 0 && !showAllRuns ? 'dashboard.cards.freshness.gapsMore' : 'dashboard.cards.freshness.gaps'"
            scope="global"
          >
            <template #runs><DayRuns :days="missing" :limit="showAllRuns ? undefined : RUNS_SHOWN" /></template>
            <template #more>
              <Button @click="showAllRuns = true" variant="link" size="sm" wrap class="h-auto! border-0! px-0! text-xs!">
                {{ t('dashboard.cards.freshness.morePeriods', { n: formatFull(hiddenRuns) }, hiddenRuns) }}
              </Button>
            </template>
          </I18nT>
          <template v-else>{{ t('dashboard.cards.freshness.allPresent') }}</template>
        </dd>
      </div>

      <div v-if="config.showTac">
        <dt class="text-xs text-[var(--c-text-muted)]">{{ t('dashboard.cards.freshness.deviceDatabase') }}</dt>
        <dd class="mt-1 text-lg font-semibold tracking-tight">
          <!-- A version's label is a name, and keeps its own direction. -->
          <bdi v-if="activeTac">{{ activeTac.versionLabel }}</bdi>
          <template v-else>{{ tacVersions.isPending.value ? '…' : t('dashboard.cards.freshness.noneActive') }}</template>
        </dd>
        <dd class="mt-0.5 text-xs text-[var(--c-text-secondary)]">
          <template v-if="pendingTac.length">
            <component :is="link ? RouterLink : 'span'" :to="link ? '/imports' : undefined" class="font-medium text-[var(--c-warning-text)]" :class="link ? 'hover:underline' : ''">
              {{ t('dashboard.cards.ops.versionsWaiting', { n: formatFull(pendingTac.length) }, pendingTac.length) }}
            </component>
          </template>
          <I18nT v-else-if="activeTac?.activatedAt" keypath="dashboard.cards.ops.activated" scope="global">
            <template #time><DateText :value="activeTac.activatedAt" as="relative" /></template>
          </I18nT>
          <template v-else>{{ t('dashboard.cards.freshness.mapping') }}</template>
        </dd>
      </div>

      <div v-if="config.showPipeline">
        <dt class="text-xs text-[var(--c-text-muted)]">{{ t('dashboard.cards.freshness.pipeline') }}</dt>
        <dd class="mt-1 text-lg font-semibold tracking-tight" :style="{ color: (sqm?.failedLast7Days ?? 0) > 0 ? 'var(--c-danger-text)' : 'var(--c-text)' }">
          <template v-if="(health.data.value?.running ?? 0) > 0">{{
            t('dashboard.cards.ops.running', { n: formatFull(health.data.value?.running ?? 0) })
          }}</template>
          <template v-else-if="(sqm?.failedLast7Days ?? 0) > 0">{{ t('dashboard.cards.ops.failed', { n: formatFull(sqm?.failedLast7Days ?? 0) }) }}</template>
          <template v-else>{{ t('dashboard.cards.ops.idle') }}</template>
        </dd>
        <dd class="mt-0.5 text-xs text-[var(--c-text-secondary)]">
          <component :is="link ? RouterLink : 'span'" :to="link ? '/imports' : undefined" :class="link ? 'hover:text-[var(--c-text)] hover:underline' : ''">
            {{ t(link ? 'dashboard.cards.freshness.queuedOpen' : 'dashboard.cards.ops.queued', { n: formatFull(health.data.value?.queued ?? 0) }) }}
          </component>
        </dd>
      </div>
    </dl>
  </AsyncBoundary>
</template>
