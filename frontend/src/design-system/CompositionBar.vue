<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useChartRevision } from '@/lib/appearance'
import { barLabelColor, chartColor } from '@/lib/chart-colors'
import { bucketLabel } from '@/lib/buckets'
import { formatFull, formatPercent } from '@/lib/format'

/**
 * A single stacked bar showing how a whole divides into parts.
 *
 * Chosen over a pie or donut on purpose. Both encode proportion as angle, which
 * people compare poorly, and both fall apart past four or five slices. A single
 * stacked bar encodes proportion as length — the easiest visual comparison there
 * is — reads the way the page does, and stays legible with eight categories.
 *
 * Built from divs rather than a charting library: it is a row of rectangles, and
 * pulling ECharts in for that would add a dependency to no purpose.
 */
const props = defineProps<{
  /** `color` is a token for a class that has its own colour elsewhere; the rest take the palette in order. */
  data: Array<{ key: string; count: number; percent: number; color?: string }>
}>()

const { t } = useI18n()

/** Categories that mean "we do not know", drawn in grey rather than as a colour. */
const UNKNOWN_KEYS = new Set(['Unknown device', 'Unregistered TAC', 'Other'])

const revision = useChartRevision()
const segments = computed(() => {
  // The token name stays the same when the palette changes, but its luminance can change.
  void revision.value
  return props.data.map((d, i) => {
    const token = d.color ?? (UNKNOWN_KEYS.has(d.key) ? '--viz-null' : `--viz-${(i % 8) + 1}`)
    return {
      ...d,
      label: bucketLabel(d.key),
      color: `var(${token})`,
      ink: barLabelColor(chartColor(token)),
      showInlineLabel: d.percent >= 6,
    }
  })
})
</script>

<template>
  <div class="space-y-3">
    <div
      class="flex h-9 w-full overflow-hidden rounded-[var(--radius-md)]"
      role="img"
      :aria-label="segments.map((s) => `${s.label} ${formatPercent(s.percent)}`).join(t('lists.separator'))"
    >
      <div
        v-for="s in segments"
        :key="s.key"
        class="group relative flex items-center justify-center hover:opacity-85"
        :style="{ width: `${s.percent}%`, backgroundColor: s.color }"
        :title="`${s.label}: ${formatFull(s.count)} (${formatPercent(s.percent, 2)})`"
      >
        <span
          v-if="s.showInlineLabel"
          class="px-1 text-2xs font-semibold"
          :style="{ color: s.ink }"
        >
          {{ formatPercent(s.percent, 0) }}
        </span>
      </div>
    </div>

    <ul class="flex flex-wrap gap-x-5 gap-y-1.5">
      <li v-for="s in segments" :key="s.key" class="flex items-center gap-1.5">
        <span class="size-2.5 shrink-0 rounded-[2px]" :style="{ backgroundColor: s.color }" />
        <span class="text-xs text-[var(--c-text-secondary)]"><bdi>{{ s.label }}</bdi></span>
        <span class="tabular text-xs font-medium">{{ formatPercent(s.percent, 1) }}</span>
      </li>
    </ul>
  </div>
</template>
