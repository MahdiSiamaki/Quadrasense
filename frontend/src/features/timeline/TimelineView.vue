<script setup lang="ts">
import { I18nT, useI18n } from 'vue-i18n'
import { computed, ref, watch } from 'vue'
import { ApiError } from '@/api/client'
import { iccidFromImsi } from '@/api/iccid'
import { KIND_LABEL, useTimeline, type Timeline, type TimelineKind } from '@/api/timeline'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import Button from '@/design-system/Button.vue'
import Card from '@/design-system/Card.vue'
import DateText from '@/design-system/DateText.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import SegmentedControl from '@/design-system/SegmentedControl.vue'
import { formatConjunction, formatFull, formatImei, formatMsisdn } from '@/lib/format'
import FirstSeen from './FirstSeen.vue'
import HeldPeriods from './HeldPeriods.vue'
import TimelineChart, { type ChartRow } from './TimelineChart.vue'

const { t } = useI18n()

/**
 * One number's, SIM's or handset's history: every binding over time, or the bindings combined by
 * what they were bound to - a number's SIMs (its SIM swaps), a SIM's handsets, a handset's SIMs.
 *
 * Read from the binding history, so it is the same cost for a handset with five bindings as for
 * one with eight thousand. What it can say is limited by the feed, and it says so where it
 * matters: "active" is "not yet removed by the feed", the dump is a month not a moment, and an
 * IMEI is one radio, not a phone.
 */
const props = withDefaults(
  defineProps<{
    identifier: string
    /** False where the timeline is the page's content rather than a panel that can be put away. */
    closable?: boolean
  }>(),
  { closable: true },
)
const emit = defineEmits<{ drill: [identifier: string]; close: [] }>()

const timeline = useTimeline()
watch(
  () => props.identifier,
  (identifier) => timeline.mutate(identifier),
  { immediate: true },
)

const data = computed<Timeline | null>(() => timeline.data.value ?? null)

/** By default: what the question usually is - a number's SIMs, a SIM's handsets, a handset's SIMs. */
const DEFAULT_VIEW: Record<TimelineKind, TimelineKind> = { msisdn: 'imsi', imsi: 'imei', imei: 'imsi' }

type View = TimelineKind | 'bindings'
const view = ref<View>('bindings')
watch(data, (t) => {
  if (!t) return
  const preferred = DEFAULT_VIEW[t.kind]
  view.value = t.groups.some((g) => g.kind === preferred) ? preferred : (t.groups[0]?.kind ?? 'bindings')
})

const views = computed(() => {
  const record = data.value
  if (!record) return []
  const kinds = [...new Set(record.groups.map((g) => g.kind))]
  const BY: Record<TimelineKind, string> = { get msisdn() { return t('screens.timeline.byNumber') }, get imsi() { return t('screens.timeline.bySIM') }, get imei() { return t('screens.timeline.byHandset') } }
  return [
    ...kinds.map((k) => ({ id: k as View, label: BY[k] })),
    { id: 'bindings' as View, get label() { return t('screens.timeline.everyBinding') } },
  ]
})

const LIMIT = 200
const showAll = ref(false)
watch(view, () => (showAll.value = false))

function shown(kind: TimelineKind | null, value: string | null): string {
  if (value === null) return t('phrases.withheld')
  if (value.includes('*')) return value
  return kind === 'msisdn' ? formatMsisdn(value) : kind === 'imei' ? formatImei(value) : value
}

const allRows = computed<ChartRow[]>(() => {
  const record = data.value
  if (!record) return []

  if (view.value !== 'bindings') {
    return record.groups
      .filter((g) => g.kind === view.value)
      .map((g) => ({
        id: `${g.kind}:${g.key}`,
        label: shown(g.kind, g.key),
        sublabel:
          g.kind === 'imei'
            ? (g.model ?? (g.tac ? t('screens.timeline.tacNotInGSMA', { v0: g.tac }) : t('screens.timeline.noUsableIMEI')))
            : t('screens.devices.binding', { v0: formatFull(g.bindings) }, g.bindings),
        drill: g.drillable ? g.key : null,
        active: g.active,
        periods: g.periods,
      }))
  }

  // Each binding is labelled by what it adds to the centre: the two identifiers that are not it.
  return record.bindings.map((b, i) => {
    const parts = (['msisdn', 'imsi', 'imei'] as TimelineKind[])
      .filter((k) => k !== record.kind)
      .map((k) => shown(k, k === 'msisdn' ? b.msisdn : k === 'imsi' ? b.imsi : b.imei))
    // The SIM's ICCID, derived from its IMSI, rides in the second line, where there is room.
    const iccid = record.kind === 'imsi' ? null : iccidFromImsi(b.imsi)
    return {
      id: `b${i}`,
      label: parts[0] ?? '',
      sublabel: [parts[1], iccid ? t('screens.timeline.iccid2', { v0: iccid }) : null, b.model].filter(Boolean).join(' · '),
      drill: null,
      active: b.active,
      periods: b.periods,
      events: b.events,
    }
  })
})

