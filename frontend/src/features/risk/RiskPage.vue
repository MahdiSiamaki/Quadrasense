<script setup lang="ts">
import DataTable from '@/design-system/DataTable.vue'
import Notice from '@/design-system/Notice.vue'
import PageHeader from '@/design-system/PageHeader.vue'
import { I18nT, useI18n } from 'vue-i18n'
import { computed, ref, watch } from 'vue'
import { CHECK_LABELS, RULE_TITLES, riskDescription, riskReadiness, riskWarning, useRiskDaily, useRiskOverview, useRiskStatus, type RiskListKind, type RiskRule } from '@/api/risk'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import SplitView from '@/design-system/SplitView.vue'
import Card from '@/design-system/Card.vue'
import DateText from '@/design-system/DateText.vue'
import { useRoute } from 'vue-router'
import { Permission, useAuth } from '@/features/auth/useAuth'
import EntityPanel from '@/features/explorer/EntityPanel.vue'
import TimelineView from '@/features/timeline/TimelineView.vue'
import { formatFull } from '@/lib/format'
import ColumnHeading from './ColumnHeading.vue'
import RiskLevelBadge from './RiskLevelBadge.vue'
import ImeiClassesView from './ImeiClassesView.vue'
import RiskLevels from './RiskLevels.vue'
import RiskNew from './RiskNew.vue'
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

type Tab = 'overview' | 'imei' | 'sim' | 'number' | 'classes' | 'rules'

const LISTS: Record<Exclude<Tab, 'overview' | 'classes' | 'rules'>, { label: string; lists: RiskListKind[]; permission: string }> = {
  imei: { get label() { return t('dashboard.titles.sharedImeis') }, lists: ['ImeiWindow', 'ImeiLifetime'], permission: Permission.LookupImei },
  sim: { get label() { return t('dashboard.titles.simsOnManyImeis') }, lists: ['Sims'], permission: Permission.LookupImsi },
  number: { get label() { return t('charts.simChanges') }, lists: ['Numbers'], permission: Permission.LookupSubscriber },
}

const route = useRoute()
type ListTab = keyof typeof LISTS
const lists = computed(() => (Object.keys(LISTS) as ListTab[]).filter(key => can(LISTS[key].permission)))
const tabs = computed(() => [
  { id: 'overview', label: t('screens.risk.overview') },
  ...lists.value.map(id => ({ id, label: LISTS[id].label, quiet: !data.value?.ready })),
  { id: 'classes', label: t('imeiClasses.tab') },
  { id: 'rules', label: t('dashboard.widget.labels.rules') },
].map(item => ({ ...item, to: { query: { tab: item.id } } })))
const tab = computed<Tab>(() => {
  const target = route.query['tab']
  return target === 'rules' || target === 'classes' ? target : lists.value.find(id => id === target) ?? 'overview'
})

function rulesOf(t: Tab): RiskRule[] {
  if (t === 'overview' || t === 'classes' || t === 'rules') return []
  return (data.value?.rules ?? []).filter((r) => LISTS[t].lists.includes(r.list))
}

