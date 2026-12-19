<script setup lang="ts">
import { serviceText } from '@/i18n/service'
import { useI18n } from 'vue-i18n'
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { saveFile } from '@/api/client'
import { usePlanningBreakdown, usePlanningBreakdownExport, type PlanningBy, type PlanningFilter, type PlanningView } from '@/api/planning'
import Button from '@/design-system/Button.vue'
import SegmentedControl from '@/design-system/SegmentedControl.vue'
import { formatFull } from '@/lib/format'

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

const BY: { value: PlanningBy; label: string }[] = [
  { value: 'vendor', get label() { return t('dashboard.lens.filters.vendor') } },
  { value: 'model', get label() { return t('risk.columns.model') } },
  { value: 'deviceType', get label() { return t('dashboard.lens.filters.deviceType') } },
  { value: 'tac', get label() { return t('risk.columns.tac') } },
]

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

    <p v-if="breakdown.isError.value" class="text-xs text-[var(--c-danger-text)]" role="alert">{{ t('dashboard.cards.risk.overview.notAvailable') }}</p>
    <p v-else-if="!breakdown.data.value" class="py-6 text-center text-2xs text-[var(--c-text-muted)]">{{ t('dashboard.sharing.loading') }}</p>
    <p v-else-if="rows.length === 0" class="py-6 text-center text-2xs text-[var(--c-text-muted)]">{{ t('screens.planning.nothingInThisClass') }}</p>

    <div v-else class="overflow-x-auto" :class="{ 'opacity-60': breakdown.isPlaceholderData?.value }">
      <table class="w-full text-xs">
        <thead class="bg-[var(--c-surface-sunken)] text-start text-2xs text-[var(--c-text-muted)]">
          <tr>
            <th scope="col" class="px-3 py-2 font-medium">{{ BY.find((b) => b.value === by)?.label }}</th>
            <th scope="col" class="px-3 py-2 text-end font-medium" :title="t('screens.planning.aNumberHoldingTwoOfTheseIs')">
              {{ t('screens.planning.numbersHoldingIt') }}
            </th>
            <th scope="col" class="px-3 py-2 text-end font-medium">{{ t('charts.activeBindings') }}</th>
            <th scope="col" class="px-3 py-2 text-end font-medium" :title="t('screens.planning.distinctIMEIsEstimated')">{{ t('dashboard.lens.units.handsets') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in rows" :key="r.key" class="border-t">
            <td class="px-3 py-1.5">
              <RouterLink
                v-if="canOpenDevice && r.tac && (by === 'tac' || by === 'model')"
                :to="`/devices/${r.tac}`"
                class="text-[var(--c-accent)] hover:underline"
              >
                {{ r.label }}
              </RouterLink>
              <span v-else :class="unknownKey(r.key) ? 'text-[var(--c-text-muted)]' : ''">{{ unknownKey(r.key) ? serviceText(r.label) : r.label }}</span>
              <span v-if="by === 'tac'" class="tabular ms-2 text-2xs text-[var(--c-text-muted)]">{{ r.key || '—' }}</span>
            </td>
            <td class="tabular px-3 py-1.5 text-end">{{ formatFull(r.numbers) }}</td>
            <td class="tabular px-3 py-1.5 text-end">{{ formatFull(r.bindings) }}</td>
            <td class="tabular px-3 py-1.5 text-end">{{ formatFull(r.handsets) }}</td>
          </tr>
        </tbody>
      </table>
      <p v-if="(breakdown.data.value?.total ?? 0) > rows.length" class="border-t px-3 py-2 text-2xs text-[var(--c-text-muted)]">
        {{ t('screens.planning.largestGroups', { shown: formatFull(rows.length), total: formatFull(breakdown.data.value!.total) }) }}
      </p>
    </div>
  </div>
</template>
