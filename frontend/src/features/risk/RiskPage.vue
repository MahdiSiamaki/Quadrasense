<script setup lang="ts">
import { I18nT, useI18n } from 'vue-i18n'
import { computed, ref, watch } from 'vue'
import { CHECK_LABELS, RULE_TITLES, riskDescription, useRiskDaily, useRiskOverview, useRiskStatus, type RiskListKind, type RiskRule } from '@/api/risk'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import SplitView from '@/design-system/SplitView.vue'
import Card from '@/design-system/Card.vue'
import DateText from '@/design-system/DateText.vue'
import SegmentedControl, { tabId } from '@/design-system/SegmentedControl.vue'
import { Permission, useAuth } from '@/features/auth/useAuth'
import EntityPanel from '@/features/explorer/EntityPanel.vue'
import TimelineView from '@/features/timeline/TimelineView.vue'
import { formatDateTimeBoth, formatFull } from '@/lib/format'
import ColumnHeading from './ColumnHeading.vue'
import RiskLevelBadge from './RiskLevelBadge.vue'
import RiskListView from './RiskListView.vue'
import RiskDailyChart from './RiskDailyChart.vue'

const { t } = useI18n()

/**
 * Risk signals: who is out of line, by which rule, on how much clean evidence.
 *
 * The page decides nothing. Levels and reasons come from the server, judged with the configured rule
 * set against measures the import worker computed; the page lists them, lets a person open one, and
 * says plainly what the data cannot show. Identifiers never enter the URL: lists are POSTed and
 * drill-down is a panel.
 */
const { can } = useAuth()
const status = useRiskStatus()
const data = computed(() => status.data.value ?? null)
const overview = useRiskOverview(() => data.value?.ready === true)
const daily = useRiskDaily(() => data.value?.ready === true)

type Tab = 'overview' | 'imei' | 'sim' | 'number' | 'rules'

const LISTS: Record<Exclude<Tab, 'overview' | 'rules'>, { label: string; lists: RiskListKind[]; permission: string; kind: string }> = {
  imei: { get label() { return t('dashboard.titles.sharedImeis') }, lists: ['ImeiWindow', 'ImeiLifetime'], permission: Permission.LookupImei, get kind() { return t('risk.rules.HighDeviceCount30.unit') } },
  sim: { get label() { return t('dashboard.titles.simsOnManyImeis') }, lists: ['Sims'], permission: Permission.LookupImsi, get kind() { return t('dashboard.cards.risk.deviceTypes.unit.sims') } },
  number: { get label() { return t('charts.simChanges') }, lists: ['Numbers'], permission: Permission.LookupSubscriber, get kind() { return t('service.numberPlural') } },
}

const tab = ref<Tab>('overview')
const focus = ref<string | null>(null)

const tabs = computed(() => [
  { id: 'overview' as Tab, get label() { return t('screens.risk.overview') }, disabled: null as string | null },
  ...(Object.entries(LISTS) as [Exclude<Tab, 'overview' | 'rules'>, (typeof LISTS)['imei']][]).map(([id, l]) => ({
    id: id as Tab,
    label: l.label,
    disabled: !can(l.permission as never)
      ? t('screens.risk.listsByIdentifierWhichNeedsThePermission', { v0: l.kind, v1: l.permission })
      : data.value && !data.value.ready
        ? data.value.notReady
        : null,
  })),
  { id: 'rules' as Tab, get label() { return t('dashboard.widget.labels.rules') }, disabled: null as string | null },
])

function rulesOf(t: Tab): RiskRule[] {
  if (t === 'overview' || t === 'rules') return []
  return (data.value?.rules ?? []).filter((r) => LISTS[t].lists.includes(r.list))
}

function open(rule: string) {
  const r = data.value?.rules.find((x) => x.rule === rule)
  if (!r) return
  const t = (Object.keys(LISTS) as Exclude<Tab, 'overview' | 'rules'>[]).find((k) => LISTS[k].lists.includes(r.list))
  if (!t || tabs.value.find((x) => x.id === t)?.disabled) return
  focus.value = rule
  tab.value = t
}

const counts = computed(() => new Map((overview.data.value?.rules ?? []).map((c) => [c.rule, c])))

// ------------------------------------------------------------------ drill-down

const stack = ref<string[]>([])
const current = computed(() => stack.value[stack.value.length - 1] ?? null)
const timelineOpen = ref(false)
watch(current, (identifier) => {
  if (identifier === null) timelineOpen.value = false
})

function drill(identifier: string) {
  if (current.value !== identifier) stack.value.push(identifier)
}
</script>

