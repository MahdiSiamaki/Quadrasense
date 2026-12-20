<script setup lang="ts">
import IconButton from '@/design-system/IconButton.vue'
import Field from '@/design-system/Field.vue'
import FieldInput from '@/design-system/FieldInput.vue'
import HelpTip from '@/design-system/HelpTip.vue'
import Checkbox from '@/design-system/Checkbox.vue'
import Select from '@/design-system/Select.vue'
import { serviceText } from '@/i18n/service'
import { useI18n } from 'vue-i18n'
import { computed, ref } from 'vue'
import type { ExplorerAggregate, ExplorerField } from '@/api/explorer'
import Button from '@/design-system/Button.vue'
import SegmentedControl from '@/design-system/SegmentedControl.vue'
import ConditionTree from './ConditionTree.vue'
import { MEASURE_OPERATORS, nextId, suggestMeasureName, type MeasureDraft, type QueryDraft } from './model'
import { miniLabel, mono } from './ui'

const { t } = useI18n()

/**
 * What a query returns: rows with chosen columns, or groups with measures - and then the order
 * and the page size.
 *
 * Measures count exactly (uniqExact on the server), and they need no lookup permission: how
 * many SIMs a handset has had reveals no SIM. Grouping by a number, SIM or handset does, because
 * the group key is the identifier.
 */
const props = defineProps<{
  draft: QueryDraft
  fields: ExplorerField[]
  allowed: (field: ExplorerField) => boolean
  maxDepth: number
  maxPageSize: number
  problems: Map<string, string[]>
  /**
   * Groups and counts only, with no page size: a dashboard widget's query, which must be aggregated
   * and takes its row count from the widget. The caller keeps `draft.grouped` true.
   */
  groupsOnly?: boolean
}>()

const AGGREGATES: Array<{ value: ExplorerAggregate; label: string }> = [
  { value: 'Count', get label() { return t('screens.explorer.countRows') } },
  { value: 'CountDistinct', get label() { return t('screens.explorer.countDifferent') } },
  { value: 'Min', get label() { return t('screens.explorer.earliest') } },
  { value: 'Max', get label() { return t('screens.explorer.latest') } },
]

const groupable = computed(() => props.fields.filter((f) => f.groupable))

/*
  What a field holds, or why it is off: said in words under its chips for the one under the pointer or
  the focus (R26), and to screen readers as each chip's description.
*/
const about = (f: ExplorerField) => (props.allowed(f) ? serviceText(f.description) : t('screens.explorer.needs3', { v0: f.permission }))
const aboutColumn = ref('')
const aboutGroup = ref('')
const dates = computed(() => props.fields.filter((f) => f.type === 'Date'))
const label = (name: string) => serviceText(props.fields.find((f) => f.name === name)?.label ?? name)

function toggle(list: string[], name: string) {
  const i = list.indexOf(name)
  if (i >= 0) list.splice(i, 1)
  else list.push(name)
}

function otherNames(m: MeasureDraft): string[] {
  return [...props.fields.map((f) => f.name), ...props.draft.measures.filter((x) => x !== m).map((x) => x.name)]
}

/** Changes a measure, and renames it too while its name is still the one suggested for it. */
function change(m: MeasureDraft, patch: Partial<Pick<MeasureDraft, 'aggregate' | 'field' | 'activeOnly'>>) {
  const auto = m.name === suggestMeasureName(m, otherNames(m))
  Object.assign(m, patch)
  if (m.aggregate === 'Count') m.field = null
  if ((m.aggregate === 'Min' || m.aggregate === 'Max') && !dates.value.some((d) => d.name === m.field)) {
    m.field = dates.value[0]?.name ?? null
  }
  if (m.aggregate === 'CountDistinct' && !m.field) m.field = props.fields[0]?.name ?? null
  if (auto) m.name = suggestMeasureName(m, otherNames(m))
}

function addMeasure() {
  const m: MeasureDraft = { id: nextId(), name: '', aggregate: 'Count', field: null, activeOnly: false }
  m.name = suggestMeasureName(m, otherNames(m))
  props.draft.measures.push(m)
}

/** Having's fields are the query's measures: counts, or dates for Earliest and Latest. */
const measureFields = computed<ExplorerField[]>(() =>
  props.draft.measures
    .filter((m) => m.name.trim())
    .map((m) => ({
      name: m.name.trim(),
      label: m.name.trim(),
      type: m.aggregate === 'Min' || m.aggregate === 'Max' ? 'Date' : 'Number',
      operators: MEASURE_OPERATORS,
      groupable: false,
      permission: null,
      description: '',
      values: null,
    })),
)

