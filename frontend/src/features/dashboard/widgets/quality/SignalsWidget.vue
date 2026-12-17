<script setup lang="ts">
import { computed } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { useQualitySignals, type QualitySignal } from '@/api/quality'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import WidgetBars from '../../components/WidgetBars.vue'
import DateText from '@/design-system/DateText.vue'
import { useQueryActive, useWidgetData } from '@/features/dashboard/composables/useWidgetData'
import type { SnapshotData } from '@/features/dashboard/types/snapshot'
import type { WidgetViewProps } from '@/features/dashboard/types/widget'
import { formatFull, formatPercent } from '@/lib/format'
import type { SignalsConfig } from './config'
import { useKept } from '../overview/shared/useKept'

/**
 * The data-quality categories of the newest published measures run: identifier faults in current
 * state, sequences the feed's own history contradicts, and how long the feed held a binding. Facts
 * about the feed - nothing here is evidence about a subscriber.
 */
const props = defineProps<WidgetViewProps<SignalsConfig>>()
const { t, te } = useI18n()

const config = computed(() => props.instance.config)
const active = useQueryActive(props)
const query = useQualitySignals({ enabled: active })
const signals = useWidgetData(props, query, (raw) => (raw as SnapshotData<'quality.signals'>).signals)
const { value: data, loading, updating } = useKept(signals)

/**
 * A category is named by its code, in the reader's language. One the page does not know yet keeps the API's own name
 * and sentence, in English until the API's words are translated (doc 22, step 5).
 */
function named(c: QualitySignal): QualitySignal {
  const key = `qualityCategories.${c.code}`
  return te(`${key}.label`) ? { ...c, label: t(`${key}.label`), meaning: t(`${key}.meaning`) } : c
}

const groups = computed(() =>
  config.value.groups
    .map((g) => ({ group: g, rows: (data.value?.categories ?? []).filter((c) => c.group === g).map(named) }))
    .filter((g) => g.rows.length > 0),
)

function value(c: QualitySignal): number {
  return c[config.value.unit]
}

function share(c: QualitySignal): string {
  return c.share === null ? '—' : formatPercent(c.share * 100, c.share < 0.001 ? 3 : 2)
}

const bars = computed(() =>
  groups.value.flatMap((g) => g.rows).map((c) => ({ key: c.label, count: value(c), percent: (c.share ?? 0) * 100 })),
)
</script>

<template>
  <div class="flex h-full min-h-0 flex-col gap-3" :aria-busy="updating">
    <p v-if="instance.subtitle === null" class="text-xs text-[var(--c-text-muted)]">
      <I18nT v-if="data?.available && data.asOf" keypath="dashboard.cards.signals.captionAsOf" scope="global">
        <template #date><DateText :value="data.asOf" /></template>
      </I18nT>
      <template v-else>{{ t('dashboard.cards.signals.caption') }}</template>
    </p>
    <AsyncBoundary
      :class="config.display === 'bar' ? 'shrink-0' : 'min-h-0 flex-1'"
      :is-loading="loading"
      :is-error="signals.isError.value"
      :error="signals.error.value"
      min-height="8rem"
      gap="none"
      @retry="signals.refetch()"
    >
      <p
        v-if="data && !data.available"
        class="rounded-[var(--radius-md)] border bg-[var(--c-surface-sunken)] px-3 py-2 text-xs text-[var(--c-text-secondary)]"
        role="status"
      >
        <bdi>{{ data.reason }}</bdi>
      </p>
      <div v-else-if="config.display === 'bar'" class="relative">
        <WidgetBars :data="bars" :unit="t(`dashboard.cards.signals.unit.${config.unit}`)" height="auto" :selectable="false" />
      </div>
      <div v-else class="min-h-0 flex-1 overflow-auto">
        <table class="w-full text-xs">
          <thead class="sticky top-0 z-[1] bg-[var(--c-surface-sunken)] text-start text-2xs text-[var(--c-text-muted)]">
            <tr>
              <th scope="col" class="px-2 py-1.5 font-medium">{{ t('dashboard.cards.signals.column.category') }}</th>
              <th scope="col" class="px-2 py-1.5 text-end font-medium">{{ t(`dashboard.cards.signals.column.${config.unit}`) }}</th>
              <th scope="col" class="px-2 py-1.5 text-end font-medium">{{ t('dashboard.cards.signals.column.share') }}</th>
            </tr>
          </thead>
          <template v-for="g in groups" :key="g.group">
            <tbody>
              <tr class="border-t bg-[var(--c-surface-sunken)]">
                <th scope="rowgroup" colspan="3" class="px-2 py-1 text-start text-2xs font-semibold text-[var(--c-text-secondary)]">
                  {{ t(`dashboard.cards.signals.groups.${g.group}`) }}
                </th>
              </tr>
              <tr v-for="c in g.rows" :key="c.code" class="border-t align-top">
                <!-- In <bdi>, so that a category named in the API's English keeps its own direction on a Persian page. -->
                <th scope="row" class="px-2 py-1.5 text-start font-normal">
                  <bdi class="font-medium">{{ c.label }}</bdi>
                  <bdi class="block text-2xs text-[var(--c-text-muted)]">{{ c.meaning }}</bdi>
                </th>
                <td class="tabular px-2 py-1.5 text-end">{{ formatFull(value(c)) }}</td>
                <td class="tabular px-2 py-1.5 text-end">{{ share(c) }}</td>
              </tr>
            </tbody>
          </template>
        </table>
      </div>
    </AsyncBoundary>
    <p class="shrink-0 text-2xs text-[var(--c-text-muted)]">{{ t('dashboard.cards.signals.footer') }}</p>
  </div>
</template>
