<script setup lang="ts">
import StatusBadge from '@/design-system/StatusBadge.vue'
import { planNote } from '@/i18n/service'
import { useI18n } from 'vue-i18n'
import { computed } from 'vue'
import type { ExplorerPlan } from '@/api/explorer'
import { formatCompact, formatFull } from '@/lib/format'

const { t, te } = useI18n()

/**
 * What a query costs, from the server's own plan - before it runs, or beside what it returned.
 *
 * Rows to be read against the budget, as a bar, because that ratio is the whole decision: a
 * query at 2% of the budget and one at 90% are both "allowed", and only one of them should be
 * run casually while an import is loading. Refused plans carry the server's notes on how to
 * narrow them, which is the useful half of a refusal.
 */
const props = defineProps<{ plan: ExplorerPlan; compact?: boolean }>()

const ACCESS: Record<string, string> = {
  get KeyRead() { return t('screens.explorer.keyReadStraightToTheRows') },
  get RangeRead() { return t('screens.explorer.rangeReadASliceOfTheOrdered') },
  get IndexRead() { return t('screens.explorer.indexReadSkipsWhatTheIndexRules') },
  get Scan() { return t('screens.explorer.scanReadsEveryRowInRange') },
}

const TONES: Record<string, 'success' | 'accent' | 'warning' | 'danger'> = {
  Light: 'success', Moderate: 'accent', Heavy: 'warning', Refused: 'danger',
}

const verdict = computed(() => {
  const key = 'dashboard.cards.explorer.verdict.' + props.plan.verdict
  return te(key) ? t(key) : props.plan.verdict
})
const tone = computed(() => TONES[props.plan.verdict] ?? 'accent')
const share = computed(() => Math.min(100, (props.plan.estimatedRows / Math.max(1, props.plan.budgetRows)) * 100))
</script>

<template>
  <div class="flex flex-col gap-2" role="status">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
      <StatusBadge compact :tone="tone">{{ verdict }}</StatusBadge>

      <span class="tabular text-xs text-[var(--c-text-secondary)]" :title="t('screens.explorer.planRows', { n: formatFull(plan.estimatedRows) }, plan.estimatedRows)">
        {{ t('screens.explorer.budgetEstimate', { rows: formatCompact(plan.estimatedRows), budget: formatCompact(plan.budgetRows) }, plan.estimatedRows) }}
      </span>

      <span class="text-2xs text-[var(--c-text-muted)]">
        {{ plan.source }} · {{ ACCESS[plan.access] ?? plan.access }}
      </span>
    </div>

    <div
      class="h-1.5 w-full max-w-md overflow-hidden rounded-full bg-[var(--c-surface-sunken)]"
      role="meter"
      :aria-label="t('screens.explorer.shareOfTheQueryBudget')"
      :aria-valuenow="Math.round(share)"
      aria-valuemin="0"
      aria-valuemax="100"
    >
      <div class="h-full rounded-full" :style="{ width: `${Math.max(share, 1)}%`, backgroundColor: 'var(--c-' + tone + ')' }" />
    </div>

    <ul v-if="!compact && plan.notes.length" class="flex list-disc flex-col gap-0.5 ps-4 text-2xs text-[var(--c-text-secondary)]">
      <li v-for="(note, i) in plan.notes" :key="i">{{ planNote(note) }}</li>
    </ul>
  </div>
</template>
