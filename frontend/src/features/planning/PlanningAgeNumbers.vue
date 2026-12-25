<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { LifecycleAge, PlanningFilter, PlanningRun } from '@/api/planning'
import SegmentedControl from '@/design-system/SegmentedControl.vue'
import Select from '@/design-system/Select.vue'
import { formatGregorianYear, formatMonth } from '@/lib/format'
import PlanningNumbersCard from './PlanningNumbersCard.vue'

/** Who has an old phone (IM-15): by the year of its model, or by how long the same phone has been in use. */
const props = defineProps<{ run: PlanningRun; filter: PlanningFilter; modelAge: LifecycleAge[]; deviceAge: LifecycleAge[] }>()
const { t } = useI18n()
const by = ref<'model' | 'held'>('model')
const chosen = ref({ model: '2019', held: 'dump' })
const BY = computed(() => [{ value: 'model' as const, label: t('numbersBy.model') }, { value: 'held' as const, label: t('numbersBy.held') }])
const options = computed(() =>
  by.value === 'model'
    ? props.modelAge.filter((a) => /^\d{4}$/.test(a.key)).map((a) => ({ value: a.key, label: t('numbersBy.modelTo', { year: formatGregorianYear(a.key) }) })).reverse()
    : props.deviceAge.map((a) => ({ value: a.key, label: a.key === 'dump' ? t('numbersBy.heldDump') : t('numbersBy.heldSince', { month: formatMonth(a.key) }) })).reverse(),
)
</script>

<template>
  <PlanningNumbersCard view="age" :planning-class="`${by}-${chosen[by]}`" :run="run" :filter="filter" :title="t('numbersBy.age')">
    <SegmentedControl v-model="by" :options="BY" :label="t('numbersBy.age')" size="sm" />
    <Select v-model="chosen[by]" size="sm" :options="options" :aria-label="t(by === 'model' ? 'numbersBy.model' : 'numbersBy.held')" />
  </PlanningNumbersCard>
</template>
