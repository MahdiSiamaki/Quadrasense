<script setup lang="ts">
import { computed } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import Button from '@/design-system/Button.vue'
import DataTable, { type DataColumn } from '@/design-system/DataTable.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import Modal from '@/design-system/Modal.vue'
import { formatDecimal, formatFull, formatPercent, formatSignedDecimal } from '@/lib/format'
import { useTacEffect, type TacEffect, type TacVersion } from './useTacVersions'

/**
 * What a new GSMA version does to the figures, before it is activated (IM-22). The version's own counts are of TACs;
 * these are of the bindings behind them, which is what every page shows.
 */
const props = defineProps<{ version: TacVersion | null }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
const effect = useTacEffect(() => props.version?.id ?? null)
const data = computed(() => effect.data.value)
const kinds = computed<DataColumn[]>(() => [
  { key: 'kind', label: t('tacEffect.kind'), rowHeader: true },
  { key: 'tacs', label: t('screens.imports.tacs'), numeric: true },
  { key: 'seen', label: t('tacEffect.seen'), numeric: true },
  { key: 'bindings', label: t('dashboard.widget.options.bindings'), numeric: true },
])
const kindCount = (k: TacEffect['kinds'][number], key: string) => formatFull(k[key as 'tacs' | 'seen' | 'bindings'])
const figures = computed<DataColumn[]>(() => [
  { key: 'figure', label: t('tacEffect.figure'), rowHeader: true },
  { key: 'before', label: t('tacEffect.now'), numeric: true },
  { key: 'after', label: t('tacEffect.after'), numeric: true },
  { key: 'points', label: t('tacEffect.points'), numeric: true },
])
const models = computed<DataColumn[]>(() => [
  { key: 'tac', label: t('dashboard.widget.labels.tac'), rowHeader: true, nowrap: true },
  { key: 'what', label: t('tacEffect.what') },
  { key: 'before', label: t('tacEffect.now') },
  { key: 'after', label: t('tacEffect.after') },
  { key: 'bindings', label: t('dashboard.widget.options.bindings'), numeric: true },
])
</script>

<template>
  <Modal :open="version !== null" size="lg" :title="t('tacEffect.title', { version: version?.versionLabel ?? '' })" @close="emit('close')">
    <AsyncBoundary :is-loading="effect.isPending.value" :is-error="effect.isError.value" :error="effect.error.value" min-height="14rem" @retry="effect.refetch()">
      <div v-if="data" class="flex flex-col gap-5">
        <p class="text-sm">
          <I18nT keypath="tacEffect.sum" scope="global">
            <template #n><strong>{{ formatFull(data.moved) }}</strong></template>
            <template #all>{{ formatFull(data.bindings) }}</template>
          </I18nT>
        </p>
        <DataTable :columns="kinds" :rows="data.kinds" :row-key="(k) => k.kind" :label="t('tacEffect.kind')" compact>
          <template #cell="{ row: k, column }">
            <template v-if="column.key === 'kind'">{{ t(`tacEffect.kinds.${k.kind}`) }}</template>
            <template v-else>{{ kindCount(k, column.key) }}</template>
          </template>
        </DataTable>
        <section v-if="data.figures.length">
          <h3 class="mb-1 px-2 text-sm font-medium">{{ t('tacEffect.figures') }}</h3>
          <DataTable :columns="figures" :rows="data.figures" :row-key="(f) => f.key" :label="t('tacEffect.figures')" compact>
            <template #cell="{ row: f, column }">
              <template v-if="column.key === 'figure'">{{ t(`tacEffect.names.${f.key}`) }}</template>
              <template v-else-if="column.key === 'before'">{{ formatPercent(f.before, 2) }}</template>
              <template v-else-if="column.key === 'after'">{{ formatPercent(f.after, 2) }}</template>
              <template v-else>{{ formatSignedDecimal(f.after - f.before, 2) }}</template>
            </template>
          </DataTable>
          <p class="mt-1.5 px-2 text-xs text-[var(--c-text-secondary)]">{{ t('tacEffect.rest', { n: formatDecimal(0.01, 2) }) }}</p>
        </section>
        <section v-if="data.models.length">
          <h3 class="mb-1 px-2 text-sm font-medium">{{ t('tacEffect.models') }}</h3>
          <DataTable :columns="models" :rows="data.models" :row-key="(_, i) => i" :label="t('tacEffect.models')" compact>
            <template #cell="{ row: m, column }">
              <IdentifierText v-if="column.key === 'tac'" :value="m.tac" />
              <template v-else-if="column.key === 'what'">{{ t(`tacEffect.fields.${m.field}`) }}</template>
              <bdi v-else-if="column.key === 'before'" :class="{ 'text-[var(--c-text-muted)]': !m.before }">{{ m.before ?? t('tacEffect.unknown') }}</bdi>
              <bdi v-else-if="column.key === 'after'" :class="{ 'text-[var(--c-text-muted)]': !m.after }">{{ m.after ?? t('tacEffect.unknown') }}</bdi>
              <template v-else>{{ formatFull(m.bindings) }}</template>
            </template>
          </DataTable>
        </section>
        <p class="px-2 text-xs text-[var(--c-text-secondary)]">
          {{ t('tacEffect.rebuild', { marts: formatFull(data.rebuild.marts), planning: formatDecimal(data.rebuild.planning / 60, 1) }) }}
        </p>
      </div>
    </AsyncBoundary>
    <template #actions>
      <Button variant="ghost" @click="emit('close')">{{ t('common.close') }}</Button>
    </template>
  </Modal>
</template>
