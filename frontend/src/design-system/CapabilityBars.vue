<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatFull, formatPercent } from '@/lib/format'
import type { CapabilitySupport } from '@/api/dashboard'

/**
 * Independent proportion bars, one per capability.
 *
 * Deliberately NOT a pie, donut or stacked bar. Those forms all say "these parts make
 * up one whole", and these capabilities overlap — the same handset is counted in LTE,
 * 5G and eSIM at once. Stacking them would produce a chart that sums past 100% and
 * invites exactly the wrong reading. Each bar is its own 0–100% scale.
 *
 * Where a capability can only be assessed for part of the population, the bar is drawn
 * muted and the coverage is stated. IMS emergency calling reads 76.5% supported, which
 * sounds strong until you see it is measured across 0.34% of the base.
 */
const props = defineProps<{ data: CapabilitySupport[] }>()

const { t } = useI18n()

/** Below this, the headline percentage is not representative of the population. */
const LOW_COVERAGE_THRESHOLD = 50

const rows = computed(() =>
  props.data.map((c, i) => ({
    ...c,
    lowCoverage: c.coveragePercent < LOW_COVERAGE_THRESHOLD,
    color: c.coveragePercent < LOW_COVERAGE_THRESHOLD ? 'var(--viz-null)' : `var(--viz-${(i % 8) + 1})`,
  })),
)
</script>

<template>
  <div class="space-y-4">
    <div v-for="row in rows" :key="row.capability" class="space-y-1.5">
      <div class="flex items-baseline justify-between gap-3">
        <span class="text-sm font-medium"><bdi>{{ row.capability }}</bdi></span>
        <span class="flex items-baseline gap-2">
          <span
            class="tabular text-base font-semibold"
            :class="row.lowCoverage ? 'text-[var(--c-text-muted)]' : ''"
          >
            {{ formatPercent(row.percentOfAssessable, 1) }}
          </span>
          <span class="tabular text-xs text-[var(--c-text-muted)]">
            {{ t('capabilities.devices', { n: formatFull(row.supported) }) }}
          </span>
        </span>
      </div>

      <div
        class="h-2.5 w-full overflow-hidden rounded-full bg-[var(--c-surface-sunken)]"
        role="img"
        :aria-label="t('capabilities.ofAssessable', { capability: row.capability, share: formatPercent(row.percentOfAssessable, 1) })"
      >
        <!-- Slid by translate, not grown by width (layout on every frame); the track clips it. It starts where the page does. -->
        <div
          class="h-full w-full rounded-full transition-[translate] duration-200 ease-out motion-reduce:transition-none"
          :style="{ translate: `calc(${row.percentOfAssessable - 100}% * var(--flow)) 0`, backgroundColor: row.color }"
        />
      </div>

      <p
        v-if="row.lowCoverage"
        class="text-2xs text-[var(--c-warning-text)]"
      >
        {{ t('capabilities.lowCoverage', { share: formatPercent(row.coveragePercent, 2) }) }}
      </p>
    </div>

    <p class="border-t pt-3 text-xs text-[var(--c-text-muted)]">
      {{ t('capabilities.overlap') }}
    </p>
  </div>
</template>
