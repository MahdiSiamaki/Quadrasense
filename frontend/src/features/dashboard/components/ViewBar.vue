<script setup lang="ts">
import Checkbox from '@/design-system/Checkbox.vue'
import Select from '@/design-system/Select.vue'
import Field from '@/design-system/Field.vue'
import FilterBar from '@/design-system/FilterBar.vue'
/**
 * The dashboard's view controls: count unit, unknown devices, date range, and the filter chips.
 *
 * Shown only where they mean something (ADR-016 §8): the count unit when some widget counts by it,
 * the range when some widget has a time axis or a window. A control that changes nothing on the
 * screen teaches people that controls do not work. Each widget that cannot apply the view says so on
 * its own card.
 *
 * Everything here writes the URL - reload and Back reproduce the view - never the saved dashboard.
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import SegmentedControl from '@/design-system/SegmentedControl.vue'
import { Permission, useAuth } from '@/features/auth/useAuth'
import { CONTRACT } from '../registry/contract'
import { filterValue, rangeLabel, supportsCountBy, supportsRange } from '../composables/lens'
import { useSegmentNames } from '../composables/segmentNames'
import { LENS_FILTER_KEYS, type LensFilterKey } from '../composables/useDashboardLens'
import type { CountBy, DashboardLens, WidgetInstance } from '../types/definition'
import { typeSpec } from '../registry/contract'

const props = defineProps<{
  widgets: WidgetInstance[]
  /** The saved defaults with the URL on top: what is in force. */
  view: DashboardLens
  defaults: DashboardLens
}>()

const emit = defineEmits<{
  countBy: [value: CountBy]
  includeUnknown: [value: boolean]
  range: [value: string]
  segment: [id: string]
  removeFilter: [key: LensFilterKey]
  clearFilters: []
}>()

const { t } = useI18n()

const specs = computed(() => props.widgets.map((w) => typeSpec(w.type)).filter((s) => !!s))

const showCountBy = computed(() => specs.value.some((s) => supportsCountBy(s!)))
const showUnknown = computed(() => specs.value.some((s) => s!.filters.includes('includeUnknownDevice')))
const showRange = computed(() => specs.value.some((s) => supportsRange(s!)))
const { can } = useAuth()
const segments = useSegmentNames(() => can(Permission.DeviceView))
const showSegment = computed(() => specs.value.some((s) => s!.filters.includes('segment')) && (!!segments.data.value?.length || !!props.view.segment))

const countByOptions = computed(() =>
  (['bindings', 'subscribers', 'handsets'] as const).map((value) => ({ value, label: t(`dashboard.lens.units.${value}`) })),
)

const RANGE_OPTIONS = CONTRACT.lens.ranges

const countBy = computed<CountBy>(() => props.view.countBy ?? 'bindings')
const includeUnknown = computed(() => props.view.includeUnknownDevice ?? false)
const range = computed(() => props.view.range ?? 'all')
const customRange = computed(() => !RANGE_OPTIONS.includes(range.value))

const chips = computed(() =>
  LENS_FILTER_KEYS.filter((key) => props.view[key]).map((key) => ({
    key,
    value: props.view[key]!,
    fromDefaults: props.defaults[key] === props.view[key],
  })),
)

const saved = computed(() => chips.value.filter(c => c.fromDefaults))
/** The segment has a field of its own in the bar, which shows it already. */
const removable = computed(() => chips.value.filter(c => !c.fromDefaults && c.key !== 'segment').map(chip => ({
  text: t('filterBar.chip', { name: t(`dashboard.lens.filters.${chip.key}`), value: filterValue(chip.key, chip.value) }),
  remove: () => emit('removeFilter', chip.key),
})))
</script>

<template>
  <FilterBar v-if="showCountBy || showUnknown || showRange || chips.length" layout="view"
    :chips="removable" :clear-all="() => emit('clearFilters')">
    <Field v-if="showCountBy" group :label="t('dashboard.lens.countBy')">
      <SegmentedControl :model-value="countBy" :options="countByOptions" :label="t('dashboard.lens.countBy')"
        @update:model-value="emit('countBy', $event)" />
    </Field>
    <Field v-if="showRange" v-slot="{ control }" :label="t('dashboard.lens.range')">
      <Select v-bind="control" :model-value="range" class="w-44" @update:model-value="emit('range', $event)">
        <option v-for="r in RANGE_OPTIONS" :key="r" :value="r">{{ rangeLabel(r) }}</option>
        <option v-if="customRange" :value="range">{{ rangeLabel(range) }}</option>
      </Select>
    </Field>
    <Field v-if="showSegment" v-slot="{ control }" :label="t('dashboard.lens.filters.segment')">
      <Select v-bind="control" :model-value="view.segment ?? ''" class="w-52" @update:model-value="emit('segment', $event)">
        <option value="">{{ t('dashboard.lens.allModels') }}</option>
        <option v-for="one in segments.data.value ?? []" :key="one.id" :value="String(one.id)">{{ one.name }}</option>
      </Select>
    </Field>
    <Checkbox v-if="showUnknown" :model-value="includeUnknown" :label="t('filterBar.unknown')"
      @update:model-value="emit('includeUnknown', $event)" />
    <template v-if="saved.length" #fixed>
      <div v-for="chip in saved" :key="chip.key" class="inline-flex h-6 min-w-0 items-center gap-1 rounded-full border px-2.5 text-xs">
        <span class="text-[var(--c-text-secondary)]">{{ t(`dashboard.lens.filters.${chip.key}`) }}</span>
        <bdi class="truncate-name">{{ filterValue(chip.key, chip.value) }}</bdi>
        <span class="text-[var(--c-text-muted)]">{{ t('dashboard.lens.default') }}</span>
      </div>
    </template>
    <template #note>
      <span v-if="showRange && range !== 'all'" class="text-xs text-[var(--c-text-secondary)]">{{ t('dashboard.lens.rangeNote') }}</span>
      <span v-if="chips.length" class="text-xs text-[var(--c-text-secondary)]">{{ t('dashboard.lens.slow') }}</span>
    </template>
  </FilterBar>
</template>
