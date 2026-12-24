<script setup lang="ts">
import { computed } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { useWhatChanged, type ChangeFact } from '@/api/whatChanged'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import DateText from '@/design-system/DateText.vue'
import { useQueryActive, useWidgetData } from '@/features/dashboard/composables/useWidgetData'
import type { SnapshotData } from '@/features/dashboard/types/snapshot'
import type { WidgetViewProps } from '@/features/dashboard/types/widget'
import { useMayOpen } from '@/features/help/articles/mayOpen'
import { ruleLabel } from '@/api/risk'
import { formatConjunction, formatDecimal, formatFull, formatPercent, formatSignedPercent, isolated } from '@/lib/format'
import type { WhatChangedConfig } from './config'
import { useKept } from '../overview/shared/useKept'
import { useRefresh } from '../overview/shared/useRefresh'

/**
 * What moved since the last file, week or month, in a few sentences (NF-16). Each one ends in the page that shows it, for a
 * person who may open it.
 */
const props = defineProps<WidgetViewProps<WhatChangedConfig>>()
const { t } = useI18n()
const mayOpen = useMayOpen()

const active = useQueryActive(props)
const query = useWhatChanged(() => props.instance.config.over ?? 'week', { enabled: active })
const data = useWidgetData(props, query, (raw) => (raw as SnapshotData<'change.whatChanged'>).changed)
const { value: changed, loading, updating } = useKept(data)
useRefresh([{ enabled: () => active.value, refetch: query.refetch }])
const facts = computed(() => (changed.value?.facts ?? []).slice(0, props.instance.config.limit ?? 5))

const up = (n: number) => (n < 0 ? 'down' : 'up')
const message = (f: ChangeFact) => {
  if (f.kind === 'population') return `whatChanged.population.${up(f.change)}`
  if (f.kind === 'maker') return `whatChanged.maker.${up(f.change)}`
  if (f.kind === 'model') return `whatChanged.model.${up(f.percent)}`
  if (f.kind === 'busyDay') return `whatChanged.${f.what}${f.flagged ? 'Flagged' : ''}`
  return `whatChanged.${f.kind}`
}
const link = (f: ChangeFact) => (
  f.kind === 'population' ? null
    : f.kind === 'maker' ? `/?vendor=${encodeURIComponent(f.vendor)}`
      : f.kind === 'busyDay' ? '/quality'
        : f.kind === 'risk' ? '/risk'
          : f.kind === 'newModel' ? '/devices/new-models' : `/devices/${f.tac}`)
const count = (f: ChangeFact) => ('change' in f ? Math.abs(f.change) : 'handsets' in f ? f.handsets : 'count' in f ? f.count : 'entries' in f ? f.entries : 0)
const name = (f: ChangeFact) => ('vendor' in f ? f.vendor : 'name' in f ? f.name : f.kind === 'risk' ? ruleLabel(f.rule) : '')
</script>

<template>
  <div class="flex h-full flex-col gap-2" :aria-busy="updating">
    <p v-if="changed" class="text-xs text-[var(--c-text-muted)]"><DateText :value="changed.from" :to="changed.to" /></p>
    <AsyncBoundary
      :is-loading="loading" :is-error="data.isError.value" :error="data.error.value" min-height="8rem" gap="none"
      :is-empty="!loading && !facts.length" :empty-message="t('whatChanged.nothing')" @retry="data.refetch()"
    >
      <ul class="divide-y transition-opacity" :class="{ 'opacity-70': updating }">
        <li v-for="(f, i) in facts" :key="i" class="py-2 text-sm text-pretty first:pt-0 last:pb-0">
          <I18nT :keypath="message(f)" scope="global" :plural="count(f)">
            <template #n><strong class="font-semibold">{{ formatFull(count(f)) }}</strong></template>
            <template #name>
              <RouterLink v-if="mode === 'view' && link(f) && mayOpen(link(f)!)" :to="link(f)!" class="font-medium text-[var(--c-accent)] hover:underline"><bdi>{{ name(f) }}</bdi></RouterLink>
              <strong v-else class="font-semibold"><bdi>{{ name(f) }}</bdi></strong>
            </template>
            <template #percent>{{ 'percent' in f ? (f.kind === 'model' ? formatSignedPercent(f.percent, 1) : formatPercent(Math.abs(f.percent), 2)) : '' }}</template>
            <template #total>{{ 'total' in f ? formatFull(f.total) : '' }}</template>
            <template #share>{{ 'share' in f ? formatPercent(f.share, 0) : '' }}</template>
            <template #models>{{ 'models' in f ? formatConjunction(f.models.map(isolated)) : '' }}</template>
            <template #place>{{ 'place' in f ? formatFull(f.place) : '' }}</template>
            <template #day><DateText v-if="'day' in f" :value="f.day" /></template>
            <template #times>{{ 'times' in f ? formatDecimal(f.times, 1) : '' }}</template>
            <template #part>{{ 'ofRule' in f ? formatFull(f.ofRule) : '' }}</template>
          </I18nT>
        </li>
      </ul>
    </AsyncBoundary>
  </div>
</template>
