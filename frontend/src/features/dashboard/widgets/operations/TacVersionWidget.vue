<script setup lang="ts">
import { computed } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import DateText from '@/design-system/DateText.vue'
import { useQueryActive, useWidgetData } from '@/features/dashboard/composables/useWidgetData'
import type { SnapshotData } from '@/features/dashboard/types/snapshot'
import type { WidgetViewProps } from '@/features/dashboard/types/widget'
import { useTacVersions } from '@/features/imports/useTacVersions'
import { formatFull, isolated } from '@/lib/format'
import type { TacVersionConfig } from './config'

/**
 * Which GSMA device database the names and models on every dashboard come from, and whether a newer
 * one is waiting to be activated - activation changes the manufacturer and model behind every figure.
 */
const props = defineProps<WidgetViewProps<TacVersionConfig>>()
const { t } = useI18n()

const active = useQueryActive(props)
const query = useTacVersions({ enabled: active })
const versions = useWidgetData(props, query, (raw) => (raw as SnapshotData<'ops.tacVersion'>).tacVersions)

const current = computed(() => versions.data.value?.find((v) => v.status === 'Active') ?? null)
const pending = computed(() => versions.data.value?.filter((v) => v.status === 'Ready') ?? [])
const waiting = computed(() => t('dashboard.cards.ops.versionsWaiting', { n: formatFull(pending.value.length) }, pending.value.length))
/** Versions are named by their labels, each in its own direction. */
const pendingLabels = computed(() => pending.value.map((p) => isolated(p.versionLabel)).join(t('lists.separator')))
</script>

<template>
  <AsyncBoundary
    class="h-full"
    :is-loading="versions.isPending.value"
    :is-error="versions.isError.value"
    :error="versions.error.value"
    min-height="3rem"
    gap="none"
    @retry="versions.refetch()"
  >
    <div class="flex h-full flex-col gap-1 overflow-auto text-xs">
      <p class="text-lg font-semibold tracking-tight">
        <!-- A version's label is a name, and keeps its own direction. -->
        <bdi v-if="current">{{ current.versionLabel }}</bdi>
        <template v-else>{{ t('dashboard.cards.tacVersion.noneActive') }}</template>
      </p>
      <p v-if="current" class="tabular text-[var(--c-text-secondary)]">
        <template v-if="current.rowCount !== null">{{ t('dashboard.cards.tacVersion.tacs', { n: formatFull(current.rowCount) }, current.rowCount) }}</template>
        <template v-if="current.datasetDate">{{ ' · '
          }}<I18nT keypath="dashboard.cards.tacVersion.dataset" scope="global">
            <template #date><DateText :value="current.datasetDate" /></template>
          </I18nT></template>
        <template v-if="current.activatedAt">{{ ' · '
          }}<I18nT keypath="dashboard.cards.ops.activated" scope="global">
            <template #time><DateText :value="current.activatedAt" as="relative" /></template>
          </I18nT></template>
      </p>
      <p v-else class="text-[var(--c-text-secondary)]">{{ t('dashboard.cards.tacVersion.withoutActive') }}</p>
      <p v-if="instance.config.showPending && pending.length" class="text-[var(--c-warning-text)]">
        <RouterLink v-if="mode === 'view'" to="/imports" class="font-medium hover:underline">{{ waiting }}</RouterLink>
        <template v-else>{{ waiting }}</template>
        ({{ pendingLabels }}).
      </p>
    </div>
  </AsyncBoundary>
</template>
