<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { MEASURE_LABELS, useFileMeasures, type FileMeasureName } from '@/api/quality'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import Card from '@/design-system/Card.vue'
import SegmentedControl from '@/design-system/SegmentedControl.vue'
import NotesButton from '@/features/notes/NotesButton.vue'
import { formatFull } from '@/lib/format'
import FileMeasuresChart from './FileMeasuresChart.vue'

/**
 * The file as a whole (IM-19): its rows, and the SIM and handset changes it caused, each against the
 * files just before it. The four checks beside it read what is inside the rows; none of them sees a
 * file that is half its size, or a day on which ten times as many people changed SIM.
 */
const { t } = useI18n()
const measures = useFileMeasures()
const chosen = ref<FileMeasureName>('rows')
const files = computed(() => measures.data.value?.files ?? 28)
const options = computed(() => (Object.keys(MEASURE_LABELS) as FileMeasureName[]).map((value) => ({ value, label: MEASURE_LABELS[value] })))
const days = computed(() => measures.data.value?.measures.find((m) => m.measure === chosen.value)?.days ?? [])
const flagged = computed(() => days.value.filter((d) => d.flagged).length)
</script>

<template>
  <Card :title="t('fileMeasures.title')" :subtitle="t('fileMeasures.subtitle', { n: formatFull(files) }, files)">
    <template #actions>
      <div class="flex flex-wrap items-center gap-2">
        <NotesButton />
        <SegmentedControl v-model="chosen" :label="t('fileMeasures.choose')" :options="options" />
      </div>
    </template>
    <AsyncBoundary
      :is-loading="measures.isPending.value" :is-error="measures.isError.value" :error="measures.error.value"
      min-height="19rem" @retry="measures.refetch()"
    >
      <p v-if="!days.length" class="py-12 text-center text-sm text-[var(--c-text-secondary)]">{{ t('fileMeasures.none') }}</p>
      <template v-else>
        <FileMeasuresChart :days="days" :label="MEASURE_LABELS[chosen]" />
        <p class="mt-2 text-xs text-[var(--c-text-secondary)]">
          {{ t('fileMeasures.found', { n: formatFull(flagged), total: formatFull(days.length) }, flagged) }}
          {{ t('fileMeasures.rule') }}
        </p>
      </template>
    </AsyncBoundary>
  </Card>
</template>