/** What can be sorted by: the columns the query returns. */
const sortable = computed(() =>
  props.draft.grouped
    ? [...props.draft.groupBy.map((g) => ({ name: g, label: label(g) })), ...measureFields.value.map((m) => ({ name: m.name, label: m.name }))]
    : props.draft.columns.map((c) => ({ name: c, label: label(c) })),
)

function addSort() {
  const used = new Set(props.draft.sort.map((s) => s.field))
  const next = sortable.value.find((s) => !used.has(s.name))
  if (next) props.draft.sort.push({ field: next.name, descending: false })
}

const PAGE_SIZES = computed(() => [25, 50, 100, 200, 500].filter((n) => n <= props.maxPageSize))
</script>

<template>
  <div class="flex flex-col gap-4">
    <SegmentedControl
      v-if="!groupsOnly"
      v-model="draft.grouped"
      class="w-fit"
      :options="[
        { value: false, label: t('dashboard.widget.options.rows') },
        { value: true, label: t('dashboard.explorerSettings.groupsAndCounts') },
      ]"
      :label="t('screens.explorer.return')"
    />

    <!-- Rows: which columns, in the order chosen. -->
    <fieldset v-if="!draft.grouped" class="flex flex-col gap-1.5">
      <legend :class="miniLabel" class="mb-1">{{ t('screens.explorer.columnsInTheOrderYouChooseThem') }}</legend>
      <div class="flex flex-wrap gap-1.5">
        <button
          v-for="f in fields"
          :key="f.name"
          type="button"
          :aria-pressed="draft.columns.includes(f.name)"
          :aria-label="allowed(f) ? serviceText(f.label) : t('screens.explorer.needs2', { v0: serviceText(f.label), v1: f.permission })"
          :disabled="!allowed(f)"
          :aria-description="allowed(f) ? serviceText(f.description) : undefined"
          class="rounded-full border px-2.5 py-0.5 text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-40"
          :class="
            draft.columns.includes(f.name)
              ? 'border-[var(--c-accent)] bg-[var(--c-accent-subtle)] text-[var(--c-accent)]'
              : 'bg-[var(--c-surface)] text-[var(--c-text-secondary)] hover:bg-[var(--c-surface-hover)]'
          "
          @click="toggle(draft.columns, f.name)"
          @pointerenter="aboutColumn = about(f)"
          @focus="aboutColumn = about(f)"
        >
          <span v-if="draft.columns.includes(f.name)" class="tabular me-1 font-semibold">{{ draft.columns.indexOf(f.name) + 1 }}</span>
          {{ serviceText(f.label) }}
        </button>
      </div>
      <p class="min-h-[1rem] text-2xs text-[var(--c-text-muted)]" aria-hidden="true">{{ aboutColumn }}</p>
      <p v-if="draft.columns.length === 0" class="text-2xs text-[var(--c-text-muted)]">
        {{ t('screens.explorer.noneChosenTheDatasetSDefaultColumns') }}
      </p>
    </fieldset>

    <template v-else>
      <fieldset class="flex flex-col gap-1.5">
        <legend :class="miniLabel" class="mb-1">{{ t('screens.explorer.groupBy') }}</legend>
        <div class="flex flex-wrap gap-1.5">
          <button
            v-for="f in groupable"
            :key="f.name"
            type="button"
            :aria-pressed="draft.groupBy.includes(f.name)"
            :aria-label="allowed(f) ? serviceText(f.label) : t('screens.explorer.needs2', { v0: serviceText(f.label), v1: f.permission })"
            :disabled="!allowed(f)"
            :aria-description="allowed(f) ? serviceText(f.description) : undefined"
            class="rounded-full border px-2.5 py-0.5 text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-40"
            :class="
              draft.groupBy.includes(f.name)
                ? 'border-[var(--c-accent)] bg-[var(--c-accent-subtle)] text-[var(--c-accent)]'
                : 'bg-[var(--c-surface)] text-[var(--c-text-secondary)] hover:bg-[var(--c-surface-hover)]'
            "
            @click="toggle(draft.groupBy, f.name)"
            @pointerenter="aboutGroup = about(f)"
            @focus="aboutGroup = about(f)"
          >
            {{ serviceText(f.label) }}
          </button>
        </div>
        <p class="min-h-[1rem] text-2xs text-[var(--c-text-muted)]" aria-hidden="true">{{ aboutGroup }}</p>
        <p class="text-2xs text-[var(--c-text-muted)]">
          {{ t('screens.explorer.noGroupingOneRowOfMeasuresOver') }}
        </p>
      </fieldset>

      <fieldset class="flex flex-col gap-1.5">
        <legend :class="miniLabel" class="mb-1">{{ t('screens.explorer.measures') }}</legend>
        <div v-for="m in draft.measures" :key="m.id" class="flex flex-wrap items-center gap-1.5">
          <Select
            :model-value="m.aggregate"
            :aria-label="t('dashboard.widget.labels.measure')"
            @update:model-value="change(m, { aggregate: $event as ExplorerAggregate })"
          >
            <option v-for="a in AGGREGATES" :key="a.value" :value="a.value">{{ a.label }}</option>
          </Select>

          <Select
            v-if="m.aggregate !== 'Count'"
            :model-value="m.field ?? ''"
            :aria-label="t('screens.explorer.ofField')"
            @update:model-value="change(m, { field: $event })"
          >
            <option v-for="f in m.aggregate === 'CountDistinct' ? fields : dates" :key="f.name" :value="f.name">
              {{ serviceText(f.label) }}
            </option>
          </Select>

          <span v-if="draft.dataset === 'Bindings'" class="inline-flex items-center gap-1">
            <Checkbox
              class="text-[var(--c-text-secondary)]"
              :model-value="m.activeOnly"
              @change="change(m, { activeOnly: ($event.target as HTMLInputElement).checked })"
              :label="t('screens.devices.activeOnly')"
            />
            <HelpTip article="explorer" :label="t('screens.devices.activeOnly')" :text="t('screens.explorer.countOnlyBindingsTheFeedHasNot')" />
          </span>

          <span class="text-2xs text-[var(--c-text-muted)]">{{ t('screens.explorer.as') }}</span>
          <FieldInput
            v-model="m.name"
            :aria-label="t('screens.explorer.measureName')"
            spellcheck="false"
            :class="mono"
            class="max-w-36"
          />

          <IconButton
            icon="close"
            :label="t('screens.explorer.removeMeasure')"
            @click="draft.measures.splice(draft.measures.indexOf(m), 1)"
          />
        </div>
        <Button size="sm" variant="ghost" class="w-fit" :disabled="draft.measures.length >= 10" @click="addMeasure">
          {{ t('screens.explorer.addMeasure') }}
        </Button>
      </fieldset>

      <fieldset class="flex flex-col gap-1.5">
        <legend :class="miniLabel" class="mb-1">{{ t('screens.explorer.onlyGroupsWhere') }}</legend>
        <ConditionTree
          v-if="measureFields.length > 0"
          :node="draft.having"
          :fields="measureFields"
          :max-depth="maxDepth"
          :problems="problems"
          :allowed="() => true"
          measure
        />
        <p v-else class="text-2xs text-[var(--c-text-muted)]">{{ t('screens.explorer.addAMeasureToFilterGroupsBy') }}</p>
      </fieldset>
    </template>

    <div class="flex flex-wrap items-end gap-4">
      <fieldset class="flex flex-col gap-1.5">
        <legend :class="miniLabel" class="mb-1">{{ t('dashboard.widget.labels.order') }}</legend>
        <div v-for="(s, i) in draft.sort" :key="i" class="flex items-center gap-1.5">
          <Select v-model="s.field" :aria-label="t('screens.explorer.orderBy')">
            <option v-for="o in sortable" :key="o.name" :value="o.name">{{ o.label }}</option>
          </Select>
          <Select v-model="s.descending" :aria-label="t('screens.explorer.direction')">
            <option :value="false">{{ t('screens.explorer.ascending') }}</option>
            <option :value="true">{{ t('screens.explorer.descending') }}</option>
          </Select>
          <IconButton icon="close" :label="t('screens.explorer.removeOrdering')" @click="draft.sort.splice(i, 1)" />
        </div>
        <Button
          size="sm"
          variant="ghost"
          class="w-fit"
          :disabled="draft.sort.length >= 3 || sortable.length <= draft.sort.length"
          @click="addSort"
        >
          {{ t('screens.explorer.addOrdering') }}
        </Button>
      </fieldset>

      <Field v-if="!groupsOnly" :label="t('dashboard.widget.labels.rowsPerPage')" v-slot="{ control }">
        <Select v-bind="control" v-model.number="draft.pageSize">
          <option v-for="n in PAGE_SIZES" :key="n" :value="n">{{ n }}</option>
        </Select>
      </Field>
    </div>
  </div>
</template>
