<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import DateText from '@/design-system/DateText.vue'
import { useQueryActive, useWidgetData } from '@/features/dashboard/composables/useWidgetData'
import type { SnapshotData } from '@/features/dashboard/types/snapshot'
import type { WidgetViewProps } from '@/features/dashboard/types/widget'
import { useBlockages } from '@/features/imports/useImportQueries'
import { formatFull } from '@/lib/format'
import type { BlockagesConfig } from './config'

/**
 * Days that did not land and hold the later days of their source back: the job to import again, and
 * how many days wait behind it. Empty is the good state, and says so.
 */
const props = defineProps<WidgetViewProps<BlockagesConfig>>()
const { t } = useI18n()

const active = useQueryActive(props)
const query = useBlockages({ enabled: active })
const blockages = useWidgetData(props, query, (raw) => (raw as SnapshotData<'ops.blockages'>).blockages)

const rows = computed(() => (blockages.data.value ?? []).slice(0, props.instance.config.limit))
const total = computed(() => blockages.data.value?.length ?? 0)
</script>

<template>
  <div class="flex h-full min-h-0 flex-col gap-3">
    <AsyncBoundary
      class="min-h-0 flex-1"
      :is-loading="blockages.isPending.value"
      :is-error="blockages.isError.value"
      :error="blockages.error.value"
      :is-empty="!blockages.isPending.value && total === 0"
      :empty-message="t('dashboard.cards.blockages.empty')"
      min-height="4rem"
      gap="none"
      @retry="blockages.refetch()"
    >
      <ul class="min-h-0 flex-1 divide-y overflow-auto text-xs">
        <li v-for="b in rows" :key="`${b.sourceCode}:${b.businessDate}`" class="flex items-baseline gap-3 py-1.5">
          <!-- R29: the day leads to its job. -->
          <RouterLink v-if="mode === 'view'" :to="`/imports/${b.jobId}`" class="tabular w-28 shrink-0 font-medium text-[var(--c-accent)] hover:underline">
            <DateText :value="b.businessDate" />
          </RouterLink>
          <span v-else class="tabular w-28 shrink-0 font-medium"><DateText :value="b.businessDate" /></span>
          <span class="min-w-0 flex-1 text-[var(--c-text-secondary)]">
            <bdi>{{ b.sourceCode }}</bdi> · {{ t(b.status === 'FAILED' ? 'dashboard.cards.blockages.failed' : 'dashboard.cards.blockages.cancelled') }} ·
            <span class="text-[var(--c-warning-text)]">{{ t('dashboard.cards.blockages.waiting', { n: formatFull(b.waiting) }, b.waiting) }}</span>
          </span>

        </li>
      </ul>
    </AsyncBoundary>
    <p v-if="total > rows.length" class="shrink-0 text-2xs text-[var(--c-text-muted)]">
      {{ t('dashboard.cards.blockages.firstOf', { shown: formatFull(rows.length), n: formatFull(total) }) }}
    </p>
  </div>
</template>
