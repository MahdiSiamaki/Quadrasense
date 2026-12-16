<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import SegmentedControl from '@/design-system/SegmentedControl.vue'
import { l, n } from '../useStage'
import Check from './Check.vue'
import Icon from './Icon.vue'
import Select from './Select.vue'

/**
 * Proposals 3 and 7 together: how a dashboard is looked at, in one line under its header (the product's LensBar, made of the
 * shared parts). It is one line and not a box with labels above, because it changes every card and filters no list: the
 * cards are what people came for.
 *
 * Only the controls that change something on this dashboard are there, as today. `whole` shows all of them, with a filter the
 * reader added and one the dashboard itself sets, which has no remove button.
 */
defineProps<{ whole?: boolean }>()
const { t } = useI18n()
const id = useId()
const unit = ref('bindings')
const units = computed(() => ['bindings', 'subscribers', 'handsets'].map((value) => ({ value, label: t(`dashboard.lens.units.${value}`) })))
const unknown = ref(false)
const range = ref('90')
const ranges = computed(() => [30, 90, 180].map((d) => ({ value: String(d), label: l(`Last ${d} days of data`, `${n(d)} روز آخر داده`) })))
const vendor = ref(true)
const word = 'text-xs font-medium text-[var(--c-text-secondary)]'
</script>

<template>
  <section class="flex flex-wrap items-center gap-x-5 gap-y-2" :aria-label="l('View', 'نما')">
    <span v-if="whole" class="flex items-center gap-2"><span :class="word">{{ l('Count by', 'شمارش بر اساس') }}</span><SegmentedControl v-model="unit" class="[&_button]:h-[calc(var(--control-h)-2px)]" :options="units" :label="l('Count by', 'شمارش بر اساس')" /></span>
    <span class="flex items-center gap-2"><label :for="id" :class="word">{{ t('dashboard.lens.range') }}</label><Select :id="id" v-model="range" class="w-44" :options="ranges" /></span>
    <Check v-if="whole" v-model="unknown" :label="l('Unknown devices', 'دستگاه‌های ناشناس')" />
    <span v-if="whole" class="flex flex-wrap items-center gap-2" role="group" :aria-label="l('Filters in use', 'فیلترهای فعال')">
      <span class="inline-flex h-6 items-center gap-1 rounded-full border px-2.5 text-xs"><span class="text-[var(--c-text-secondary)]">{{ t('dashboard.lens.filters.deviceType') }}:</span> <bdi>Smartphone</bdi><span class="text-[var(--c-text-muted)]">{{ t('dashboard.lens.default') }}</span></span>
      <span v-if="vendor" class="inline-flex h-6 items-center gap-1 rounded-full bg-[var(--c-accent-subtle)] ps-2.5 text-xs text-[var(--c-accent)]"><span>{{ t('dashboard.lens.filters.vendor') }}: <bdi>Samsung</bdi></span><button type="button" class="grid size-6 place-items-center rounded-full hover:bg-[var(--c-surface)]" :aria-label="t('dashboard.lens.remove', { filter: t('dashboard.lens.filters.vendor') })" @click="vendor = false"><Icon name="close" :size="12" /></button></span>
    </span>
  </section>
</template>
