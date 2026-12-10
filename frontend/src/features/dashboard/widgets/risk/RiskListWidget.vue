<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { ApiError, saveFile } from '@/api/client'
import { RULE_TITLES, columnLabel, useRiskExport, useRiskList, type RiskColumn, type RiskListRequest } from '@/api/risk'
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

async function exportCsv() {
  if (!canRun.value) return
  const file = await exporter.mutateAsync(request())
  saveFile(file, `risk-${config.value.rule}-${request().view}.csv`)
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
            {{ t(exporter.isPending.value ? 'dashboard.cards.risk.list.exporting' : 'dashboard.cards.risk.list.export') }}
          </Button>
          <Button type="button" size="sm" :disabled="!canRun || list.isPending.value" @click="run(1)">
            {{ t(list.isPending.value ? 'dashboard.cards.risk.list.running' : result ? 'dashboard.cards.risk.list.runAgain' : 'dashboard.cards.risk.list.run') }}
          </Button>
        </div>
      </div>

      <p v-if="problem" class="text-xs text-[var(--c-danger-text)]" role="alert">{{ problem }}</p>
      <!-- The API's refusal is its own sentence, English until the API's words are translated (doc 22, step 5). -->
      <p v-else-if="error" class="rounded-[var(--radius-md)] border px-3 py-2 text-xs text-[var(--c-text-secondary)]" role="alert">
        <bdi>{{ error }}</bdi>
      </p>
      <p v-else-if="!result && !list.isPending.value" class="py-6 text-center text-xs text-[var(--c-text-muted)]">
        {{ t('dashboard.cards.risk.list.prompt') }}
      </p>

      <div v-if="result" class="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[var(--radius-md)] border">
        <div class="min-h-0 flex-1 overflow-auto">
          <table class="w-full text-xs" :aria-busy="list.isPending.value">
            <thead class="sticky top-0 bg-[var(--c-surface-sunken)] text-start text-2xs text-[var(--c-text-muted)]">
              <tr>
                <th scope="col" class="px-2 py-1.5 font-medium">
                  {{ t(result.view === 'risk' ? 'dashboard.cards.risk.list.column.level' : 'dashboard.cards.risk.list.column.status') }}
                </th>
                <th scope="col" class="px-2 py-1.5 font-medium">{{ kindLabel }}</th>
                <th v-for="c in columns" :key="c.name" scope="col" class="px-2 py-1.5 font-medium" :class="c.type === 'Number' ? 'text-end' : ''">
                  {{ columnLabel(c) }}
                </th>
                <th scope="col" class="min-w-[16rem] px-2 py-1.5 font-medium">{{ t('dashboard.cards.risk.list.column.reason') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="result.rows.length === 0">
                <td :colspan="columns.length + 3" class="px-2 py-6 text-center text-[var(--c-text-muted)]">{{ t('dashboard.cards.risk.list.nothing') }}</td>
              </tr>
              <tr v-for="row in result.rows" :key="row.key" class="border-t align-top">
                <td class="px-2 py-1.5">
                  <RiskLevelBadge v-if="result.view === 'risk'" :level="row.level" compact />
                  <span v-else class="text-2xs text-[var(--c-text-secondary)]">{{
                    t(row.assessable ? 'dashboard.cards.risk.list.overBeforeScreens' : 'dashboard.cards.risk.list.mostlySetAside')
                  }}</span>
                </td>
                <td class="px-2 py-1.5">
                  <button
                    v-if="row.drillable && mode === 'view'"
                    type="button"
                    class="font-mono tabular text-[var(--c-accent)] hover:underline"
                    @click="opened = row.key"
                  >
                    <IdentifierText :value="row.key" />
                  </button>
                  <span v-else class="font-mono tabular" :title="row.drillable ? undefined : t('dashboard.cards.risk.list.maskedTitle')"><IdentifierText :value="row.key" /></span>
                </td>
                <td v-for="c in columns" :key="c.name" class="px-2 py-1.5 whitespace-nowrap" :class="c.type === 'Number' ? 'tabular text-end' : ''">
                  <RiskMeasure :value="row.values[c.name]" :type="c.type" />
                </td>
                <td class="px-2 py-1.5 text-[var(--c-text-secondary)]">
                  <!-- A reason is the API's own sentence, English until the API's words are translated (doc 22, step 5). -->
                  <p class="line-clamp-2" :title="row.reasons.map((r) => r.text).join('\n')"><bdi>{{ row.reasons[0]?.text }}</bdi></p>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <Pagination
          :page="result.page"
          :page-size="result.pageSize"
          :total="result.reachable"
          :loading="list.isPending.value"
          @update:page="run"
        />
      </div>

      <p v-if="result" class="text-2xs text-[var(--c-text-muted)]">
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

    <EntityDialog :identifier="opened" :data-through="status.data.value?.dataThrough ?? null" @close="opened = null" />
  </div>
</template>
