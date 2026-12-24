<script setup lang="ts">
import IconButton from '@/design-system/IconButton.vue'
import { useI18n } from 'vue-i18n'
import { computed, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { useEntitySummary, type ExplorerQueryRequest } from '@/api/explorer'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import Button from '@/design-system/Button.vue'
import Card from '@/design-system/Card.vue'
import DateText from '@/design-system/DateText.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import { Permission, useAuth } from '@/features/auth/useAuth'
import RiskEntityCard from '@/features/risk/RiskEntityCard.vue'
import CaseActions from '@/features/cases/CaseActions.vue'
import { networkAgeText } from '@/api/modelArrivals'
import { formatDateBoth, formatFull } from '@/lib/format'
import { INITIAL_DUMP } from '@/lib/initial-dump'
import { daysBefore } from './model'
import PlanSummary from './PlanSummary.vue'
import HelpTip from '@/design-system/HelpTip.vue'

const { t } = useI18n()

/**
 * One number, SIM, handset or TAC, summarised beside the results.
 *
 * The drill-down lives here rather than on its own route: a route would put the identifier in
 * the address bar, and from there into history, bookmarks and every Referer the page sends.
 * The page keeps a back stack instead, so following a number to its SIM and that SIM to its
 * handsets can be retraced.
 *
 * Counts, not lists: what the summary shows is how many, and "List its bindings" turns it into a
 * query in the builder, where the rows can be seen, sorted and narrowed.
 */
const props = withDefaults(
  defineProps<{
    identifier: string
    /** How many entries the back stack holds, this one included. */
    depth: number
    dataThrough: string | null
    canOpenDevice: boolean
    /** False where no query builder is beside the panel to take "List its bindings". */
    canExplore?: boolean
    /** False where the panel is the page's content rather than a side panel that can be put away. */
    closable?: boolean
  }>(),
  { canExplore: true, closable: true },
)

const { can } = useAuth()

const emit = defineEmits<{
  back: []
  close: []
  explore: [request: ExplorerQueryRequest]
  timeline: []
}>()

const summary = useEntitySummary()

watch(
  () => props.identifier,
  (identifier) => summary.mutate(identifier),
  { immediate: true },
)

const data = computed(() => summary.data.value ?? null)

const KIND: Record<string, string> = { get msisdn() { return t('screens.devices.number') }, get imsi() { return t('screens.explorer.sim') }, get imei() { return t('screens.explorer.handsetIMEI') }, get tac() { return t('screens.explorer.modelTAC') } }

const title = computed(() => KIND[data.value?.kind ?? ''] ?? t('screens.explorer.identifier'))

/**
 * The same thing in a sentence. Not title.toLowerCase(): that printed "this handset (imei)" and
 * "this sim" - the acronyms are names and keep their case.
 */
const NOUN: Record<string, string> = { get msisdn() { return t('screens.planning.number') }, get imsi() { return t('screens.explorer.sim') }, get imei() { return t('screens.explorer.handsetIMEI2') }, get tac() { return t('screens.explorer.modelTAC2') } }
const noun = computed(() => NOUN[data.value?.kind ?? ''] ?? t('phrases.identifier'))

const rows = computed(() => {
  const d = data.value
  if (!d) return []
  return [
    { get label() { return t('dashboard.lens.units.bindings') }, total: d.bindings, active: d.activeBindings, show: true },
    { get label() { return t('dashboard.widget.options.numbers') }, total: d.numbers, active: d.activeNumbers, show: d.kind !== 'msisdn' },
    { get label() { return t('dashboard.cards.risk.deviceTypes.unit.sims') }, total: d.sims, active: d.activeSims, show: d.kind !== 'imsi' },
    { get label() { return t('screens.explorer.handsetsIMEIs') }, total: d.handsets, active: d.activeHandsets, show: d.kind !== 'imei' },
  ].filter((r) => r.show)
})

function listBindings() {
  const d = data.value
  if (!d) return
  emit(
    'explore',
    d.kind === 'tac'
      ? {
          dataset: 'Bindings',
          where: { logic: 'And', children: [{ field: 'tac', operator: 'Equals', values: [d.identifier] }] },
          groupBy: ['imei'],
          measures: [{ name: 'sims', aggregate: 'CountDistinct', field: 'imsi' }],
          sort: [{ field: 'sims', descending: true }],
        }
      : {
          dataset: 'Bindings',
          where: { logic: 'And', children: [{ field: d.kind, operator: 'Equals', values: [d.identifier] }] },
          sort: [{ field: 'lastChangeDate', descending: true }],
        },
  )
}

function history() {
  const d = data.value
  if (!d || !props.dataThrough || d.kind === 'tac') return
  emit('explore', {
    dataset: 'Events',
    where: {
      logic: 'And',
      children: [
        { field: d.kind, operator: 'Equals', values: [d.identifier] },
        { field: 'date', operator: 'Between', values: [daysBefore(props.dataThrough, 89), props.dataThrough] },
      ],
    },
    sort: [{ field: 'date', descending: true }],
    pageSize: 100,
  })
}
</script>

<template>
  <Card :title="title">
    <template #subtitle><IdentifierText :value="data?.identifier ?? identifier" :kind="data?.kind" /></template>
    <template #actions>
      <div class="flex items-center gap-1">
        <Button v-if="depth > 1" size="sm" variant="ghost" @click="emit('back')">{{ t('screens.explorer.back') }}</Button>
        <IconButton icon="close" :label="t('screens.explorer.closeSummary')" v-if="closable" @click="emit('close')" />
      </div>
    </template>

    <AsyncBoundary
      :is-loading="summary.isPending.value"
      :is-error="summary.isError.value"
      :error="summary.error.value"
      :is-empty="data !== null && !data.found"
      :empty-message="t('screens.explorer.noBindingHoldsThis', { v0: noun })"
      min-height="10rem"
      @retry="summary.mutate(identifier)"
    >
      <div v-if="data" class="flex flex-col gap-4">
        <dl class="grid grid-cols-2 gap-x-4 gap-y-3">
          <div v-for="row in rows" :key="row.label">
            <dt class="text-2xs text-[var(--c-text-muted)]">{{ row.label }}</dt>
            <dd class="tabular text-lg font-semibold">
              {{ formatFull(row.total) }}
              <span class="text-xs font-normal text-[var(--c-text-secondary)]">
                {{ formatFull(row.active) }} {{ t('charts.tooltip.active') }}
              </span>
            </dd>
          </div>
          <div v-if="data.firstSeen">
            <dt class="text-2xs text-[var(--c-text-muted)]">{{ t('dashboard.cards.newModels.headers.firstSeen') }}</dt>
            <dd class="tabular text-sm font-medium">
              <template v-if="data.firstSeenIsDumpWindow">
                <span class="inline-flex items-center gap-1">
                  <span>{{ t('screens.explorer.initialDump') }}</span>
                  <HelpTip article="explorer"
                    :label="t('screens.explorer.initialDump')"
                    :text="t('screens.explorer.seenAtSomePointBetweenAnd', { v0: formatDateBoth(INITIAL_DUMP.start), v1: formatDateBoth(INITIAL_DUMP.end) })"
                  />
                </span>
              </template>
              <template v-else><DateText :value="data.firstSeen" /></template>
              <span v-if="data.networkAgeDays !== null" class="flex items-center gap-1 text-2xs font-normal text-[var(--c-text-muted)]">
                <span>{{ t('screens.explorer.ageLabel', { age: networkAgeText(data.networkAgeDays, data.firstSeenIsDumpWindow) }) }}</span>
                <HelpTip article="explorer"
                  :label="t('screens.explorer.ageLabel', { age: networkAgeText(data.networkAgeDays, data.firstSeenIsDumpWindow) })"
                  :text="t('screens.explorer.daysSinceFirstSeenInThisData')"
                />
              </span>
            </dd>
          </div>
          <div>
            <dt class="text-2xs text-[var(--c-text-muted)]">{{ t('screens.devices.lastChange') }}</dt>
            <dd class="tabular text-sm font-medium">
              <template v-if="data.lastChange"><DateText :value="data.lastChange" /></template>
              <span v-else class="inline-flex items-center gap-1 text-[var(--c-text-muted)]">
                <span>{{ t('screens.devices.dumpOnly') }}</span>
                <HelpTip article="explorer" :label="t('screens.devices.dumpOnly')" :text="t('screens.explorer.noDailyFileHasMentionedItOnly')" />
              </span>
            </dd>
          </div>
        </dl>

        <div v-if="data.tac" class="rounded-[var(--radius-md)] bg-[var(--c-surface-sunken)] px-3 py-2">
          <p class="text-sm font-medium">
            <bdi>{{ data.model ?? t('screens.explorer.modelNotInTheGSMADatabase') }}</bdi>
            <span v-if="data.brand" class="font-normal text-[var(--c-text-secondary)]">{{ ' ' }}· <bdi>{{ data.brand }}</bdi></span>
          </p>
          <p class="text-2xs text-[var(--c-text-muted)]">
            {{ t('risk.columns.tac') }} <span class="tabular font-mono">{{ data.tac }}</span>
            <template v-if="canOpenDevice">
              ·
              <RouterLink :to="`/devices/${data.tac}`" class="text-[var(--c-accent)] hover:underline">
                {{ t('screens.explorer.devicePage') }}
              </RouterLink>
            </template>
          </p>
        </div>

        <div class="flex flex-wrap gap-2">
          <Button v-if="canExplore" size="sm" variant="primary" @click="listBindings">
            {{ data.kind === 'tac' ? t('screens.explorer.itsHandsetsBySIMCount') : t('screens.explorer.listItsBindings') }}
          </Button>
          <Button v-if="data.kind !== 'tac'" size="sm" @click="emit('timeline')">{{ t('dashboard.cards.risk.entity.timeline') }}</Button>
          <Button v-if="canExplore && data.kind !== 'tac' && dataThrough" size="sm" variant="ghost" @click="history">{{ t('screens.explorer.eventsLast90Days') }}</Button>
        </div>

        <!-- Risk verdicts, for those who may see them. The server judges; this only shows. -->
        <div v-if="data.kind !== 'tac' && can(Permission.RiskView)" class="border-t pt-3">
          <RiskEntityCard :identifier="identifier" />
        </div>

        <div v-if="data.kind !== 'tac' && can(Permission.CaseView)" class="flex flex-wrap items-center gap-2 border-t pt-3">
          <CaseActions :subject="{ kind: data.kind, value: data.identifier }" :origin="{ source: 'explorer' }" />
        </div>

        <!-- What the numbers above are not; said where they are read. -->
        <ul class="flex list-disc flex-col gap-0.5 ps-4 text-2xs text-[var(--c-text-muted)]">
          <li>{{ t('screens.explorer.activeMeansTheFeedHasNotYet') }}</li>
          <li>{{ t('screens.explorer.handsetsAreCountedByIMEIAndA') }}</li>
        </ul>

        <details class="text-2xs text-[var(--c-text-muted)]">
          <summary class="cursor-pointer">{{ t('screens.explorer.whatThisCost') }}</summary>
          <div class="mt-2"><PlanSummary :plan="data.plan" compact /></div>
        </details>
      </div>
    </AsyncBoundary>
  </Card>
</template>