<template>
  <div class="flex flex-col gap-5">
    <header class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 class="text-xl font-semibold tracking-tight">{{ t('nav.risk') }}</h1>
        <p class="mt-0.5 max-w-3xl text-sm text-[var(--c-text-secondary)]">
          {{ t('screens.risk.numbersSIMsAndIMEIsWhoseObservedChanges') }}
        </p>
      </div>

      <div v-if="data" class="flex flex-wrap gap-2 text-xs text-[var(--c-text-secondary)]">
        <span v-if="data.dataThrough" class="tabular inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1">
          <span>{{ t('dashboard.cards.freshness.dataThrough') }} <DateText :value="data.dataThrough" /></span>
        </span>
        <span
          v-if="data.run"
          class="tabular inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1"
          :title="t('screens.risk.published', { v0: formatDateTimeBoth(data.run.publishedAt) })"
        >
          <span
            class="size-1.5 rounded-full"
            :class="data.run.stale ? 'bg-[var(--c-warning)]' : 'bg-[var(--c-success)]'"
            aria-hidden="true"
          />
          <span>
  <I18nT keypath="screens.risk.asOfDay" scope="global">
    <template #day><DateText :value="data.run.asOf" /></template>
  </I18nT>
</span>
        </span>
        <span class="tabular inline-flex items-center rounded-full border px-2.5 py-1" :title="t('dashboard.cards.risk.status.rulesTitle')">
          {{ t('dashboard.widget.labels.rules') }} {{ data.ruleSetVersion }}
        </span>
      </div>
    </header>

    <AsyncBoundary
      :is-loading="status.isPending.value"
      :is-error="status.isError.value"
      :error="status.error.value"
      min-height="12rem"
      @retry="status.refetch()"
    >
      <template v-if="data">
        <p
          v-if="data.notReady"
          class="rounded-[var(--radius-md)] border bg-[var(--c-surface-sunken)] px-4 py-3 text-sm text-[var(--c-text-secondary)]"
          role="status"
        >
          {{ data.notReady }}
        </p>
        <p
          v-if="data.run?.stale"
          class="rounded-[var(--radius-md)] border border-[var(--c-warning)] bg-[var(--c-warning-subtle)] px-4 py-3 text-sm text-[var(--c-text)]"
          role="status"
        >
          {{ data.run.staleCode === 'risk.measuresChanged' ? t('service.riskMeasuresChanged') : data.run.stale }}{{ ' ' }}
          <I18nT keypath="screens.risk.asOfUntilRefresh" scope="global">
            <template #day><DateText :value="data.run.asOf" /></template>
          </I18nT>
        </p>

        <SegmentedControl
          :model-value="tab"
          class="w-fit"
          tabs
          panel-id="risk-panel"
          :options="tabs.map((t) => ({ value: t.id, label: t.label, disabled: t.disabled }))"
          :label="t('nav.risk')"
          @update:model-value="(next) => { focus = null; tab = next }"
        />

        <SplitView
          id="risk-panel"
          role="tabpanel"
          :aria-labelledby="tabId('risk-panel', tabs.findIndex((t) => t.id === tab))"
          :aside="!!current"
        >
          <div class="min-w-0">
            <!-- Overview: counts only, naming nobody. -->
            <div v-if="tab === 'overview'" class="flex flex-col gap-3">
            <div class="grid gap-3 sm:grid-cols-2" :class="current ? '2xl:grid-cols-3' : 'xl:grid-cols-4'">
              <Card v-for="r in data.rules" :key="r.rule" :title="RULE_TITLES[r.rule] ?? r.rule">
                <div class="flex flex-col gap-2 text-xs">
                  <template v-if="counts.get(r.rule)">
                    <p class="tabular text-2xl font-semibold text-[var(--c-text)]">{{ formatFull(counts.get(r.rule)!.listed) }}</p>
                    <div class="flex flex-wrap items-center gap-2">
                      <RiskLevelBadge :level="counts.get(r.rule)!.level" :capped="counts.get(r.rule)!.capped" compact />
                      <span v-if="counts.get(r.rule)!.dataQuality > 0" class="tabular text-2xs text-[var(--c-text-muted)]">
                        {{ t('screens.risk.qualityCount', { n: formatFull(counts.get(r.rule)!.dataQuality) }) }}
                      </span>
                    </div>
                    <button type="button" class="w-fit text-xs text-[var(--c-accent)] hover:underline" @click="open(r.rule)">
                      {{ t('screens.risk.openList') }}
                    </button>
                  </template>
                  <p v-else class="text-[var(--c-text-muted)]">
                    {{
                      r.threshold === null
                        ? t('dashboard.cards.risk.overview.notCalibrated')
                        : overview.isPending.value || overview.isFetching.value
                          ? t('dashboard.sharing.loading')
                          : t('dashboard.cards.risk.overview.notAvailable')
                    }}
                  </p>
                </div>
              </Card>
            </div>
            <Card
              :title="t('screens.risk.simChangesPerDay')"
              :subtitle="t('screens.risk.numbersWhoseSIMChangedCountedAndSet')"
            >
              <RiskDailyChart v-if="daily.data.value" :days="daily.data.value.days" />
              <p v-else class="py-10 text-center text-2xs text-[var(--c-text-muted)]">
                {{ daily.isError.value ? t('dashboard.cards.risk.overview.notAvailable') : t('dashboard.sharing.loading') }}
              </p>
            </Card>
            </div>

            <RiskListView
              v-else-if="tab !== 'rules'"
              :key="`${tab}:${focus ?? ''}`"
              :rules="rulesOf(tab)"
              :initial="focus"
              :device-types="data.deviceTypes"
              :can-export="can(Permission.DataExport)"
              @drill="drill"
            />

            <!-- Rules: read-only. -->
            <Card v-else flush>
              <div class="overflow-x-auto">
                <table class="w-full text-xs">
                  <thead class="bg-[var(--c-surface-sunken)] text-start align-top text-2xs text-[var(--c-text-muted)]">
                    <tr>
                      <th scope="col" class="px-3 py-2 font-medium">{{ t('dashboard.widget.labels.rule') }}</th>
                      <th scope="col" class="px-3 py-2 font-medium">{{ t('dashboard.cards.risk.status.column.window') }}</th>
                      <th scope="col" class="px-3 py-2 text-end font-medium"><ColumnHeading :label="t('screens.risk.thresholdMoreThan2')" /></th>
                      <th scope="col" class="px-3 py-2 text-end font-medium">{{ t('screens.risk.storedFrom2') }}</th>
                      <th scope="col" class="px-3 py-2 font-medium">{{ t('dashboard.cards.risk.status.column.atMost') }}</th>
                      <th scope="col" class="px-3 py-2 font-medium">{{ t('dashboard.cards.risk.status.column.heldBy') }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="r in data.rules" :key="r.rule" class="border-t align-top">
                      <td class="px-3 py-2">
                        <p class="font-medium text-[var(--c-text)]">{{ RULE_TITLES[r.rule] ?? r.rule }}</p>
                        <p class="text-2xs text-[var(--c-text-muted)]">{{ riskDescription(r) }}</p>
                      </td>
                      <td class="tabular px-3 py-2 whitespace-nowrap">
                        <template v-if="r.windowFrom && r.daysWithData !== null && r.windowDays !== null">
                          <I18nT keypath="screens.risk.dayRange" scope="global" :plural="r.windowDays">
                            <template #n>{{ formatFull(r.windowDays) }}</template>
                            <template #period><DateText :value="r.windowFrom" :to="r.windowTo" /></template>
                          </I18nT><br />
                          <span class="text-2xs text-[var(--c-text-muted)]">{{ t('screens.risk.daysOfData', { days: formatFull(r.daysWithData), total: formatFull(r.windowDays) }, r.daysWithData) }}</span>
                        </template>
                        <template v-else>{{ t('dashboard.cards.risk.status.allTime') }}</template>
                      </td>
                      <td class="tabular px-3 py-2 text-end">
                        <template v-if="r.threshold !== null">
                          {{ formatFull(r.threshold) }}<template v-if="r.tacsThreshold !== null"> / {{ formatFull(r.tacsThreshold) }} {{ t('screens.imports.tacs') }}</template>
                        </template>
                        <span v-else class="text-[var(--c-text-muted)]">{{ t('dashboard.cards.risk.status.notCalibratedShort') }}</span>
                      </td>
                      <td class="tabular px-3 py-2 text-end">{{ formatFull(r.floor) }}</td>
                      <td class="px-3 py-2"><RiskLevelBadge :level="r.ceiling" compact /></td>
                      <td class="px-3 py-2 text-2xs text-[var(--c-text-secondary)]">
                        <template v-if="r.cappingChecks.length">
                          {{ r.cappingChecks.map((c) => CHECK_LABELS[c] ?? c).join(', ') }}
                          <template v-if="r.flaggedDays.length">
                             — {{ t('screens.risk.flaggedCount', { n: formatFull(r.flaggedDays.length) }, r.flaggedDays.length) }}
                          </template>
                        </template>
                        <template v-else>—</template>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p class="border-t px-4 py-2 text-2xs text-[var(--c-text-muted)]">
                {{ t('screens.risk.thresholdSource') }}
                {{ data.maxDefectShare === null
                  ? t('screens.risk.allSetAside')
                  : t('screens.risk.shareSetAside', { share: formatFull(Math.round(data.maxDefectShare * 100)) }) }}
              </p>
            </Card>
          </div>

          <TimelineView v-if="timelineOpen && current" :identifier="current" @drill="drill" @close="timelineOpen = false" />

          <template #aside>
            <EntityPanel
              v-if="current"
              :key="current"
              :identifier="current"
              :depth="stack.length"
              :data-through="data.dataThrough"
              :can-open-device="can(Permission.DeviceView)"
              :can-explore="false"
              @back="stack.pop()"
              @close="stack = []"
              @timeline="timelineOpen = true"
            />
          </template>
        </SplitView>

        <p class="text-2xs text-[var(--c-text-muted)]">
          {{ t('screens.risk.observedNotProvenThisDataHasNo') }}
        </p>
      </template>
    </AsyncBoundary>
  </div>
</template>
