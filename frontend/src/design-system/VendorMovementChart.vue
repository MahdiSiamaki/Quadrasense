<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { bucketLabel } from '@/lib/buckets'
import {
  formatCompact,
  formatFull,
  formatPercent,
  formatPercentPlain,
  formatSigned,
  formatSignedDecimal,
  formatSignedPercent,
  isolated,
} from '@/lib/format'
import type { VendorMovementRow, VendorRanking } from '@/api/dashboard'

/**
 * Vendors as a diverging bar chart, measuring whichever of three things was asked for.
 *
 * A diverging layout is right here because every one of these values has a meaningful sign and a
 * meaningful zero: gaining and losing are opposites, not just magnitudes. The exception is share,
 * which has no negative side, so it renders as a plain ranked bar instead — forcing it into the
 * diverging form would put a centre line in a chart where nothing crosses it.
 *
 * Built from divs rather than ECharts: it is a sorted list of labelled bars around a line, and
 * that is easier to control in CSS than to configure in a chart library.
 *
 * In Persian the names are on the right and a ranked bar starts beside its name. A diverging bar does not turn:
 * it is a scale with a sign, and less than zero is on the left in both languages, as on every other chart.
 */
const props = defineProps<{
  rows: VendorMovementRow[]
  ranking: VendorRanking
  /** Movement as a share of the vendor's own population, rather than as a raw count. */
  normalised: boolean
  networkChangePercent: number
}>()

const { t } = useI18n()

/** What each mode puts on the bar, and how to say it in words. */
const measure = computed(() => {
  if (props.ranking === 'share') {
    return {
      value: (r: VendorMovementRow) => r.population,
      label: (r: VendorMovementRow) => formatPercent(r.sharePercent, 2),
      detail: (r: VendorMovementRow) =>
        t('vendorMovement.share', { n: formatFull(r.population), share: formatPercent(r.sharePercent, 2) }),
      diverging: false,
    }
  }

  // A percentage of zero does not exist: a vendor that started with no bindings, or has none now,
  // gets no bar and says why, rather than a bar of 0 that reads as "did not move".
  if (props.ranking === 'growth') {
    return {
      value: (r: VendorMovementRow) => r.vsNetworkPoints ?? 0,
      label: (r: VendorMovementRow) =>
        r.vsNetworkPoints === null
          ? t('vendorMovement.new')
          : t('vendorMovement.points', { n: formatSignedDecimal(r.vsNetworkPoints, 1) }),
      detail: (r: VendorMovementRow) => {
        const counts = { start: formatFull(r.populationAtStart), end: formatFull(r.population) }
        return r.populationChangePercent === null
          ? t('vendorMovement.growthNew', counts)
          : t('vendorMovement.growth', {
              ...counts,
              change: formatPercentPlain(r.populationChangePercent, 2),
              network: formatPercentPlain(props.networkChangePercent, 2),
            })
      },
      diverging: true,
    }
  }

  return props.normalised
    ? {
        value: (r: VendorMovementRow) => r.netPercentOfPopulation ?? 0,
        label: (r: VendorMovementRow) =>
          r.netPercentOfPopulation === null
            ? '—'
            : formatSignedPercent(r.netPercentOfPopulation, 2),
        detail: (r: VendorMovementRow) =>
          t('vendorMovement.normalised', {
            net: formatSigned(r.net),
            population: formatFull(r.population),
            added: formatCompact(r.added),
            removed: formatCompact(r.removed),
          }),
        diverging: true,
      }
    : {
        value: (r: VendorMovementRow) => r.net,
        label: (r: VendorMovementRow) => formatSigned(r.net),
        detail: (r: VendorMovementRow) =>
          t('vendorMovement.movement', { added: formatFull(r.added), removed: formatFull(r.removed) }),
        diverging: true,
      }
})

const bars = computed(() => {
  const m = measure.value
  // One scale across both directions, so a bar twice as long really is twice the value.
  const widest = Math.max(...props.rows.map((r) => Math.abs(m.value(r))), 1)

  return props.rows.map((r) => {
    const v = m.value(r)
    return {
      row: r,
      positive: v >= 0,
      // Half the track each side when diverging; the whole track when not.
      width: (Math.abs(v) / widest) * (m.diverging ? 50 : 100),
      label: m.label(r),
      detail: m.detail(r),
    }
  })
})

const diverging = computed(() => measure.value.diverging)
</script>

<template>
  <div class="space-y-1">
    <div
      v-for="bar in bars"
      :key="bar.row.vendor"
      class="flex items-center gap-2 py-0.5"
      :title="`${isolated(bucketLabel(bar.row.vendor))}: ${bar.detail}`"
    >
      <!-- No title of its own: a nested title replaced the row's, and with it the detail. -->
      <span class="w-28 shrink-0 text-end text-xs">
        <bdi class="truncate-name">{{ bucketLabel(bar.row.vendor) }}</bdi>
      </span>

      <div class="relative h-5 flex-1">
        <span
          v-if="diverging"
          aria-hidden="true"
          class="absolute inset-y-0 w-px bg-[var(--c-border-strong)]"
          :style="{ left: '50%' }"
        />
        <span
          class="absolute inset-y-0.5 rounded-[2px]"
          :style="{
            width: `${bar.width}%`,
            // A scale with a sign keeps its sides; a ranked bar starts where the page does.
            ...(diverging ? { left: bar.positive ? '50%' : `${50 - bar.width}%` } : { insetInlineStart: '0%' }),
            backgroundColor: diverging
              ? bar.positive
                ? 'var(--viz-3)'
                : 'var(--viz-6)'
              : 'var(--viz-1)',
          }"
        />
      </div>

      <span
        class="tabular w-24 shrink-0 text-end text-xs font-medium"
        :style="{
          color: diverging
            ? bar.positive
              ? 'var(--c-success-text)'
              : 'var(--c-danger-text)'
            : 'var(--c-text-secondary)',
        }"
      >
        {{ bar.label }}
      </span>
    </div>
  </div>
</template>
