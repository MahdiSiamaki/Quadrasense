<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useWhatChanged } from '@/api/whatChanged'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import DateText from '@/design-system/DateText.vue'
import { useQueryActive, useWidgetData } from '@/features/dashboard/composables/useWidgetData'
import type { SnapshotData } from '@/features/dashboard/types/snapshot'
import type { WidgetViewProps } from '@/features/dashboard/types/widget'
import type { WhatChangedConfig } from './config'
import FactText from './FactText.vue'
import { useKept } from '../overview/shared/useKept'
import { useRefresh } from '../overview/shared/useRefresh'

/**
 * What moved since the last file, week or month, in a few sentences (NF-16). Each one ends in the page that shows it, for a
 * person who may open it.
 */
const props = defineProps<WidgetViewProps<WhatChangedConfig>>()
const { t } = useI18n()

const active = useQueryActive(props)
const query = useWhatChanged(() => props.instance.config.over ?? 'week', { enabled: active })
const data = useWidgetData(props, query, (raw) => (raw as SnapshotData<'change.whatChanged'>).changed)
const { value: changed, loading, updating } = useKept(data)
useRefresh([{ enabled: () => active.value, refetch: query.refetch }])
const facts = computed(() => (changed.value?.facts ?? []).slice(0, props.instance.config.limit ?? 5))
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
          <FactText :fact="f" :linked="mode === 'view'" />
        </li>
      </ul>
    </AsyncBoundary>
  </div>
</template>
