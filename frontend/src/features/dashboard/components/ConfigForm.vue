<script setup lang="ts">
import Field from '@/design-system/Field.vue'
import FieldInput from '@/design-system/FieldInput.vue'
import Checkbox from '@/design-system/Checkbox.vue'
import Select from '@/design-system/Select.vue'
/**
 * Every widget's settings, drawn from two sources: the contract says what a field is - its kind,
 * bounds and allowed values, the same ones the server enforces - and the widget's definition says
 * how to present it (label, help, section, value labels). One form for 33 types; a widget brings its
 * own component only for what this cannot draw (an Explorer query, a pair of dates).
 *
 * Sections: General (title, subtitle), Data & filters (what is fetched, and the view the widget sets
 * for itself), Display (how it is drawn - changes redraw at once, no new request), Advanced only when
 * a type has such fields.
 */
import { computed, reactive, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import DateInput from '@/design-system/DateInput.vue'
import SegmentedControl from '@/design-system/SegmentedControl.vue'
import TextField from '@/design-system/TextField.vue'
import Toggle from '@/design-system/Toggle.vue'
import { Permission, useAuth } from '@/features/auth/useAuth'
import { bucketLabel } from '@/lib/buckets'
import { formatFull, isolated } from '@/lib/format'
import { parseNumber } from '@/lib/numbers'
import { filterValue } from '../composables/lens'
import { useSegmentNames } from '../composables/segmentNames'
import { CONTRACT, type ConfigFieldSpec } from '../registry/contract'
import { problemWords, widgetWords } from '../registry/words'
import type { ResolvedWidgetDefinition, FieldError, FieldSection, FieldPresentation, LabelId } from '../types/widget'
import type { CountBy, DashboardLens, WidgetConfig, WidgetInstance } from '../types/definition'
import { DEFAULT_COUNT_BY, rangeLabel, supportsCountBy, supportsRange } from '../composables/lens'

const props = defineProps<{
  definition: ResolvedWidgetDefinition
  config: WidgetConfig
  title: string
  subtitle: string
  overrides: DashboardLens
  /** The dashboard's view, so "use the dashboard's" can say what that is. */
  dashboardView: DashboardLens
  errors: FieldError[]
  /** A stand-in instance for a custom settings component. */
  instance: WidgetInstance
}>()

const emit = defineEmits<{
  'update:config': [config: WidgetConfig]
  'update:title': [title: string]
  'update:subtitle': [subtitle: string]
  'update:overrides': [overrides: DashboardLens]
}>()

const { t } = useI18n()
const { can } = useAuth()
const formId = useId()
const spec = computed(() => props.definition.spec)

interface Row {
  name: string
  field: ConfigFieldSpec
  presentation: FieldPresentation
}

const rows = computed(() => {
  const custom = new Set<string>(props.definition.customFields ?? [])
  const bySection: Record<FieldSection, Row[]> = { general: [], data: [], display: [], advanced: [] }
  for (const [name, field] of Object.entries(spec.value.config)) {
    if (custom.has(name)) continue
    // A field no definition presents yet (the contract added it first) is named by its own name: widgetWords.label
    // gives back an id the messages do not have.
    const presentation: FieldPresentation = (props.definition.fields as Record<string, FieldPresentation | undefined>)[name] ?? {
      label: name as LabelId,
      section: 'data',
    }
    if (presentation.visibleWhen && !presentation.visibleWhen(props.config)) continue
    // A contract field placed in "general" (a lookup box's target) is drawn first in the data section by
    // the same renderer as every other field: the general fieldset holds only the title and subtitle.
    const section = presentation.section === 'general' ? 'data' : presentation.section
    if (presentation.section === 'general') bySection.data.unshift({ name, field, presentation })
    else bySection[section].push({ name, field, presentation })
  }
  return bySection
})

function errorFor(name: string) {
  const problem = props.errors.find((e) => e.field === name)
  return problem ? problemWords(problem) : null
}

/** A title or subtitle longer than a card may carry. */
function tooLong(text: string, max: number) {
  return text.length > max ? problemWords({ reason: 'characters', values: { n: max } }) : null
}

function set(name: string, value: unknown) {
  emit('update:config', { ...props.config, [name]: value })
}

/** For a field whose value decides a permission (a risk list's rule), only what the person may choose. */
function allowedValues(name: string, values: string[]): string[] {
  const byConfig = spec.value.permissionsByConfig
  if (!byConfig || byConfig.field !== name) return values
  return values.filter((v) => (byConfig.map[v] ?? []).every((p) => can(p)))
}

function options(row: Row) {
  const values = allowedValues(row.name, row.field.values ?? [])
  const words = row.presentation.options
  // Values another part of the product names (an import's status) come in the contract's order.
  if (typeof words === 'function') return values.map((value) => ({ value, label: words(value) }))
  const labels = words ?? {}
  const ordered = Object.keys(labels).filter((v) => values.includes(v))
  const rest = values.filter((v) => !ordered.includes(v))
  return [...ordered, ...rest].map((value) => ({ value, label: labels[value] ? widgetWords.option(labels[value]) : value }))
}

function toggleListValue(row: Row, value: string, on: boolean) {
  const current = Array.isArray(props.config[row.name]) ? (props.config[row.name] as string[]) : []
  const next = on ? [...current, value] : current.filter((v) => v !== value)
  // Keep the contract's order, so two equal choices are equal configs.
  set(row.name, (row.field.values ?? []).filter((v) => next.includes(v)))
}

/**
 * A list of free-text values (a risk list's device types), typed as one comma-separated line - the Latin
 * comma or the Persian one (،) a Persian keyboard types. What was typed is kept while it still means the
 * saved list, so a comma or a space being typed is not erased.
 */
const listText = reactive<Record<string, string>>({})

function parseList(raw: string): string[] {
  return raw
    .split(/[,،]/)
    .map((v) => v.trim())
    .filter((v) => v !== '')
}

function listValue(name: string): string {
  const current = Array.isArray(props.config[name]) ? (props.config[name] as string[]) : []
  const typed = listText[name]
  return typed !== undefined && JSON.stringify(parseList(typed)) === JSON.stringify(current) ? typed : current.join(', ')
}

function onList(name: string, raw: string) {
  listText[name] = raw
  set(name, parseList(raw))
}

/** As typed while it means the same number; text that is no number goes on as it is, so that the check can say so. */
const numberText = reactive<Record<string, string>>({})
const asNumber = (raw: string) => (raw.trim() === '' ? null : (parseNumber(raw) ?? raw))
function numberValue(name: string): string {
  const current = props.config[name]
  const typed = numberText[name]
  if (typed !== undefined && asNumber(typed) === (current ?? null)) return typed
  return current === null || current === undefined ? '' : String(current)
}
function onNumber(name: string, raw: string) {
  numberText[name] = raw
  set(name, asNumber(raw))
}

function onInt(row: Row, raw: string) {
  // Emptied while typing a new number: stays empty - writing the default back into the box made it
  // impossible to clear (typing 25 after clearing 5 gave 1025). A required field left empty is
  // reported by validateConfig like any other bad value.
  if (raw.trim() === '') return set(row.name, row.field.nullable ? null : '')
  const n = Number(raw)
  set(row.name, Number.isFinite(n) ? n : raw)
}

// ---------------------------------------------------------------- overrides

const countBy = computed(() => supportsCountBy(spec.value))
const range = computed(() => supportsRange(spec.value))
const textFilters = computed(() =>
  (['vendor', 'deviceType', 'operatingSystem', 'tac'] as const).filter((k) => spec.value.filters.includes(k)),
)
const unknown = computed(() => spec.value.filters.includes('includeUnknownDevice'))
const bySegment = computed(() => spec.value.filters.includes('segment') && can(Permission.DeviceView))
const segments = useSegmentNames(bySegment)
const dashboardsSegment = computed(() => (props.dashboardView.segment
  ? t('dashboard.form.dashboardsValue', { value: isolated(filterValue('segment', props.dashboardView.segment)) })
  : t('dashboard.form.dashboardsNone')))
const hasView = computed(() => countBy.value || range.value || textFilters.value.length > 0 || unknown.value)

function setOverride<K extends keyof DashboardLens>(key: K, value: DashboardLens[K] | undefined) {
  const next = { ...props.overrides }
  if (value === undefined || value === '' || value === null) delete next[key]
  else next[key] = value
  emit('update:overrides', next)
}

function onOverrideSelect(key: 'countBy' | 'range' | 'includeUnknownDevice', raw: string) {
  if (raw === '') return setOverride(key, undefined)
  if (key === 'includeUnknownDevice') return setOverride(key, raw === 'show')
  if (key === 'countBy') return setOverride(key, raw as CountBy)
  setOverride(key, raw)
}
</script>

<template>
  <div class="flex flex-col gap-5">
    <!-- General -->
    <fieldset class="flex flex-col gap-3">
      <legend class="mb-2 text-xs font-semibold tracking-wide text-[var(--c-text-muted)] uppercase">{{ t('dashboard.form.sections.general') }}</legend>
      <TextField
        :model-value="title"
        :label="t('dashboard.form.title')"
        :hint="t('dashboard.form.titleHint', { name: definition.name })"
        :placeholder="definition.name"
        autofocus
        :error="tooLong(title, CONTRACT.limits.titleMaxLength)"
        @update:model-value="emit('update:title', $event)"
      />
      <TextField
        :model-value="subtitle"
        :label="t('dashboard.form.subtitle')"
        :optional-note="t('dashboard.form.optional')"
        :error="tooLong(subtitle, CONTRACT.limits.subtitleMaxLength)"
        @update:model-value="emit('update:subtitle', $event)"
      />
    </fieldset>

    <template v-for="section in (['data', 'display', 'advanced'] as const)" :key="section">
      <fieldset v-if="rows[section].length || (section === 'data' && (hasView || definition.settings))" class="flex flex-col gap-3">
        <legend class="mb-2 text-xs font-semibold tracking-wide text-[var(--c-text-muted)] uppercase">{{ t(`dashboard.form.sections.${section}`) }}</legend>

        <div v-for="row in rows[section]" :key="row.name" class="group/row flex flex-col gap-1.5">
          <!-- enum: a segmented control for up to five choices, otherwise a list -->
          <template v-if="row.field.kind === 'enum'">
            <span :id="`${formId}-${row.name}`" class="text-xs font-medium text-[var(--c-text-secondary)]">{{ widgetWords.label(row.presentation.label) }}</span>
            <SegmentedControl
              v-if="options(row).length <= 5"
              :model-value="String(config[row.name] ?? '')"
              :options="options(row)"
              :label="widgetWords.label(row.presentation.label)"
              @update:model-value="set(row.name, $event)"
            />
            <Select
              v-else
              :aria-labelledby="`${formId}-${row.name}`"
              :model-value="config[row.name] as string"
              @update:model-value="set(row.name, $event)"
            >
              <option v-for="o in options(row)" :key="o.value" :value="o.value">{{ o.label }}</option>
            </Select>
          </template>

          <!-- enumList: checkboxes -->
          <template v-else-if="row.field.kind === 'enumList'">
            <fieldset class="flex flex-col gap-1">
              <legend class="text-xs font-medium text-[var(--c-text-secondary)]">{{ widgetWords.label(row.presentation.label) }}</legend>
              <div class="flex flex-wrap gap-x-4 gap-y-1">
                <Checkbox
                  v-for="o in options(row)"
                  :key="o.value"
                  :model-value="Array.isArray(config[row.name]) && (config[row.name] as string[]).includes(o.value)"
                  @change="toggleListValue(row, o.value, ($event.target as HTMLInputElement).checked)"
                  :label="o.label"
                />
              </div>
            </fieldset>
          </template>

          <!-- int -->
          <template v-else-if="row.field.kind === 'int'">
            <Field :label="widgetWords.label(row.presentation.label)" :control-id="`${formId}-${row.name}`">
              <FieldInput
                :id="`${formId}-${row.name}`"
                type="number"
                inputmode="numeric"
                :min="row.field.min"
                :max="row.field.max"
                step="1"
                :model-value="(config[row.name] as number | undefined) ?? ''"
                :aria-invalid="!!errorFor(row.name)"
                :placeholder="row.field.nullable ? t('dashboard.form.notSet') : undefined"
                @input="onInt(row, ($event.target as HTMLInputElement).value)"
                class="tabular max-w-32"
              />
            </Field>
          </template>

          <!-- bool -->
          <Toggle
            v-else-if="row.field.kind === 'bool'"
            :model-value="config[row.name] === true"
            :label="widgetWords.label(row.presentation.label)"
            @update:model-value="set(row.name, $event)"
          />

          <!-- string -->
          <TextField
            v-else-if="row.field.kind === 'number'"
            :model-value="numberValue(row.name)"
            :label="widgetWords.label(row.presentation.label)"
            :placeholder="row.field.nullable ? t('dashboard.form.notSet') : undefined"
            :hint="typeof config[row.name] === 'number' && (config[row.name] as number) >= 10_000 ? formatFull(config[row.name] as number) : undefined"
            :error="errorFor(row.name)"
            latin
            inputmode="decimal"
            @update:model-value="onNumber(row.name, $event)"
          />

          <Field v-else-if="row.field.kind === 'string' && row.presentation.rows" v-slot="{ control }"
            :label="widgetWords.label(row.presentation.label)" :error="errorFor(row.name)">
            <FieldInput v-bind="control" :rows="row.presentation.rows" :maxlength="row.field.maxLength" dir="auto"
              :model-value="String(config[row.name] ?? '')" @update:model-value="set(row.name, $event)" />
          </Field>

          <TextField
            v-else-if="row.field.kind === 'string'"
            :model-value="String(config[row.name] ?? '')"
            :label="widgetWords.label(row.presentation.label)"
            :error="errorFor(row.name)"
            @update:model-value="set(row.name, $event)"
          />

          <!-- stringList: one line, comma-separated -->
          <TextField
            v-else-if="row.field.kind === 'stringList'"
            :model-value="listValue(row.name)"
            :label="widgetWords.label(row.presentation.label)"
            :placeholder="t('dashboard.form.all')"
            :error="errorFor(row.name)"
            @update:model-value="onList(row.name, $event)"
          />

          <!-- date -->
          <template v-else-if="row.field.kind === 'date'">
            <Field :label="widgetWords.label(row.presentation.label)" :control-id="`${formId}-${row.name}`">
              <DateInput
                :id="`${formId}-${row.name}`"
                class="max-w-44"
                :model-value="String(config[row.name] ?? '')"
                @update:model-value="set(row.name, $event || null)"
              />
            </Field>
          </template>

          <!-- range -->
          <template v-else-if="row.field.kind === 'range'">
            <Field :label="widgetWords.label(row.presentation.label)" :control-id="`${formId}-${row.name}`">
              <Select
                :id="`${formId}-${row.name}`"
                :model-value="config[row.name] as string"
                @update:model-value="set(row.name, $event)"
              >
                <option v-for="r in CONTRACT.lens.ranges" :key="r" :value="r">{{ rangeLabel(r) }}</option>
              </Select>
            </Field>
          </template>

          <p v-if="row.presentation.help" class="text-2xs text-[var(--c-text-muted)]">{{ widgetWords.help(row.presentation.help) }}</p>
          <!-- Quiet while a date field says what is wrong with the date itself: its line stands here. -->
          <p v-if="errorFor(row.name) && row.field.kind !== 'string' && row.field.kind !== 'stringList'" class="text-xs text-[var(--c-danger-text)] group-has-[[data-problem]]/row:invisible" role="alert">
            {{ errorFor(row.name) }}
          </p>
        </div>

        <!-- The widget's own form, for what the generic one cannot draw -->
        <component
          :is="definition.settings"
          v-if="section === 'data' && definition.settings"
          :config="config"
          :instance="instance"
          :spec="spec"
          @update:config="emit('update:config', $event)"
        />

        <!-- The view this widget sets for itself -->
        <div v-if="section === 'data' && hasView" class="flex flex-col gap-2 rounded-[var(--radius-md)] border px-3 py-2.5">
          <p class="text-xs font-medium text-[var(--c-text-secondary)]">{{ t('dashboard.form.view') }}</p>
          <p class="text-2xs text-[var(--c-text-muted)]">{{ t('dashboard.form.viewNote') }}</p>

          <Field v-if="countBy" :label="t('dashboard.form.countBy')" v-slot="{ control }">
            <Select v-bind="control"
              :model-value="overrides.countBy ?? ''"
              @update:model-value="onOverrideSelect('countBy', $event)"
            >
              <option value="">{{ t('dashboard.form.dashboardsValue', { value: t(`dashboard.form.units.${dashboardView.countBy ?? DEFAULT_COUNT_BY}`) }) }}</option>
              <option v-for="m in spec.measures" :key="m" :value="m">{{ t(`dashboard.form.units.${m}`) }}</option>
            </Select>
          </Field>

          <Field v-if="range" :label="t('dashboard.lens.range')" v-slot="{ control }">
            <Select v-bind="control"
              :model-value="overrides.range ?? ''"
              @update:model-value="onOverrideSelect('range', $event)"
            >
              <option value="">{{ t('dashboard.form.dashboardsValue', { value: rangeLabel(dashboardView.range) }) }}</option>
              <option v-for="r in CONTRACT.lens.ranges" :key="r" :value="r">{{ rangeLabel(r) }}</option>
            </Select>
          </Field>

          <Field v-if="unknown" :label="t('dashboard.form.unknownDevices')" v-slot="{ control }">
            <Select v-bind="control"
              :model-value="overrides.includeUnknownDevice === undefined ? '' : overrides.includeUnknownDevice ? 'show' : 'hide'"
              @update:model-value="onOverrideSelect('includeUnknownDevice', $event)"
            >
              <option value="">{{ t('dashboard.form.dashboards') }}</option>
              <option value="show">{{ t('dashboard.form.showUnknown') }}</option>
              <option value="hide">{{ t('dashboard.form.hideUnknown') }}</option>
            </Select>
          </Field>

          <Field v-if="bySegment" :label="t('dashboard.lens.filters.segment')" v-slot="{ control }">
            <Select v-bind="control" :model-value="overrides.segment ?? ''" @update:model-value="setOverride('segment', $event || undefined)">
              <option value="">{{ dashboardsSegment }}</option>
              <option v-for="one in segments.data.value ?? []" :key="one.id" :value="String(one.id)">{{ one.name }}</option>
            </Select>
          </Field>

          <TextField
            v-for="key in textFilters"
            :key="key"
            :model-value="overrides[key] ?? ''"
            :label="t(`dashboard.form.filters.${key}`)"
            :placeholder="dashboardView[key] ? t('dashboard.form.dashboardsValue', { value: isolated(bucketLabel(dashboardView[key] ?? '')) }) : t('dashboard.form.dashboardsNone')"
            :hint="key === 'tac' ? t('dashboard.form.tacHint') : undefined"
            :error="errorFor(`overrides.${key}`)"
            @update:model-value="setOverride(key, $event.trim() || undefined)"
          />
        </div>
      </fieldset>
    </template>
  </div>
</template>
