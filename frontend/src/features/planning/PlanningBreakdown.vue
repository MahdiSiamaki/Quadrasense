<script setup lang="ts">
import Notice from '@/design-system/Notice.vue'
import DataTable from '@/design-system/DataTable.vue'
import { serviceText } from '@/i18n/service'
import { useI18n } from 'vue-i18n'
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { saveFile } from '@/api/client'
import { usePlanningBreakdown, usePlanningBreakdownExport, type PlanningBy, type PlanningFilter, type PlanningView } from '@/api/planning'
import Button from '@/design-system/Button.vue'
import SegmentedControl from '@/design-system/SegmentedControl.vue'
import { formatFull } from '@/lib/format'
import HelpTip from '@/design-system/HelpTip.vue'

const { t } = useI18n()

/**
 * One class of a planning view, by vendor, model, device type or TAC - who holds what.
 *
 * A number holding two models is counted under each, so the rows do not add up to the class: the
 * column says "numbers holding it", and its figures are merged estimates. The rows are the largest
 * groups by active bindings, ordered by numbers: the server merges the estimates of those groups only.
 */
const props = defineProps<{
  view: PlanningView
  planningClass: string
  run: number | null
  filter: PlanningFilter
  canExport: boolean
  /** Whether a model links to its device page. */
  canOpenDevice: boolean
}>()

const by = ref<PlanningBy>('vendor')
const breakdown = usePlanningBreakdown(
  () => props.view,
  () => props.planningClass,
  by,
  () => props.run,
  () => props.filter,
  () => props.planningClass !== '',
)
const rows = computed(() => breakdown.data.value?.rows ?? [])

const exporter = usePlanningBreakdownExport()
async function exportCsv() {
  const file = await exporter.mutateAsync({ view: props.view, class: props.planningClass, by: by.value, runId: props.run, ...props.filter })
  saveFile(file, `planning-${props.view}-${props.planningClass}-by-${by.value}.csv`)
}

const ALL: { value: PlanningBy; label: string }[] = [
  { value: 'vendor', get label() { return t('dashboard.lens.filters.vendor') } },
  { value: 'model', get label() { return t('risk.columns.model') } },
  { value: 'deviceType', get label() { return t('dashboard.lens.filters.deviceType') } },
  { value: 'tac', get label() { return t('risk.columns.tac') } },
  { value: 'year', get label() { return t('slots.year') } },
]
const BY = computed(() => ALL.filter((b) => b.value !== 'year' || props.view === 'slots'))

const unknownKey = (key: string) => key.startsWith('(unknown')
</script>

<template>
  <div class="flex flex-col gap-3">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <SegmentedControl v-model="by" :options="BY" :label="t('screens.planning.breakDownBy')" />
      <Button v-if="canExport" size="sm" variant="secondary" :pending="exporter.isPending.value" :disabled="!breakdown.data.value || breakdown.isPlaceholderData?.value || breakdown.isError.value" @click="exportCsv">
        {{ t('dashboard.cards.run.export') }}
      </Button>
    </div>

    <Notice v-if="breakdown.isError.value" tone="danger">{{ t('dashboard.cards.risk.overview.notAvailable') }}</Notice>
    <p v-else-if="!breakdown.data.value" class="py-6 text-center text-2xs text-[var(--c-text-muted)]">{{ t('dashboard.sharing.loading') }}</p>
    <p v-else-if="rows.length === 0" class="py-6 text-center text-2xs text-[var(--c-text-muted)]">{{ t('screens.planning.nothingInThisClass') }}</p>

    <div v-else class="overflow-x-auto" :class="{ 'opacity-60': breakdown.isPlaceholderData?.value }">
      <DataTable :label="t('nav.planning')" :rows="rows" :row-key="r => r.key" compact>
        <template #headers>
          <th scope="col" class="font-medium">{{ BY.find((b) => b.value === by)?.label }}</th>
          <th scope="col" class="text-end font-medium">
            <span class="inline-flex items-center gap-1"><span>{{ t('screens.planning.numbersHoldingItEstimated') }}</span><HelpTip article="planning" :label="t('screens.planning.numbersHoldingItEstimated')" :text="t('screens.planning.aNumberHoldingTwoOfTheseIs')" /></span>
          </th>
          <th scope="col" class="text-end font-medium">{{ t('charts.activeBindings') }}</th>
          <th scope="col" class="text-end font-medium"><span class="inline-flex items-center gap-1"><span>{{ t('dashboard.widget.options.handsetsEstimated') }}</span><HelpTip article="planning" :label="t('dashboard.widget.options.handsetsEstimated')" :text="t('screens.planning.distinctIMEIsEstimated')" /></span></th>
        </template>
        <template #cells="{ row: r }">
          <td>
            <RouterLink
              v-if="canOpenDevice && r.tac && (by === 'tac' || by === 'model')"
              :to="`/devices/${r.tac}`"
              class="text-[var(--c-accent)] hover:underline"
          >
              <bdi>{{ r.label }}</bdi>
            </RouterLink>
            <bdi v-else :class="unknownKey(r.key) ? 'text-[var(--c-text-muted)]' : ''">{{ unknownKey(r.key) ? serviceText(r.label) : r.label }}</bdi>
            <span v-if="by === 'tac'" class="tabular ms-2 text-2xs text-[var(--c-text-muted)]">{{ r.key || '—' }}</span>
          </td>
          <td class="tabular text-end">{{ formatFull(r.numbers) }}</td>
          <td class="tabular text-end">{{ formatFull(r.bindings) }}</td>
          <td class="tabular text-end">{{ formatFull(r.handsets) }}</td>
        </template>
      </DataTable>
      <p v-if="(breakdown.data.value?.total ?? 0) > rows.length" class="border-t px-3 py-2 text-2xs text-[var(--c-text-muted)]">
        {{ t('screens.planning.largestGroups', { shown: formatFull(rows.length), total: formatFull(breakdown.data.value!.total) }) }}
      </p>
    </div>
  </div>
</template>
