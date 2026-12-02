<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import DateText from './DateText.vue'
import { dayRuns } from '@/lib/calendar'
import { formatYear } from '@/lib/format'

/**
 * Days as the runs they form - "May 8–10, May 13, May 16–18, 2026" - not as first and last, and not one by one.
 *
 * The old freshness card printed the first and the last alone, so seven missing days read "May 8 - May 18", which
 * anyone takes to mean eleven. The year is said once, at the end, when every run falls in one; otherwise each date
 * carries its own.
 */
const props = withDefaults(
  defineProps<{
    days: readonly string[]
    /** How many runs to write; all of them when left out. */
    limit?: number
  }>(),
  { limit: undefined },
)

const { t } = useI18n()

const runs = computed(() => dayRuns(props.days))
const shown = computed(() => (props.limit === undefined ? runs.value : runs.value.slice(0, props.limit)))
const year = computed(() => {
  const years = new Set(runs.value.flatMap((run) => [formatYear(run.first), formatYear(run.last)]))
  return years.size === 1 ? [...years][0] : null
})
</script>

<template>
  <span>
    <template v-for="(run, i) in shown" :key="run.first">{{ i > 0 ? t('lists.separator') : '' }}<DateText :value="run.first" :to="run.last" :as="year ? 'short' : 'date'" /></template><template v-if="year">{{ t('lists.separator') }}{{ year }}</template>
  </span>
</template>
