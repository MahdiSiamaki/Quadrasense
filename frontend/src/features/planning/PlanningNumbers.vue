<script setup lang="ts">
import Notice from '@/design-system/Notice.vue'
import DataTable from '@/design-system/DataTable.vue'
import { useI18n } from 'vue-i18n'
import { ref, watch } from 'vue'
import { usePlanningNumbers, type PlanningFilter, type PlanningListView, type PlanningNumberPage } from '@/api/planning'
import IdentifierText from '@/design-system/IdentifierText.vue'
import Pagination from '@/design-system/Pagination.vue'
import { formatFull, isolated } from '@/lib/format'

const { t } = useI18n()

/**
 * A page of the numbers in one class. POSTed and audited - with its class and filters, never the
 * numbers - and masked unless the caller may reveal identifiers.
 *
 * A page, not a list to take away: the first 10,000 rows can be paged through here. A whole class as
 * a campaign list leaves the system only through the one rule for identifiers (IdentifierExportDialog,
 * ADR-038), with its own permission, a recorded reason and a second person's approval.
 */
const props = defineProps<{
  view: PlanningListView
  planningClass: string
  reason?: string | null
  run: number | null
  filter: PlanningFilter
}>()
const emit = defineEmits<{ total: [numbers: number] }>()

const PAGE_SIZE = 50
const page = ref(1)
const result = ref<PlanningNumberPage | null>(null)
const load = usePlanningNumbers()

/** The answer asked for last is the one shown: a slow page of one class may arrive after a quick one of another. */
let asked = 0

async function fetchPage(p: number) {
  const mine = ++asked
  page.value = p
  try {
    const answer = await load.mutateAsync({
      view: props.view,
      class: props.planningClass,
      reason: props.reason ?? null,
      runId: props.run,
      page: p,
      pageSize: PAGE_SIZE,
      ...props.filter,
    })
    if (mine !== asked) return
    result.value = answer
    emit('total', answer.total)
  } catch {
    // Said in the notice below, from load.error.
  }
}

watch(() => [props.view, props.planningClass, props.reason, props.run, props.filter], () => void fetchPage(1), { immediate: true, deep: true })
</script>

<template>
  <div class="flex flex-col gap-2">
    <Notice v-if="load.isError.value" tone="danger">
      {{ (load.error.value as Error | null)?.message ?? t('dashboard.cards.risk.overview.notAvailable') }}
    </Notice>

    <template v-else-if="result">
      <p class="text-2xs text-[var(--c-text-muted)]">
        {{ t(result.masked ? 'screens.planning.maskedSize' : 'screens.planning.classSize', { n: formatFull(result.total) }, result.total) }}
        {{ t('screens.planning.campaignLimit') }}
      </p>
      <div class="overflow-x-auto">
        <DataTable
          :label="t('dashboard.widget.options.numbers')"
          :rows="result.rows"
          :row-key="r => r.msisdn"
          compact
        >
          <template #headers>
            <th scope="col" class="font-medium">{{ t('screens.devices.number') }}</th>
            <th v-if="planningClass === 'not-assessable'" scope="col" class="font-medium">{{ t('screens.planning.whyNotAssessable') }}</th>
            <th scope="col" class="text-end font-medium">{{ t('dashboard.lens.units.handsets') }}</th>
            <th scope="col" class="text-end font-medium">{{ t('charts.activeBindings') }}</th>
            <th scope="col" class="font-medium">{{ t('screens.planning.modelsHeld') }}</th>
          </template>
          <template #cells="{ row: r }">
            <td class="tabular whitespace-nowrap"><IdentifierText :value="r.msisdn" /></td>
            <td v-if="planningClass === 'not-assessable'" class="text-[var(--c-text-secondary)]">{{ r.reason ?? '—' }}</td>
            <td class="tabular text-end">{{ formatFull(r.handsets) }}</td>
            <td class="tabular text-end">{{ formatFull(r.bindings) }}</td>
            <td class="text-[var(--c-text-secondary)]">{{ r.models.length ? r.models.map(isolated).join(t('lists.separator')) : '—' }}</td>
          </template>
        </DataTable>
      </div>
      <Pagination
        :page="page"
        :page-size="PAGE_SIZE"
        :total="Math.min(result.total, 10_000)"
        :loading="load.isPending.value"
        @update:page="fetchPage"
      />
    </template>

    <p v-else class="py-6 text-center text-2xs text-[var(--c-text-muted)]">{{ t('dashboard.sharing.loading') }}</p>
  </div>
</template>
