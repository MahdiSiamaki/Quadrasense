<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAddAlert, useChangeAlert, useFigureAlerts, type AlertRule, type FigureAlert } from '@/api/alerts'
import { useKpiSummary } from '@/api/dashboard'
import Button from '@/design-system/Button.vue'
import Field from '@/design-system/Field.vue'
import Modal from '@/design-system/Modal.vue'
import Notice from '@/design-system/Notice.vue'
import SegmentedControl from '@/design-system/SegmentedControl.vue'
import Select from '@/design-system/Select.vue'
import TextField from '@/design-system/TextField.vue'
import { metricSpec, type KpiMetric } from '@/features/dashboard/widgets/overview/kpiMetrics'
import { lensFilters } from '@/features/dashboard/widgets/overview/shared/filters'
import { formatFull } from '@/lib/format'
import { parseNumber } from '@/lib/numbers'
import { figure, filterWords } from './figure'

/** One limit on one figure (NF-14), set from the figure's own card; the same dialog changes it later, in Settings. */
const props = defineProps<{
  open: boolean
  /** The figures to choose from: one card's, or a row's. */
  metrics: KpiMetric[]
  filter: FigureAlert['filter']
  alert?: FigureAlert | null
}>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
const list = useFigureAlerts(() => props.open)
const add = useAddAlert()
const change = useChangeAlert()
const pending = computed(() => add.isPending.value || change.isPending.value)
const failure = computed(() => (add.error.value ?? change.error.value) as Error | null)

const metric = ref<KpiMetric>('activeBindings')
const rule = ref<AlertRule>('above')
const text = ref('')
watch(() => props.open, (open) => {
  if (!open) return
  add.reset(); change.reset()
  metric.value = props.alert?.metric ?? props.metrics[0]!
  rule.value = props.alert?.rule ?? 'above'
  text.value = props.alert ? String(props.alert.value) : ''
})
const spec = computed(() => metricSpec(metric.value))
const kpi = useKpiSummary(() => lensFilters(props.filter), { enabled: () => props.open && !props.alert })
const now = computed(() => props.alert?.now ?? (kpi.data.value ? spec.value.value(kpi.data.value) : undefined))
const value = computed(() => parseNumber(text.value))
const percent = computed(() => rule.value === 'moves' || spec.value.percent)
/** A limit the figure has passed already would be told at once and never again. */
const passed = computed(() => value.value !== null && now.value !== null && now.value !== undefined
  && (rule.value === 'above' ? now.value > value.value : rule.value === 'below' && now.value < value.value))
const wrong = computed(() => (text.value.trim() && (value.value === null || value.value <= 0 || (percent.value && value.value > 100)) ? t(percent.value ? 'alerts.needPercent' : 'alerts.needNumber') : null))
const full = computed(() => !props.alert && !!list.data.value && list.data.value.alerts.length >= list.data.value.most)
const over = computed(() => filterWords(props.filter))

async function submit() {
  if (value.value === null || wrong.value || passed.value || full.value) return
  const saved = props.alert
    ? await change.mutateAsync({ id: props.alert.id, rule: rule.value, value: value.value }).catch(() => null)
    : await add.mutateAsync({ metric: metric.value, filter: props.filter, rule: rule.value, value: value.value }).catch(() => null)
  if (saved) emit('close')
}
</script>

<template>
  <Modal :open="open" size="sm" :title="t('alerts.title')" :description="t('alerts.text')" :busy="pending" @close="emit('close')" @submit="submit">
    <div class="flex flex-col gap-4">
      <Field v-if="metrics.length > 1" v-slot="{ control }" :label="t('alerts.figure')">
        <Select v-bind="control" v-model="metric" :options="metrics.map((m) => ({ value: m, label: metricSpec(m).label }))" />
      </Field>
      <dl class="rounded-[var(--radius-md)] border px-3 py-2 text-sm">
        <div class="flex justify-between gap-4"><dt class="text-[var(--c-text-secondary)]">{{ spec.label }}</dt><dd class="tabular font-medium">{{ now === null || now === undefined ? '—' : figure(metric, now) }}</dd></div>
        <div v-if="over" class="mt-1 text-xs text-[var(--c-text-muted)]">{{ over }}</div>
      </dl>
      <Field group :label="t('alerts.when')">
        <SegmentedControl v-model="rule" block :label="t('alerts.when')" :options="(['above', 'below', 'moves'] as const).map((r) => ({ value: r, label: t(`alerts.rules.${r}`) }))" />
      </Field>
      <TextField
        v-model="text" latin inputmode="decimal" :label="t(percent ? 'alerts.percent' : 'alerts.limit')" :unit="percent ? '%' : undefined"
        :error="wrong ?? (passed ? t('alerts.passed') : null)" :hint="t(rule === 'moves' ? 'alerts.movesHint' : 'alerts.limitHint')"
      />
      <Notice v-if="full" tone="warning">{{ t('alerts.full', { n: formatFull(list.data.value!.most) }) }}</Notice>
      <Notice v-if="failure" tone="danger">{{ failure.message }}</Notice>
    </div>
    <template #actions>
      <Button variant="ghost" :disabled="pending" @click="emit('close')">{{ t('actions.cancel') }}</Button>
      <Button type="submit" variant="primary" :pending="pending" :disabled="value === null || !!wrong || passed || full">{{ t(alert ? 'actions.save' : 'alerts.save') }}</Button>
    </template>
  </Modal>
</template>