const rows = computed(() => (showAll.value ? allRows.value : allRows.value.slice(0, LIMIT)))

const axisEnd = computed(() => {
  const record = data.value
  if (!record) return ''
  return record.dataThrough ?? record.summary.lastChange ?? record.dumpWindowEnd
})

const problem = computed(() => {
  const error = timeline.error.value
  if (!(error instanceof ApiError)) return null
  return { title: error.problem?.title ?? t('states.requestFailed'), detail: error.problem?.detail ?? null, status: error.status }
})

const centreText = computed(() => (data.value ? shown(data.value.kind, data.value.identifier) : props.identifier))
const centreIccid = computed(() => (data.value?.kind === 'imsi' ? iccidFromImsi(data.value.identifier) : null))
</script>

<template>
  <Card :title="data ? t('screens.timeline.timeline', { v0: KIND_LABEL[data.kind].one }) : t('dashboard.cards.risk.entity.timeline')">
    <template #subtitle>
      <IdentifierText :value="centreText" /><template v-if="centreIccid"> · <I18nT keypath="screens.timeline.derivedIccid" scope="global"><template #id><IdentifierText :value="centreIccid" /></template></I18nT></template>
    </template>
    <template #actions>
      <div class="flex flex-wrap items-center gap-2">
        <SegmentedControl
          v-if="views.length > 1"
          v-model="view"
          :options="views.map((v) => ({ value: v.id, label: v.label }))"
          :label="t('dashboard.catalogue.show')"
        />
        <button
          v-if="closable"
          type="button"
          class="grid size-7 place-items-center rounded-[var(--radius-md)] text-[var(--c-text-muted)] hover:bg-[var(--c-surface-hover)] hover:text-[var(--c-text)]"
          :aria-label="t('screens.timeline.closeTimeline')"
          @click="emit('close')"
        >
          <span aria-hidden="true" class="text-lg leading-none">&times;</span>
        </button>
      </div>
    </template>

    <!-- A history that is missing or still being built answers 503, and the reason is the message. -->
    <div
      v-if="problem && problem.status === 503"
      class="rounded-[var(--radius-md)] border border-[var(--c-warning)] bg-[var(--c-warning-subtle)] px-3 py-2 text-xs"
      role="status"
    >
      <p class="font-semibold text-[var(--c-warning-text)]">{{ problem.title }}</p>
      <p class="mt-0.5 text-[var(--c-text-secondary)]">{{ problem.detail }}</p>
    </div>

    <AsyncBoundary
      v-else
      :is-loading="timeline.isPending.value"
      :is-error="timeline.isError.value"
      :error="timeline.error.value"
      :is-empty="data !== null && data.bindings.length === 0"
      :empty-message="t('screens.timeline.noBindingHasEverHeldThisIdentifier')"
      min-height="12rem"
      @retry="timeline.mutate(identifier)"
    >
      <div v-if="data" class="flex flex-col gap-4">
        <dl class="tabular grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 lg:grid-cols-6">
          <div class="col-span-2">
            <dt class="text-2xs text-[var(--c-text-muted)]">{{ t('dashboard.cards.newModels.headers.firstSeen') }}</dt>
            <dd class="text-sm font-medium"><FirstSeen :date="data.summary.firstSeen" :in-dump="data.summary.firstSeenIsDumpWindow" :dump-from="data.dumpWindowStart" :dump-to="data.dumpWindowEnd" /></dd>
          </div>
          <div>
            <dt class="text-2xs text-[var(--c-text-muted)]">{{ t('screens.devices.lastChange') }}</dt>
            <dd class="text-sm font-medium">
              <template v-if="data.summary.lastChange"><DateText :value="data.summary.lastChange" /></template>
              <span v-else class="text-[var(--c-text-muted)]" :title="t('screens.explorer.noDailyFileHasMentionedItOnly')">{{ t('screens.devices.dumpOnly') }}</span>
            </dd>
          </div>
          <div>
            <dt class="text-2xs text-[var(--c-text-muted)]">{{ t('dashboard.lens.units.bindings') }}</dt>
            <dd class="text-sm font-medium">
              {{ formatFull(data.summary.bindings) }}
              <span class="text-xs font-normal text-[var(--c-text-secondary)]">{{ formatFull(data.summary.activeBindings) }} {{ t('charts.tooltip.active') }}</span>
            </dd>
          </div>
          <div v-if="data.kind !== 'msisdn' && !data.withheld.includes('msisdn')">
            <dt class="text-2xs text-[var(--c-text-muted)]">{{ t('dashboard.widget.options.numbers') }}</dt>
            <dd class="text-sm font-medium">{{ formatFull(data.summary.numbers) }}</dd>
          </div>
          <div v-if="data.kind !== 'imsi' && !data.withheld.includes('imsi')">
            <dt class="text-2xs text-[var(--c-text-muted)]">{{ t('dashboard.cards.risk.deviceTypes.unit.sims') }}</dt>
            <dd class="text-sm font-medium">{{ formatFull(data.summary.sims) }}</dd>
          </div>
          <div v-if="data.kind !== 'imei' && !data.withheld.includes('imei')">
            <dt class="text-2xs text-[var(--c-text-muted)]">{{ t('screens.explorer.handsetsIMEIs') }}</dt>
            <dd class="text-sm font-medium">{{ formatFull(data.summary.handsets) }}</dd>
          </div>
          <div v-if="data.kind === 'imei'">
            <dt class="text-2xs text-[var(--c-text-muted)]">{{ t('risk.columns.model') }}</dt>
            <dd class="text-sm font-medium">{{ data.model ?? (data.tac ? t('screens.timeline.tacNotInGSMA', { v0: data.tac }) : '—') }}</dd>
          </div>
        </dl>

        <!-- What the reader may not see, and what the feed did that does not fit. -->
        <ul class="flex flex-col gap-1 text-2xs">
          <li v-if="data.withheld.length" class="text-[var(--c-warning-text)]">
            {{ t('screens.timeline.withheld', { kinds: formatConjunction(data.withheld.map(k => KIND_LABEL[k].many)) }) }}
          </li>
          <li v-if="data.masked" class="text-[var(--c-warning-text)]">
            <I18nT keypath="screens.timeline.masked" scope="global">
              <template #permission><code dir="ltr" class="font-mono">identifier.reveal</code></template>
            </I18nT>
          </li>
          <li v-if="data.truncated" class="text-[var(--c-warning-text)]">
            {{ t('screens.timeline.truncated', { n: formatFull(data.maxBindings) }, data.maxBindings) }}
          </li>
          <li v-if="data.summary.redundantAdds || data.summary.orphanRemoves" class="text-[var(--c-text-muted)]">
            {{ t(data.summary.redundantAdds === 1 ? 'screens.timeline.singleAdd' : 'screens.timeline.multipleAdds',
              { adds: formatFull(data.summary.redundantAdds), removes: formatFull(data.summary.orphanRemoves) },
              data.summary.orphanRemoves) }}
          </li>
          <li v-if="data.summary.stateDisagreements" class="text-[var(--c-warning-text)]">
            {{ t('screens.timeline.differentState', { n: formatFull(data.summary.stateDisagreements) }, data.summary.stateDisagreements) }}
          </li>
        </ul>

        <div class="overflow-x-auto">
          <div class="min-w-[44rem]">
            <TimelineChart
              :rows="rows"
              :from="data.dumpWindowStart"
              :dump-end="data.dumpWindowEnd"
              :to="axisEnd"
              @drill="(id) => emit('drill', id)"
            />
          </div>
        </div>

        <Button v-if="!showAll && allRows.length > LIMIT" size="sm" variant="ghost" class="w-fit" @click="showAll = true">
          {{ t('screens.timeline.allRows', { n: formatFull(allRows.length) }) }}
        </Button>

        <!-- The legend states the limits of the data in the place it is read. -->
        <div class="flex flex-wrap items-center gap-x-5 gap-y-1 border-t pt-3 text-2xs text-[var(--c-text-muted)]">
          <span class="inline-flex items-center gap-1.5">
            <span class="legend-hatch inline-block h-3 w-5 rounded-[2px] border" aria-hidden="true" />
            {{ t('screens.timeline.initialDumpSeenAtSomePointIn') }}
          </span>
          <span class="inline-flex items-center gap-1.5">
            <span class="inline-block h-2 w-5 rounded-[2px] bg-[var(--c-accent)]" aria-hidden="true" />
            {{ t('screens.timeline.heldByTheFeedActiveMeansNot') }}
          </span>
          <span v-if="view === 'bindings'" class="inline-flex items-center gap-1.5">
            <span class="inline-block h-3 w-0.5 bg-[var(--c-text)]" aria-hidden="true" /> {{ t('screens.timeline.addOrRemove') }}
            <span class="ms-2 inline-block h-3 w-0.5 bg-[var(--c-warning)]" aria-hidden="true" /> {{ t('screens.timeline.oneThatChangedNothing') }}
          </span>
          <span v-if="data.kind === 'imei' || view === 'imei'">{{ t('screens.timeline.anIMEIIsOneRadioNotOne') }}</span>
        </div>

        <!-- The same facts as text: for reading closely, copying, and screen readers. -->
        <details class="text-xs">
          <summary class="cursor-pointer text-[var(--c-text-secondary)]">{{ t('charts.riskDistribution.asTable') }}</summary>
          <div class="mt-2 overflow-x-auto">
            <table class="w-full text-start">
              <thead class="border-b text-2xs tracking-wide text-[var(--c-text-muted)] uppercase">
                <tr>
                  <th scope="col" class="px-2 py-1.5 font-medium">{{ view === 'bindings' ? t('screens.timeline.binding') : KIND_LABEL[view].one }}</th>
                  <th scope="col" class="px-2 py-1.5 font-medium">{{ t('dashboard.cards.newModels.headers.firstSeen') }}</th>
                  <th scope="col" class="px-2 py-1.5 font-medium">{{ t('screens.devices.lastChange') }}</th>
                  <th scope="col" class="px-2 py-1.5 font-medium">{{ t('screens.security.state') }}</th>
                  <th scope="col" class="px-2 py-1.5 font-medium">{{ t('screens.timeline.held') }}</th>
                </tr>
              </thead>
              <tbody class="divide-y">
                <template v-if="view === 'bindings'">
                  <tr v-for="(b, i) in showAll ? data.bindings : data.bindings.slice(0, LIMIT)" :key="i">
                    <td class="tabular px-2 py-1 font-mono"><IdentifierText :value="allRows[i]?.label ?? ''" /> <span dir="ltr" class="font-sans text-[var(--c-text-muted)]">{{ allRows[i]?.sublabel }}</span></td>
                    <td class="tabular px-2 py-1"><FirstSeen :date="b.firstSeen" :in-dump="b.firstSeenIsDumpWindow" :dump-from="data.dumpWindowStart" :dump-to="data.dumpWindowEnd" /></td>
                    <td class="tabular px-2 py-1"><DateText :value="b.lastChange" :empty="t('screens.devices.dumpOnly')" /></td>
                    <td class="px-2 py-1">{{ b.active ? t('screens.users.active2') : t('screens.explorer.ended2') }}</td>
                    <td class="tabular px-2 py-1"><HeldPeriods :periods="b.periods" /></td>
                  </tr>
                </template>
                <template v-else>
                  <tr v-for="g in data.groups.filter((x) => x.kind === view).slice(0, showAll ? undefined : LIMIT)" :key="g.key">
                    <td class="tabular px-2 py-1 font-mono"><IdentifierText :value="shown(g.kind, g.key)" /></td>
                    <td class="tabular px-2 py-1"><FirstSeen :date="g.firstSeen" :in-dump="g.firstSeenIsDumpWindow" :dump-from="data.dumpWindowStart" :dump-to="data.dumpWindowEnd" /></td>
                    <td class="tabular px-2 py-1"><DateText :value="g.lastChange" :empty="t('screens.devices.dumpOnly')" /></td>
                    <td class="px-2 py-1">{{ g.active ? t('screens.users.active2') : t('screens.explorer.ended2') }}</td>
                    <td class="tabular px-2 py-1"><HeldPeriods :periods="g.periods" /></td>
                  </tr>
                </template>
              </tbody>
            </table>
          </div>
        </details>

        <p class="tabular text-2xs text-[var(--c-text-muted)]">
          <I18nT keypath="screens.timeline.timelineCost" scope="global" :plural="data.rowsRead">
            <template #day><DateText :value="data.dataThrough" empty="—" /></template>
            <template #ms>{{ formatFull(data.elapsedMs) }}</template>
            <template #rows>{{ formatFull(data.rowsRead) }}</template>
          </I18nT>
        </p>
      </div>
    </AsyncBoundary>
  </Card>
</template>

<style scoped>
.legend-hatch {
  background-image: repeating-linear-gradient(135deg, var(--c-border-strong) 0, var(--c-border-strong) 1px, transparent 1px, transparent 4px);
}
</style>
