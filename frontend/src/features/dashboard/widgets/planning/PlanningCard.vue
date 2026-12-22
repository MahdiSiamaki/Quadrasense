<script setup lang="ts">
import { computed } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { ApiError } from '@/api/client'
import type { PlanningRun } from '@/api/planning'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import DateText from '@/design-system/DateText.vue'
import Notice from '@/design-system/Notice.vue'
import type { WidgetData } from '@/features/dashboard/composables/useWidgetData'
import type { WidgetMode } from '@/features/dashboard/types/widget'

/**
 * The frame every Planning card shares: what it shows, the loading and refused states, and which delivery the
 * figures are of - a planning run is built after a delivery, so it may be older than the rest of the dashboard.
 */
const props = defineProps<{
  lead: string
  /** The dashboard's own subtitle takes the place of the lead. */
  subtitle: string | null
  data: WidgetData<unknown>
  loading: boolean
  updating: boolean
  /** False for a run built before this measure existed. */
  built: boolean
  run: PlanningRun | undefined
  tab: string
  mode: WidgetMode
}>()
const { t } = useI18n()

/** 503 is the API's answer before the first planning run: a state of the system, not a failure. */
const waiting = computed(() => props.data.error.value instanceof ApiError && props.data.error.value.status === 503)
</script>

<template>
  <div class="flex h-full min-h-0 flex-col gap-3" :aria-busy="updating">
    <p v-if="subtitle === null" class="text-xs text-pretty text-[var(--c-text-muted)]">{{ lead }}</p>
    <Notice v-if="waiting">{{ t('screens.planning.noPlanningRunIsPublishedYetThe') }}</Notice>
    <AsyncBoundary
      v-else class="min-h-0 flex-1" :is-loading="loading" :is-error="data.isError.value" :error="data.error.value"
      min-height="8rem" gap="none" @retry="data.refetch()"
    >
      <Notice v-if="!built">{{ t('screens.planning.notBuiltForThisDeliveryYet') }}</Notice>
      <slot v-else />
    </AsyncBoundary>
    <p v-if="run" class="shrink-0 text-xs text-[var(--c-text-muted)]">
      <I18nT keypath="planningCards.asOf" scope="global"><template #day><DateText :value="run.asOfDate" /></template></I18nT>
      <template v-if="mode === 'view'">{{ ' ' }}<RouterLink :to="`/planning?tab=${tab}`" class="text-[var(--c-accent)] hover:underline">{{ t('planningCards.open') }}</RouterLink></template>
    </p>
  </div>
</template>
