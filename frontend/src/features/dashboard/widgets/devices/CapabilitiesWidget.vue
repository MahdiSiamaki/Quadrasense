<script setup lang="ts">
import { computed } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { useCapabilities } from '@/api/dashboard'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import CapabilityBars from '@/design-system/CapabilityBars.vue'
import { Permission, useAuth } from '@/features/auth/useAuth'
import { useTacVersions } from '@/features/imports/useTacVersions'
import { useQueryActive, useWidgetData } from '@/features/dashboard/composables/useWidgetData'
import type { SnapshotData } from '@/features/dashboard/types/snapshot'
import type { OptionId, WidgetViewProps } from '@/features/dashboard/types/widget'
import { widgetWords } from '@/features/dashboard/registry/words'
import { formatFull } from '@/lib/format'
import { CAPABILITY_OPTIONS, type CapabilitiesConfig, type Capability } from './config'
import { countMeasure } from '../overview/shared/countBy'
import { lensCountBy } from '../overview/shared/filters'
import { useKept } from '../overview/shared/useKept'

/**
 * Network and SIM capability: LTE, 5G, eSIM, IMS emergency calling - independent bars, because the
 * categories overlap. Network-wide, from a pre-computed table.
 *
 * The size of the GSMA database in the VoLTE note is read from the active version, never written
 * down: it was the literal 270,166 until activating the September 16 export took it to 270,885, and
 * the sentence kept asserting the old figure. A number in prose is a number nobody updates.
 */
const props = defineProps<WidgetViewProps<CapabilitiesConfig>>()
const { t } = useI18n()
type Snapshot = SnapshotData<'device.capabilities'>

const { can } = useAuth()
const config = computed(() => props.instance.config)
const active = useQueryActive(props)
const countBy = computed(() => lensCountBy(props.lens))
const query = useCapabilities(countBy, { enabled: active })
const data = useWidgetData(props, query, (raw) => (raw as Snapshot).capabilities)
const { value: rows, loading, updating } = useKept(data)

const tacEnabled = computed(() => active.value && can(Permission.ImportView) && config.value.showVolteNote !== false)
const tacQuery = useTacVersions({ enabled: tacEnabled })
const tac = useWidgetData(props, tacQuery, (raw) => (raw as Snapshot).tacVersions ?? undefined)
const activeTacRows = computed(() => tac.data.value?.find((v) => v.status === 'Active')?.rowCount ?? null)

/** The chosen capabilities, each by the name the configure form gives it. */
const shown = computed(() =>
  (rows.value ?? [])
    .filter((r) => (config.value.capabilities as string[]).includes(r.capability))
    .map((r) => {
      const option = CAPABILITY_OPTIONS[r.capability as Capability] as OptionId | undefined
      return option ? { ...r, capability: widgetWords.option(option) } : r
    }),
)

/** Records of the GSMA band list that mention VoLTE, counted when the note was written. */
const VOLTE_RECORDS = 2
</script>

<template>
  <div class="flex h-full min-h-0 flex-col gap-3" :aria-busy="updating">
    <p v-if="instance.subtitle === null" class="text-xs text-[var(--c-text-muted)]">
      {{ t('dashboard.cards.capabilities.caption', { measure: countMeasure(countBy) }) }}
    </p>
    <AsyncBoundary
      class="min-h-0 flex-1"
      :is-loading="loading"
      :is-error="data.isError.value"
      :error="data.error.value"
      :is-empty="!loading && shown.length === 0"
      min-height="8rem"
      gap="none"
      @retry="data.refetch()"
    >
      <div class="min-h-0 flex-1 overflow-auto">
        <CapabilityBars :data="shown" />
      </div>
    </AsyncBoundary>
    <p v-if="config.showVolteNote" class="shrink-0 text-2xs text-[var(--c-text-muted)]">
      <I18nT :keypath="`dashboard.cards.capabilities.volte.${activeTacRows ? 'ofTotal' : 'noTotal'}`" scope="global">
        <template #lead><strong>{{ t('dashboard.cards.capabilities.volte.lead') }}</strong></template>
        <template #n>{{ formatFull(VOLTE_RECORDS) }}</template>
        <template #total>{{ formatFull(activeTacRows ?? 0) }}</template>
      </I18nT>
    </p>
  </div>
</template>
