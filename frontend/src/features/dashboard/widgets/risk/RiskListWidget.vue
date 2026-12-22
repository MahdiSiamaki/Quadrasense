<script setup lang="ts">
import IdentifierExportDialog from '@/features/exports/IdentifierExportDialog.vue'
import Notice from '@/design-system/Notice.vue'
import DataTable from '@/design-system/DataTable.vue'
import { computed, ref, watch } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { ApiError, saveFile } from '@/api/client'
import { RULE_TITLES, riskReason, columnLabel, useRiskExport, useRiskList, type RiskColumn, type RiskListRequest } from '@/api/risk'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import Button from '@/design-system/Button.vue'
import DateText from '@/design-system/DateText.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import Pagination from '@/design-system/Pagination.vue'
import { Permission, useAuth } from '@/features/auth/useAuth'
import RiskLevelBadge from '@/features/risk/RiskLevelBadge.vue'
import RiskMeasure from '@/features/risk/RiskMeasure.vue'
import type { WidgetViewProps } from '@/features/dashboard/types/widget'
import { formatFull, isolated } from '@/lib/format'
import type { RiskListConfig } from './config'
import EntityDialog from './EntityDialog.vue'
import RiskNotice from './RiskNotice.vue'
import { useRiskSource } from './shared'
import { thresholdProblem } from './threshold'
import HelpTip from '@/design-system/HelpTip.vue'

/**
 * Who a rule lists - a list of identifiers, so it runs only when a person presses Run, and every run
 * is the risk list endpoint's own audited request (ADR-016 §11). It never runs by itself: not on
 * mount, not on the dashboard's Refresh, not in an export.
 *
 * The widget's permissions are the rule's lookup permission as well as risk.view (the host checks
 * them before mounting); the server checks them again. A threshold override is sent for this run
 * only and audited with it; the configured threshold is never changed from here.
 */
const props = defineProps<WidgetViewProps<RiskListConfig>>()
const { t } = useI18n()

const { can } = useAuth()
const { status, ready } = useRiskSource(props)
const config = computed(() => props.instance.config)
const rule = computed(() => status.data.value?.rules.find((r) => r.rule === config.value.rule) ?? null)

const list = useRiskList()
const exporter = useRiskExport()
const page = ref(1)
const result = computed(() => list.data.value ?? null)

const problem = computed(() => (rule.value ? thresholdProblem(rule.value, config.value.thresholdOverride) : null))
const canRun = computed(() => ready.value && rule.value !== null && problem.value === null && props.mode !== 'export')

function request(): RiskListRequest {
  const r = rule.value!
  const hasDeviceType = r.list !== 'Numbers'
  return {
    rule: r.rule,
    view: r.hasDataQualityView ? config.value.view : 'risk',
    threshold: config.value.thresholdOverride,
    tacsThreshold: r.rule === 'Randomisation20' ? config.value.tacsThresholdOverride : null,
    deviceTypes: hasDeviceType ? config.value.deviceTypes : [],
  }
}

function run(toPage = 1) {
  if (!canRun.value) return
  page.value = toPage
  list.mutate({ ...request(), page: toPage, pageSize: config.value.pageSize })
}

// A result is only true of the settings it ran with: a change clears it rather than leaving a list
// on screen under a heading that no longer describes it.
watch(
  () => JSON.stringify(config.value),
  () => {
    list.reset()
    page.value = 1
  },
)

const fileName = computed(() => `risk-${config.value.rule}-${result.value?.view ?? 'risk'}.csv`)
const asking = ref(false)

/** A file that names handsets, SIMs or numbers needs a reason; a masked one names nobody (NF-24). */
async function exportCsv() {
  if (!canRun.value) return
  if (!result.value?.masked) asking.value = true
  else saveFile(await exporter.mutateAsync(request()), fileName.value)
}

const error = computed(() => {
  const e = list.error.value ?? exporter.error.value
  if (!e) return null
  return e instanceof ApiError ? (e.problem?.detail ?? e.problem?.title ?? e.message) : t('dashboard.cards.risk.list.loadError')
})

/** The first three measures: a card is narrower than the risk page, and the reason carries the rest. */
const columns = computed<RiskColumn[]>(() => (result.value?.columns ?? []).slice(0, 3))

const kindLabel = computed(() => t(`dashboard.cards.risk.list.kind.${result.value?.kind ?? 'imsi'}`))
const opened = ref<string | null>(null)

