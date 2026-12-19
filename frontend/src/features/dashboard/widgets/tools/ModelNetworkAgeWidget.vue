<script setup lang="ts">
import { computed } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { useDevice } from '@/api/devices'
import { networkAgeText, useModelNetworkAge } from '@/api/modelArrivals'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import DateText from '@/design-system/DateText.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import { useQueryActive, useWidgetData } from '@/features/dashboard/composables/useWidgetData'
import type { SnapshotData } from '@/features/dashboard/types/snapshot'
import type { WidgetViewProps } from '@/features/dashboard/types/widget'
import { formatFull } from '@/lib/format'
import type { ModelNetworkAgeConfig } from './config'

/**
 * How long one model has been on this network: days since the feed first named one of its handsets.
 * Not the age of any handset, and a lower bound for a model the initial dump already listed.
 */
const props = defineProps<WidgetViewProps<ModelNetworkAgeConfig>>()
const { t } = useI18n()
type Snapshot = SnapshotData<'tools.modelNetworkAge'>

const config = computed(() => props.instance.config)
const active = useQueryActive(props)
const ageQuery = useModelNetworkAge(() => config.value.tac, { enabled: active })
const deviceQuery = useDevice(() => config.value.tac, { enabled: () => active.value && config.value.showDetail })
const age = useWidgetData(props, ageQuery, (raw) => (raw as Snapshot).age ?? undefined)
const device = useWidgetData(props, deviceQuery, (raw) => (raw as Snapshot).device ?? undefined)

const a = computed(() => age.data.value)
const d = computed(() => device.data.value)
const name = computed(() => {
  const x = d.value
  if (!x) return null
  return [x.brand ?? x.manufacturer, x.marketingName ?? x.model].filter(Boolean).join(' ') || null
})
</script>

<template>
  <AsyncBoundary
    class="h-full"
    :is-loading="age.isPending.value"
    :is-error="age.isError.value"
    :error="age.error.value"
    min-height="3rem"
    gap="none"
    @retry="age.refetch()"
  >
    <div v-if="a" class="flex h-full flex-col gap-1 overflow-auto text-xs">
      <!--
        The name is GSMA's, cut at its own end in either language, and the TAC always shows: `truncate` on the line
        would cut an English name's start on a Persian page.
      -->
      <p v-if="config.showDetail" class="flex min-w-0 items-baseline gap-1 text-[var(--c-text-secondary)]" :title="name ?? undefined">
        <!-- R29: the model's name leads to its page. -->
        <RouterLink v-if="mode === 'view'" :to="`/devices/${a.tac}`" class="min-w-0 text-[var(--c-accent)] hover:underline">
          <bdi class="truncate-name">{{ name ?? (device.isPending.value ? '…' : t('dashboard.cards.modelNetworkAge.notInGsma')) }}</bdi>
        </RouterLink>
        <bdi v-else class="truncate-name min-w-0">{{ name ?? (device.isPending.value ? '…' : t('dashboard.cards.modelNetworkAge.notInGsma')) }}</bdi>
        <!-- The gap draws the space; the space in the text keeps it when the line is copied or read aloud. -->
        <span class="tabular shrink-0 font-mono text-[var(--c-text-muted)]">{{ ' · ' }}<IdentifierText :value="a.tac" /></span>
      </p>
      <p class="tabular text-lg font-semibold tracking-tight">{{ networkAgeText(a.networkAgeDays, a.atLeast) }}</p>
      <p class="text-[var(--c-text-secondary)]">
        <I18nT
          v-if="a.firstSeen"
          :keypath="a.inDump ? 'dashboard.cards.modelNetworkAge.firstSeenDump' : 'dashboard.cards.modelNetworkAge.firstSeen'"
          :plural="a.daysSeen"
          scope="global"
        >
          <template #date><DateText :value="a.firstSeen" /></template>
          <template #n>{{ formatFull(a.daysSeen) }}</template>
        </I18nT>
        <template v-else>{{ t('dashboard.cards.modelNetworkAge.never') }}</template>
      </p>
      <p class="text-2xs text-[var(--c-text-muted)]">
        {{ t('dashboard.cards.modelNetworkAge.note') }}
      </p>
      <!-- Without the name's line, the way to the model stands on a line of its own. -->
      <p v-if="mode === 'view' && !config.showDetail">
        <RouterLink :to="`/devices/${a.tac}`" class="text-[var(--c-accent)] hover:underline">{{ t('dashboard.cards.modelNetworkAge.open') }}</RouterLink>
      </p>
    </div>
  </AsyncBoundary>
</template>