function targetFor(rule: RiskRule) {
  const id = lists.value.find(key => LISTS[key].lists.includes(rule.list))
  return id ? { query: { tab: id, rule: rule.rule } } : undefined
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
    <PageHeader fresh article="risk" :title="t('nav.risk')" :help="t('screens.risk.numbersSIMsAndIMEIsWhoseObservedChanges')"
      :tabs="tabs" :tab="tab" />
    <Notice v-if="tab === 'overview'">{{ t('shell.riskObservation') }}</Notice>

    <AsyncBoundary
      :is-loading="status.isPending.value"
      :is-error="status.isError.value"
      :error="status.error.value"
      min-height="12rem"
      @retry="status.refetch()"
    >
      <template v-if="data">
        <Notice v-if="data.notReady">
          {{ riskReadiness(data) }}
        </Notice>
        <Notice v-if="data.run && (data.run.stale || data.run.asOf !== data.dataThrough)" tone="warning">
          <template v-if="data.run.stale">{{ riskWarning(data.run) }}{{ ' ' }}</template>
          <I18nT keypath="screens.risk.asOfUntilRefresh" scope="global">
            <template #day><DateText :value="data.run.asOf" /></template>
          </I18nT>
        </Notice>

        <SplitView v-if="data.ready || tab === 'overview' || tab === 'classes' || tab === 'rules'" :aside="!!current">
          <div class="min-w-0">
            <!-- Overview: counts only, naming nobody. -->
            <div v-if="tab === 'overview'" class="flex flex-col gap-3">
            <div class="grid gap-3 sm:grid-cols-2" :class="current ? '2xl:grid-cols-3' : 'xl:grid-cols-4'">
              <Card v-for="r in data.rules" :key="r.rule" :title="RULE_TITLES[r.rule] ?? r.rule">
                <div class="flex flex-col gap-2 text-xs">
                  <template v-if="counts.get(r.rule)">
                    <p class="tabular flex items-baseline gap-2">
                      <span class="text-2xl font-semibold text-[var(--c-text)]">{{ formatFull(counts.get(r.rule)!.listed) }}</span>
                      <RiskNew :count="counts.get(r.rule)!.newEntries" :since="overview.data.value?.comparedWith ?? null" />
                    </p>
                    <div class="flex flex-wrap items-center gap-2">
                      <RiskLevels :count="counts.get(r.rule)!" />
                      <span v-if="counts.get(r.rule)!.dataQuality > 0" class="tabular text-2xs text-[var(--c-text-muted)]">
                        {{ t('screens.risk.qualityCount', { n: formatFull(counts.get(r.rule)!.dataQuality) }) }}
                      </span>
                    </div>
                    <RouterLink v-if="targetFor(r)" :to="targetFor(r)!" class="inline-flex min-h-[1.5rem] w-fit items-center text-xs text-[var(--c-accent)] hover:underline">
                      {{ t('screens.risk.openList') }}
                    </RouterLink>
                  </template>
                  <!-- Loading: the count, its level and the link, at their height, so the cards and the chart under them stay (R43). -->
                  <div
                    v-else-if="r.threshold !== null && (overview.isPending.value || overview.isFetching.value)"
                    class="flex animate-pulse flex-col gap-2"
                    aria-busy="true"
                  >
                    <span class="h-[2.33rem] w-28 rounded bg-[var(--c-surface-sunken)]" />
                    <span class="h-[1.17rem] w-20 rounded bg-[var(--c-surface-sunken)]" />
                    <span class="h-6 w-24 rounded bg-[var(--c-surface-sunken)]" />
                    <span class="sr-only">{{ t('states.loading') }}</span>
                  </div>
                  <p v-else class="text-[var(--c-text-muted)]">
                    {{ r.threshold === null ? t('dashboard.cards.risk.overview.notCalibrated') : t('dashboard.cards.risk.overview.notAvailable') }}
                  </p>
                </div>
              </Card>
            </div>
            <Card
              :title="t('screens.risk.simChangesPerDay')"
              :subtitle="t('screens.risk.numbersWhoseSIMChangedCountedAndSet')"
            >
              <RiskDailyChart v-if="daily.data.value" :days="daily.data.value.days" />
              <p v-else-if="daily.isError.value" class="py-10 text-center text-2xs text-[var(--c-text-muted)]">
                {{ t('dashboard.cards.risk.overview.notAvailable') }}
              </p>
              <AsyncBoundary v-else is-loading :is-error="false" min-height="18rem" />
            </Card>
            </div>

            <ImeiClassesView v-else-if="tab === 'classes'" :compact="!!current" :can-export="can(Permission.DataExport)" @drill="drill" />

            <RiskListView
              v-else-if="tab !== 'rules'"
              :key="tab"
              :rules="rulesOf(tab)"
              :compact="!!current"
              @history="drill($event); timelineOpen = true"
              :device-types="data.deviceTypes"
              :can-export="can(Permission.DataExport)"
              @drill="drill"
            />

            <!-- Rules: read-only. -->
            <Card v-else flush>
              <div class="overflow-x-auto">
                <DataTable :label="t('nav.risk')" :rows="data.rules" :row-key="r => r.rule" compact>
                  <template #headers>
                    <th scope="col" class="font-medium">{{ t('dashboard.widget.labels.rule') }}</th>
                    <th scope="col" class="font-medium">{{ t('dashboard.cards.risk.status.column.window') }}</th>
                    <th scope="col" class="text-end font-medium"><ColumnHeading :label="t('screens.risk.thresholdMoreThan2')" /></th>
                    <th scope="col" class="text-end font-medium [overflow-wrap:normal]!">{{ t('screens.risk.storedFrom2') }}</th>
                    <th scope="col" class="font-medium">{{ t('dashboard.cards.risk.status.column.atMost') }}</th>
                    <th scope="col" class="text-end font-medium"><ColumnHeading :label="t('riskLists.length')" /></th>
                    <th v-if="can(Permission.CaseView)" scope="col" class="text-end font-medium">{{ t('cases.mark.ruleCases') }}</th>
                    <th scope="col" class="font-medium">{{ t('riskLists.setAsideBy') }}</th>
                  </template>
                  <template #cells="{ row: r }">
                    <td class="py-1.5">
                      <p class="font-medium text-[var(--c-text)]">{{ RULE_TITLES[r.rule] ?? r.rule }}</p>
                      <p class="text-2xs text-[var(--c-text-muted)]">{{ riskDescription(r) }}</p>
                    </td>
                    <td class="tabular whitespace-nowrap">
                      <template v-if="r.windowFrom && r.daysWithData !== null && r.windowDays !== null">
                        <I18nT keypath="screens.risk.dayRange" scope="global" :plural="r.windowDays">
                          <template #n>{{ formatFull(r.windowDays) }}</template>
                          <template #period><DateText :value="r.windowFrom" :to="r.windowTo" /></template>
                        </I18nT><br />
                        <span class="text-2xs text-[var(--c-text-muted)]">{{ t('screens.risk.daysOfData', { days: formatFull(r.daysWithData), total: formatFull(r.windowDays) }, r.daysWithData) }}</span>
                      </template>
                      <template v-else>{{ t('dashboard.cards.risk.status.allTime') }}</template>
                    </td>
                    <td class="tabular text-end">
                      <template v-if="r.threshold !== null">
                        {{ formatFull(r.threshold) }}<template v-if="r.tacsThreshold !== null"> / {{ formatFull(r.tacsThreshold) }} {{ t('screens.imports.tacs') }}</template>
                      </template>
                      <span v-else class="text-[var(--c-text-muted)]">{{ t('dashboard.cards.risk.status.notCalibratedShort') }}</span>
                    </td>
                    <td class="tabular text-end">{{ formatFull(r.floor) }}</td>
                    <td><RiskLevelBadge :level="r.ceiling" compact /></td>
                    <td class="tabular py-1.5 text-end">
                      <template v-if="counts.get(r.rule)">
                        {{ formatFull(counts.get(r.rule)!.listed) }}
                        <span class="block text-2xs whitespace-nowrap text-[var(--c-text-muted)]">{{ counts.get(r.rule)!.reference === null
                          ? t('riskLists.noReference') : t('riskLists.reference', { n: formatFull(counts.get(r.rule)!.reference!) }) }}</span>
                        <span v-if="counts.get(r.rule)!.runs" class="block text-2xs whitespace-nowrap text-[var(--c-text-muted)]">{{ t('riskRuns.range', { n: formatFull(counts.get(r.rule)!.runs!.count), least: formatFull(counts.get(r.rule)!.runs!.least), most: formatFull(counts.get(r.rule)!.runs!.most) }, counts.get(r.rule)!.runs!.count) }}</span>
                        <span v-if="counts.get(r.rule)!.capped" class="block text-2xs font-medium text-[var(--c-warning-text)]">{{ t('riskLists.held') }}</span>
                      </template>
                      <template v-else>—</template>
                    </td>
                    <td v-if="can(Permission.CaseView)" class="tabular py-1.5 text-end">
                      <template v-if="counts.get(r.rule)?.cases">
                        {{ formatFull(counts.get(r.rule)!.cases!.opened) }}
                        <template v-if="counts.get(r.rule)!.cases!.opened">
                          <span class="block text-2xs whitespace-nowrap text-[var(--c-text-muted)]">{{ t('cases.mark.ruleConfirmed', { n: formatFull(counts.get(r.rule)!.cases!.confirmed) }) }}</span>
                          <span class="block text-2xs whitespace-nowrap text-[var(--c-text-muted)]">{{ t('cases.mark.ruleDismissed', { n: formatFull(counts.get(r.rule)!.cases!.dismissed) }) }}</span>
                        </template>
                      </template>
                      <template v-else>—</template>
                    </td>
                    <td class="text-2xs text-[var(--c-text-secondary)]">
                      <template v-if="r.cappingChecks.length">
                        {{ r.cappingChecks.map((c) => CHECK_LABELS[c] ?? c).join(t('lists.separator')) }}
                        <template v-if="r.flaggedDays.length">
                           — {{ t('screens.risk.flaggedCount', { n: formatFull(r.flaggedDays.length) }, r.flaggedDays.length) }}
                        </template>
                      </template>
                      <template v-else>—</template>
                    </td>
                  </template>
                </DataTable>
              </div>
              <p class="border-t px-4 py-2 text-2xs text-[var(--c-text-muted)]">
                {{ t('riskLists.rule') }}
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
        <p class="tabular text-xs text-[var(--c-text-secondary)]">
          {{ t('dashboard.widget.labels.rules') }} <bdi dir="ltr">{{ data.ruleSetVersion }}</bdi>
          <template v-if="data.run">
            · <I18nT keypath="screens.risk.published" scope="global">
              <template #v0><DateText :value="data.run.publishedAt" as="datetime" /></template>
            </I18nT>
          </template>
        </p>
      </template>
    </AsyncBoundary>
  </div>
</template>