const settingsLine = computed(() => {
  const r = rule.value
  if (!r) return ''
  const override = config.value.thresholdOverride
  const parts = [
    override === null
      ? r.threshold === null
        ? t('dashboard.cards.risk.list.settings.notCalibrated')
        : t('dashboard.cards.risk.list.settings.configured', { n: formatFull(r.threshold) })
      : t('dashboard.cards.risk.list.settings.override', {
          n: formatFull(override),
          configured: r.threshold === null ? t('dashboard.cards.risk.list.settings.none') : formatFull(r.threshold),
        }),
  ]
  if (config.value.view === 'dataQuality' && r.hasDataQualityView) parts.push(t('dashboard.cards.risk.list.settings.dataQualityView'))
  // GSMA's device types are stored as it names them, and keep their own direction.
  if (config.value.deviceTypes.length && r.list !== 'Numbers') parts.push(config.value.deviceTypes.map(isolated).join(t('lists.separator')))
  return parts.join(' · ')
})

/** The footer's threshold sentence: with the TAC threshold where the rule has one, and said when it is this widget's. */
const thresholdKey = computed(() => {
  const r = result.value
  const tacs = r?.tacsThreshold !== null && r?.tacsThreshold !== undefined
  const name = tacs ? (r?.overridden ? 'thresholdTacsOverride' : 'thresholdTacs') : r?.overridden ? 'thresholdOverride' : 'threshold'
  return `dashboard.cards.risk.list.${name}`
})
</script>

