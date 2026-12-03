<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { bucketLabel } from '@/lib/buckets'
import { formatFull, formatPercent } from '@/lib/format'

/**
 * A ranked table with an inline proportion bar.
 *
 * The bar is drawn behind the row rather than in its own column. That keeps the
 * numbers in a single scannable column while still letting the eye compare
 * magnitudes — a table and a bar chart in the space of a table.
 *
 * Widths are relative to the largest row, not to the total, because the question
 * these tables answer is "how do these compare to each other", not "what share of
 * everything is this".
 *
 * A stored name is isolated: "Galaxy S24+" keeps its plus at the end on a Persian page.
 */
const props = withDefaults(
  defineProps<{
    rows: Array<{ key: string; count: number; percent: number }>
    header: string
    /** Column heading for the measure, so the figures are never an unlabelled quantity. */
    unit?: string
    /** The count column. On by default. */
    showCount?: boolean
    /** The share column. On by default. */
    showShare?: boolean
    /** Whether a row drills in. Off draws plain rows: no button, no pointer, nothing to press. */
    selectable?: boolean
  }>(),
  { unit: undefined, showCount: true, showShare: true, selectable: true },
)

defineEmits<{ select: [key: string] }>()

const { t } = useI18n()

const max = computed(() => Math.max(...props.rows.map((r) => r.count), 1))

function isUnknown(key: string): boolean {
  return key.startsWith('(unknown')
}
</script>

<template>
  <table class="w-full text-sm">
    <thead>
      <tr class="border-b text-start text-xs text-[var(--c-text-muted)]">
        <th scope="col" class="px-4 py-2 font-medium">{{ header }}</th>
        <th v-if="showCount" scope="col" class="px-4 py-2 text-end font-medium capitalize">{{ unit ?? t('units.bindingsHeading') }}</th>
        <th v-if="showShare" scope="col" class="px-4 py-2 text-end font-medium">{{ t('common.share') }}</th>
      </tr>
    </thead>
    <tbody>
      <tr
        v-for="row in rows"
        :key="row.key"
        class="relative border-b last:border-0"
        :class="isUnknown(row.key) || !selectable ? '' : 'cursor-pointer hover:bg-[var(--c-surface-hover)]'"
        @click="selectable && !isUnknown(row.key) && $emit('select', row.key)"
      >
        <td class="relative px-4 py-2.5">
          <!-- The proportion bar. aria-hidden because the figures beside it already
               carry the same information to a screen reader. -->
          <span
            aria-hidden="true"
            class="absolute inset-y-1 start-0 rounded-e-[2px] opacity-30"
            :style="{
              width: `${(row.count / max) * 100}%`,
              backgroundColor: isUnknown(row.key) ? 'var(--viz-null)' : 'var(--viz-1)',
            }"
          />
          <span v-if="isUnknown(row.key)" class="relative text-[var(--c-text-muted)] italic">
            <bdi>{{ bucketLabel(row.key) }}</bdi>
          </span>
          <span v-else-if="!selectable" class="relative"><bdi>{{ bucketLabel(row.key) }}</bdi></span>
          <!-- The whole row stays clickable for the mouse; this is what a keyboard reaches. A
               click on a row cannot take focus, so the drill-down was mouse-only. -->
          <button
            v-else
            type="button"
            class="relative cursor-pointer text-start"
            @click.stop="$emit('select', row.key)"
          >
            <bdi>{{ bucketLabel(row.key) }}</bdi>
          </button>
        </td>
        <td v-if="showCount" class="relative px-4 py-2.5 text-end tabular">{{ formatFull(row.count) }}</td>
        <td v-if="showShare" class="relative px-4 py-2.5 text-end tabular text-[var(--c-text-secondary)]">
          {{ formatPercent(row.percent, 2) }}
        </td>
      </tr>
    </tbody>
  </table>
</template>
