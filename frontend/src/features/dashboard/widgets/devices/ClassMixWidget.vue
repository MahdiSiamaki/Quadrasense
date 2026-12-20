<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useDeviceClassMix } from '@/api/dashboard'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import CompositionBar from '@/design-system/CompositionBar.vue'
import DimensionTable from '@/design-system/DimensionTable.vue'
import { useQueryActive, useWidgetData } from '@/features/dashboard/composables/useWidgetData'
import type { SnapshotData } from '@/features/dashboard/types/snapshot'
import type { WidgetViewProps } from '@/features/dashboard/types/widget'
import type { ClassMixConfig } from './config'
import { countUnit, countedBy } from '../overview/shared/countBy'
import { lensCountBy } from '../overview/shared/filters'
import { useKept } from '../overview/shared/useKept'

/**
 * Handsets against machines: smartphone, feature phone, tablet, IoT/M2M. From a pre-computed table
 * with no dimension breakdown, so it is network-wide - the card says so when the dashboard filters.
 */
const props = defineProps<WidgetViewProps<ClassMixConfig>>()
const { t } = useI18n()

const active = useQueryActive(props)
const countBy = computed(() => lensCountBy(props.lens))
const query = useDeviceClassMix(countBy, { enabled: active })
const data = useWidgetData(props, query, (raw) => (raw as SnapshotData<'device.classMix'>).rows)
const { value: rows, loading, updating } = useKept(data)

/**
 * The classes by name. PI makes them from GSMA's device types (`DeviceClassOf`), so they are its own words, translated
 * where they are shown like the "Other" they end with - unlike a device type, which is GSMA's and shown as stored.
 * Nothing here is clicked to filter, so a row's key is free to be its name.
 */
const CLASSES: Record<string, string> = {
  Smartphone: 'smartphone',
  'Feature phone': 'featurePhone',
  Tablet: 'tablet',
  'IoT / M2M': 'iotM2m',
  Wearable: 'wearable',
}
const named = computed(() =>
  (rows.value ?? []).map((row) => {
    const name = CLASSES[row.key]
    return name ? { ...row, key: t(`dashboard.cards.classMix.classes.${name}`) } : row
  }),
)
</script>

<template>
  <div class="flex h-full min-h-0 flex-col gap-3" :aria-busy="updating">
    <p v-if="instance.subtitle === null" class="text-xs text-[var(--c-text-muted)]">
      {{ countedBy(countBy) }} {{ t('dashboard.cards.classMix.note') }}
    </p>
    <AsyncBoundary
      class="min-h-0 flex-1"
      :is-loading="loading"
      :is-error="data.isError.value"
      :error="data.error.value"
      :is-empty="!loading && (rows?.length ?? 0) === 0"
      min-height="4rem"
      gap="none"
      @retry="data.refetch()"
    >
      <CompositionBar v-if="instance.config.display === 'composition'" :data="named" />
      <div v-else class="min-h-0 flex-1 overflow-auto">
        <DimensionTable :rows="named" :header="t('dashboard.cards.classMix.header')" :unit="countUnit(countBy)" :selectable="false" />
      </div>
    </AsyncBoundary>
    <!-- Under subscribers the classes overlap, and the shares are of the class counts, so they still make a whole (the owner, 2026-12-19). -->
    <p v-if="countBy === 'subscribers'" class="shrink-0 text-2xs text-[var(--c-text-muted)]">
      {{ t('dashboard.cards.classMix.overlap') }}
    </p>
  </div>
</template>