<template>
  <div class="flex h-full min-h-0 flex-col gap-3">
    <RiskNotice :status="status.data.value" />

    <AsyncBoundary
      v-if="!status.data.value || ready"
      class="min-h-0 flex-1"
      :is-loading="status.isPending.value"
      :is-error="status.isError.value"
      :error="status.error.value"
      min-height="8rem"
      gap="none"
      @retry="status.refetch()"
    >
      <div class="flex flex-wrap items-start justify-between gap-2">
        <p class="min-w-0 text-xs text-[var(--c-text-secondary)]">
          <I18nT v-if="rule" keypath="dashboard.cards.risk.list.heading" scope="global">
            <template #title><span class="font-medium text-[var(--c-text)]">{{ RULE_TITLES[config.rule] ?? config.rule }}</span></template>
            <template #settings>{{ settingsLine }}</template>
          </I18nT>
          <span v-else class="font-medium text-[var(--c-text)]">{{ RULE_TITLES[config.rule] ?? config.rule }}</span>
        </p>
        <div class="flex shrink-0 items-center gap-2">
          <Button
            v-if="result && can(Permission.DataExport)"
            type="button"
            size="sm"
            variant="ghost"
            :disabled="result.total === 0 || exporter.isPending.value"
            @click="exportCsv"
          >
            {{ t(exporter.isPending.value ? 'dashboard.cards.run.exporting' : 'dashboard.cards.run.export') }}
          </Button>
          <Button type="button" size="sm" :disabled="!canRun || list.isPending.value" @click="run(1)">
            {{ t(list.isPending.value ? 'dashboard.cards.run.running' : result ? 'dashboard.cards.run.runAgain' : 'dashboard.cards.run.run') }}
          </Button>
        </div>
      </div>

      <Notice v-if="problem" tone="danger">{{ problem }}</Notice>
      <!-- The API's refusal is its own sentence, English until the API's words are translated (doc 22, step 5). -->
      <Notice v-else-if="error" tone="danger">
        <bdi>{{ error }}</bdi>
      </Notice>
      <p v-else-if="!result && !list.isPending.value" class="py-6 text-center text-xs text-[var(--c-text-muted)]">
        {{ t('dashboard.cards.risk.list.prompt') }}
      </p>

      <div v-if="result" class="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[var(--radius-md)] border">
        <div class="min-h-0 flex-1">
          <DataTable
            :busy="list.isPending.value"
            :label="t('nav.risk')"
            :rows="result.rows"
            :row-key="row => row.key"
            :detail-label="row => t('riskTable.details', { id: row.key, row: formatFull((result?.rows.indexOf(row) ?? 0) + 1) })"
            compact
            two-lines
          >
            <template #headers>
              <th class="w-[2.25rem]" aria-hidden="true" />
              <th scope="col" class="font-medium">
                {{ t(result.view === 'risk' ? 'dashboard.cards.risk.list.column.level' : 'dashboard.cards.risk.list.column.status') }}
              </th>
              <th scope="col" class="font-medium">{{ kindLabel }}</th>
              <th v-for="c in columns" :key="c.name" scope="col" class="wide-cell font-medium" :class="c.type === 'Number' ? 'text-end' : ''">
                {{ columnLabel(c) }}
              </th>
              <th scope="col" class="min-w-[16rem] font-medium">{{ t('dashboard.cards.risk.list.column.reason') }}</th>
            </template>
            <template #cells="{ row }">
              <td>
                <RiskLevelBadge v-if="result.view === 'risk'" :level="row.level" compact />
                <span v-else class="text-xs text-[var(--c-text-secondary)]">{{
                  t(row.assessable ? 'dashboard.cards.risk.list.overBeforeScreens' : 'dashboard.cards.risk.list.mostlySetAside')
                }}</span>
              </td>
              <td>
                <Button
                  v-if="row.drillable && mode === 'view'"
                  @click="opened = row.key"
                  class="tabular font-mono px-0"
                  variant="link"
                  size="sm"
                >
                  <IdentifierText :value="row.key" />
                </Button>
                <span v-else class="inline-flex items-center gap-1">
                  <span class="font-mono tabular"><IdentifierText :value="row.key" /></span>
                  <HelpTip article="risk-list" v-if="!row.drillable" :label="t('dashboard.cards.risk.list.maskedLabel')" :text="t('dashboard.cards.risk.list.maskedTitle')" />
                </span>
              </td>
              <td v-for="c in columns" :key="c.name" class="wide-cell whitespace-nowrap" :class="c.type === 'Number' ? 'tabular text-end' : ''">
                <RiskMeasure :value="row.values[c.name]" :type="c.type" />
              </td>
              <td class="text-[var(--c-text-secondary)]">
                <!-- A reason is the API's own sentence, English until the API's words are translated (doc 22, step 5). -->
                <p class="line-clamp-2">{{ riskReason(row.reasons[0]) }}</p>
              </td>
            </template>
            <!-- Every reason, as on the Risk page (W9): the first stands in its cell. -->
            <template #detail="{ row }">
              <h3 class="text-xs font-medium text-[var(--c-text-secondary)]">{{ t('riskTable.why') }}</h3>
              <ul class="mt-2 flex list-disc flex-col gap-1.5 ps-4 text-sm">
                <li v-for="reason in row.reasons" :key="reason.rule">{{ riskReason(reason) }}</li>
              </ul>
            </template>
            <template #summary v-if="result.rows.length === 0">
              <td :colspan="columns.length + 3" class="text-center text-[var(--c-text-muted)]">{{ t('dashboard.cards.risk.list.nothing') }}</td>
            </template>
          </DataTable>
        </div>
        <Pagination
          :page="result.page"
          :page-size="result.pageSize"
          :total="result.reachable"
          :loading="list.isPending.value"
          @update:page="run"
        />
      </div>

      <p v-if="result" class="text-xs text-[var(--c-text-muted)]">
        {{
          result.total > result.reachable
            ? t('dashboard.cards.risk.list.listedReachable', { n: formatFull(result.total), reachable: formatFull(result.reachable) })
            : t('dashboard.cards.risk.list.listed', { n: formatFull(result.total) })
        }}
        {{
          t(thresholdKey, {
            n: formatFull(result.threshold),
            tacs: result.tacsThreshold === null ? '' : formatFull(result.tacsThreshold),
          })
        }}
        <I18nT keypath="dashboard.cards.risk.list.version" scope="global">
          <template #version><bdi>{{ result.ruleSetVersion }}</bdi></template>
          <template #date><DateText :value="result.asOf" /></template>
        </I18nT><template v-if="result.masked">{{ ' ' + t('dashboard.cards.risk.list.masked') }}</template>
        {{ t('dashboard.cards.risk.observed') }}
      </p>
    </AsyncBoundary>

    <IdentifierExportDialog
      v-if="rule && result && !result.masked"
      :open="asking"
      :request="{ source: 'risk', list: request() }"
      :subject="{ source: 'risk', rule: result.rule, view: result.view, asOf: result.asOf }"
      :identifiers="[result.kind]"
      :rows="result.reachable"
      :file-name="fileName"
      @close="asking = false"
    />
    <EntityDialog :identifier="opened" :data-through="status.data.value?.dataThrough ?? null" @close="opened = null" />
  </div>
</template>
