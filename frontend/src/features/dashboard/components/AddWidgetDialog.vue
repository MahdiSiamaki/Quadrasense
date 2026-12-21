<script setup lang="ts">
import Field from '@/design-system/Field.vue'
import Search from '@/design-system/Search.vue'
import Select from '@/design-system/Select.vue'
/**
 * Add widget, and Configure: one dialog, two steps (ADR-016 §6).
 *
 * Select: groups first with their counts, the catalogue in the middle, searched locally on every
 * keystroke (name, description, group, tags, aliases - "SIM swap" finds the SIM-change widgets, and
 * a name or a group is found in either language), and last what the selected widget is: its unit,
 * its permissions, its time scope, which filters it honours. Nothing on this step queries data; a widget the person may not use
 * cannot be chosen and says why.
 *
 * Configure: the form beside a live preview that is the widget itself - the same component and the
 * same data hooks the dashboard uses, not a look-alike. A display change redraws at once; a data
 * change is applied after half a second and only when valid, and a superseded request is cancelled
 * (TanStack Query aborts a query nobody observes any more). Risk lists and Explorer queries preview
 * their structure at once and run only on the preview's own Run button.
 *
 * Back keeps what was typed. Closing a changed form asks first, inside the dialog - no dialog on top
 * of a dialog. Enter in the search field never moves on, and an invalid form never adds.
 */
import { computed, nextTick, onBeforeUnmount, provide, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '@/design-system/Button.vue'
import Modal from '@/design-system/Modal.vue'
import SegmentedControl from '@/design-system/SegmentedControl.vue'
import { useAuth } from '@/features/auth/useAuth'
import { formatFull } from '@/lib/format'
import { matchesSearch } from '@/lib/search'
import { catalogEntries, catalogGroups, getWidget, type CatalogEntry } from '../registry'
import { CONTRACT, requiredPermissions, typeSpec } from '../registry/contract'
import { cardTitle, groupName, listed, standardTitle, storedTitle } from '../registry/words'
import { normalizeConfig, validateConfig, validateLens } from '../registry/validate'
import { effectiveLens, supportsCountBy, supportsRange } from '../composables/lens'
import { FIT_CONTENT, neededBoxHeight } from '../composables/fitContent'
import { cloneConfig, type DashboardLens, type WidgetConfig, type WidgetInstance } from '../types/definition'
import type { WidgetGroupId } from '../registry/contract'
import ConfigForm from './ConfigForm.vue'
import WidgetFrame from './WidgetFrame.vue'
import WidgetErrorBoundary from './WidgetErrorBoundary.vue'
import WidgetAbout from './WidgetAbout.vue'
import WidgetIcon from './WidgetIcon.vue'

export interface WizardResult {
  /** Set when an existing widget was configured. */
  id?: string
  type: string
  config: WidgetConfig
  title: string | null
  subtitle: string | null
  overrides: DashboardLens
}

const props = defineProps<{
  open: boolean
  /** The widget being configured; null to add a new one. */
  widget: WidgetInstance | null
  defaults: DashboardLens
  urlLens: DashboardLens
  widgetCount: number
  maxWidgets: number
}>()

const emit = defineEmits<{ close: []; done: [result: WizardResult] }>()

const { t } = useI18n()
const { can } = useAuth()

type Step = 'select' | 'configure'
const step = ref<Step>('select')
const group = ref<WidgetGroupId | 'all'>('all')
const query = ref('')
const selectedKey = ref<string | null>(null)

const form = ref<{ type: string; config: WidgetConfig; title: string; subtitle: string; overrides: DashboardLens } | null>(null)
/**
 * The catalogue entry the form was made from. Back, then Continue on the same entry, keeps what was
 * typed; another entry - a different preset of the same type included - starts from its own settings.
 */
const formKey = ref<string | null>(null)
const initial = ref('')
const confirmingClose = ref(false)
const keepEditing = ref<InstanceType<typeof Button> | null>(null)
const cancelButton = ref<InstanceType<typeof Button> | null>(null)

/** Back from the confirmation to the form, with focus where it was: on Cancel. */
function keepEditingSettings() {
  confirmingClose.value = false
  void nextTick(() => (cancelButton.value?.$el as HTMLElement | undefined)?.focus())
}
const mobileTab = ref<'settings' | 'preview'>('settings')

const entries = catalogEntries()

/**
 * The config a new widget starts from. For a type whose permissions follow a config value - a lookup
 * box's target - the plain type starts on a value the person may use, so someone who may search IMSIs
 * but not subscribers can still add one. A preset keeps what it chose: its value is its meaning.
 */
function startingConfig(entry: Pick<CatalogEntry, 'type' | 'config' | 'presetKey'>): WidgetConfig {
  const byConfig = typeSpec(entry.type)?.permissionsByConfig
  if (!byConfig || entry.presetKey !== null) return entry.config
  const current = String(entry.config[byConfig.field] ?? '')
  if ((byConfig.map[current] ?? []).every((p) => can(p))) return entry.config
  const allowed = Object.keys(byConfig.map).find((value) => byConfig.map[value]!.every((p) => can(p)))
  return allowed === undefined ? entry.config : { ...entry.config, [byConfig.field]: allowed }
}

function missingFor(entry: Pick<CatalogEntry, 'type' | 'config' | 'presetKey'>) {
  return requiredPermissions(entry.type, startingConfig(entry)).filter((p) => !can(p))
}

watch(
  () => props.open,
  async (open) => {
    if (!open) return
    confirmingClose.value = false
    mobileTab.value = 'settings'
    query.value = ''
    group.value = 'all'
    if (props.widget) {
      const w = props.widget
      form.value = {
        type: w.type,
        config: normalizeConfig(w.type, w.config),
        title: w.title ? standardTitle(w.title) : '',
        subtitle: w.subtitle ?? '',
        overrides: { ...(w.overrides ?? {}) },
      }
      selectedKey.value = w.type
      formKey.value = null
      step.value = 'configure'
    } else {
      form.value = null
      selectedKey.value = null
      formKey.value = null
      step.value = 'select'
    }
    initial.value = JSON.stringify(form.value)
    resetPreview()
    await nextTick()
    if (step.value === 'select') searchInput.value?.focus()
    else focusFirstField()
  },
)

// ------------------------------------------------------------------- select

const searchInput = ref<InstanceType<typeof Search> | null>(null)

const searched = computed(() => entries.filter((e) => matchesSearch(query.value, e.searchText)))
const visible = computed(() => searched.value.filter((e) => group.value === 'all' || e.group === group.value))
const groups = computed(() => catalogGroups(searched.value))
const selected = computed(() => entries.find((e) => e.key === selectedKey.value) ?? null)
const selectedDefinition = computed(() => (selected.value ? getWidget(selected.value.type) : undefined))
const selectedMissing = computed(() => (selected.value ? missingFor(selected.value) : []))
const selectedNeeds = computed(() => (selected.value ? requiredPermissions(selected.value.type, startingConfig(selected.value)) : []))
const full = computed(() => !props.widget && props.widgetCount >= props.maxWidgets)

function select(entry: CatalogEntry) {
  selectedKey.value = entry.key
}

function describeFilters(type: string): string {
  const spec = typeSpec(type)
  if (!spec) return ''
  const says = (what: string) => t(`dashboard.catalogue.filters.${what}`)
  const parts = [says(spec.filters.some((f) => f !== 'includeUnknownDevice') ? 'honours' : 'networkWide')]
  if (supportsCountBy(spec)) parts.push(says('countBy'))
  if (supportsRange(spec)) parts.push(says('range'))
  // A fixed window is each rule's on a risk card, and the query's own days on an Explorer card.
  else if (spec.time === 'fixedWindow') parts.push(says(type.startsWith('risk.') ? 'fixedWindow' : 'queryDays'))
  else if (spec.time === 'current') parts.push(says('current'))
  if (spec.execution === 'explicit') parts.push(says('explicit'))
  return parts.join(' ')
}

function goConfigure() {
  const entry = selected.value
  if (!entry || selectedMissing.value.length || full.value) return
  if (form.value === null || formKey.value !== entry.key) {
    form.value = {
      type: entry.type,
      config: normalizeConfig(entry.type, structuredClone(startingConfig(entry))),
      title: entry.title ? standardTitle(entry.title) : '',
      subtitle: '',
      overrides: {},
    }
    formKey.value = entry.key
    initial.value = JSON.stringify({ type: entry.type })
    resetPreview()
  }
  step.value = 'configure'
  mobileTab.value = 'settings'
  void nextTick(focusFirstField)
}

// ---------------------------------------------------------------- configure

const configColumn = ref<HTMLElement | null>(null)

function focusFirstField() {
  configColumn.value?.querySelector<HTMLElement>('input, select, textarea')?.focus()
}

const definition = computed(() => (form.value ? getWidget(form.value.type) : undefined))
const errors = computed(() => (form.value ? validateConfig(form.value.type, form.value.config) : []))
/** The view this widget sets for itself, checked as Save checks it: a TAC is eight digits, a filter at most 120 characters. */
const overrideErrors = computed(() => (form.value ? validateLens(form.value.overrides, 'overrides', form.value.type) : []))
const titleTooLong = computed(() => (form.value?.title.length ?? 0) > CONTRACT.limits.titleMaxLength || (form.value?.subtitle.length ?? 0) > CONTRACT.limits.subtitleMaxLength)
const semanticErrors = computed(() => (form.value && definition.value?.validate ? definition.value.validate(form.value.config) : []))
const allErrors = computed(() => [...errors.value, ...overrideErrors.value, ...semanticErrors.value])
const valid = computed(() => !!form.value && allErrors.value.length === 0 && !titleTooLong.value)
const dirty = computed(() => JSON.stringify(form.value) !== initial.value)

/** Fields whose change only redraws; everything else is data and waits for the debounce. */
const visualFields = computed(() => {
  const d = definition.value
  if (!d) return new Set<string>()
  return new Set(Object.entries(d.fields).filter(([, p]) => p?.visual).map(([name]) => name))
})

function dataPart(config: WidgetConfig) {
  return Object.fromEntries(Object.entries(config).filter(([k]) => !visualFields.value.has(k)))
}

/** The data settings the preview runs with: valid ones, half a second after the last change. */
const appliedData = ref<WidgetConfig>({})
const appliedOverrides = ref<DashboardLens>({})
let debounce: ReturnType<typeof setTimeout> | null = null

function applyNow(): boolean {
  if (!form.value || errors.value.length || overrideErrors.value.length) return false
  appliedData.value = cloneConfig(dataPart(form.value.config))
  appliedOverrides.value = { ...form.value.overrides }
  return true
}

/**
 * A new form's preview starts from that form's settings at once. Waiting for the debounce showed the
 * last form's data settings on the new widget for half a second - another type's metric included.
 */
function resetPreview() {
  if (debounce) clearTimeout(debounce)
  debounce = null
  if (!applyNow()) {
    appliedData.value = {}
    appliedOverrides.value = {}
  }
}

// Later edits to the same form wait for a pause in typing.
watch(
  () => (form.value ? JSON.stringify([dataPart(form.value.config), form.value.overrides]) : ''),
  () => {
    if (!form.value) return
    if (debounce) clearTimeout(debounce)
    debounce = setTimeout(applyNow, 500)
  },
)

const previewInstance = computed<WidgetInstance | null>(() => {
  const f = form.value
  const spec = f && typeSpec(f.type)
  if (!f || !spec) return null
  const visual = Object.fromEntries(Object.entries(f.config).filter(([k]) => visualFields.value.has(k)))
  return {
    id: props.widget?.id ?? 'w_preview00',
    type: f.type,
    configVersion: spec.configVersion,
    title: storedTitle(f.title) || null,
    subtitle: f.subtitle.trim() || null,
    config: { ...f.config, ...appliedData.value, ...visual },
    overrides: appliedOverrides.value,
    layout: { x: 0, y: 0, w: spec.size.w, h: spec.size.h },
  }
})

const previewLens = computed(() => {
  const spec = form.value && typeSpec(form.value.type)
  return spec ? effectiveLens(spec, props.defaults, props.urlLens, appliedOverrides.value) : {}
})

const previewHeight = computed(() => {
  const spec = form.value && typeSpec(form.value.type)
  return `${Math.min(30, Math.max(12, (spec?.size.h ?? 6) * 2.5))}rem`
})

/**
 * The preview is as tall as its card would be on the grid: the height above, which stands for a new
 * card's own, or what the content needs if that is more, by the grid's measure. At the height above
 * alone, 10 of the 51 previews drew text over other text, in English and in Persian alike - ten ranked
 * bars over the note under them among them (2026-12-20). A chart is measured as a plot, as WidgetHost draws it.
 */
const previewPlot = computed(() => definition.value?.growth === 'chart' && previewInstance.value?.config.display !== 'table')
const previewBox = ref<HTMLElement | null>(null)
const previewNeeds = ref(0)
let previewContent: HTMLElement | null = null
let previewFrame = 0
function refitPreview() {
  previewFrame = 0
  const content = previewContent
  const box = previewBox.value
  // A skeleton says nothing about what the content will need.
  if (!content || !box?.clientHeight || content.querySelector('[aria-busy="true"]')) return
  previewNeeds.value = Math.ceil(neededBoxHeight(content, box))
}
// Sizing the box from its own resize callback would resize it again in the same delivery.
function schedulePreviewFit() {
  if (!previewFrame) previewFrame = requestAnimationFrame(refitPreview)
}
const previewResize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedulePreviewFit)
const previewState = typeof MutationObserver === 'undefined' ? null : new MutationObserver(schedulePreviewFit)
provide(FIT_CONTENT, {
  observe(content) {
    previewContent = content
    previewResize?.observe(content)
    if (content.parentElement) previewResize?.observe(content.parentElement)
    previewState?.observe(content, {
      subtree: true, childList: true, characterData: true, attributes: true,
      attributeFilter: ['aria-busy', 'data-list-min', 'open'],
    })
    schedulePreviewFit()
  },
  unobserve(content) {
    if (previewContent === content) previewContent = null
    previewResize?.unobserve(content)
    if (content.parentElement) previewResize?.unobserve(content.parentElement)
    previewState?.disconnect()
  },
})
watch(() => form.value?.type, () => {
  previewNeeds.value = 0
})
onBeforeUnmount(() => {
  previewResize?.disconnect()
  previewState?.disconnect()
  cancelAnimationFrame(previewFrame)
})

const dashboardView = computed(() => ({ ...props.defaults, ...props.urlLens }))

function finish() {
  if (!form.value || !valid.value) return
  emit('done', {
    id: props.widget?.id,
    type: form.value.type,
    config: normalizeConfig(form.value.type, form.value.config),
    title: storedTitle(form.value.title) || null,
    subtitle: form.value.subtitle.trim() || null,
    overrides: form.value.overrides,
  })
}

function onSubmit() {
  if (step.value === 'select') goConfigure()
  else finish()
}

function back() {
  step.value = 'select'
  void nextTick(() => searchInput.value?.focus())
}

function requestClose() {
  if (dirty.value && form.value && !confirmingClose.value) {
    confirmingClose.value = true
    // The Cancel that asked is gone from the footer now, and autofocus does nothing in a dialog that is
    // already open: focus moves to the safe answer by hand, and the question is announced.
    void nextTick(() => (keepEditing.value?.$el as HTMLElement | undefined)?.focus())
    return
  }
  confirmingClose.value = false
  emit('close')
}

/** The dialog's heading: what is being configured, or what is being added. */
const heading = computed(() => {
  if (props.widget) return t('dashboard.catalogue.configure', { name: cardTitle(props.widget) })
  return step.value === 'select' ? t('dashboard.catalogue.title') : t('dashboard.catalogue.titleOf', { name: definition.value?.name ?? '' })
})

/** Which group the list shows, and how many widgets it holds. */
const shownCount = computed(() =>
  t(
    'dashboard.catalogue.count',
    { group: group.value === 'all' ? t('dashboard.catalogue.all') : groupName(group.value), n: formatFull(visible.value.length) },
    visible.value.length,
  ),
)

const noMatch = computed(() =>
  group.value === 'all'
    ? t('dashboard.catalogue.noMatch', { query: query.value })
    : t('dashboard.catalogue.noMatchIn', { query: query.value, group: groupName(group.value) }),
)
</script>

<template>
  <Modal
    :open="open"
    size="xl"
    fill
    :title="heading"
    :description="step === 'select' ? t('dashboard.catalogue.selectNote') : t('dashboard.catalogue.configureNote')"
    @close="requestClose"
    @submit="onSubmit"
  >
    <!-- ---------------------------------------------------------- select -->
    <div v-if="step === 'select'" class="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[12rem_minmax(0,1fr)] lg:grid-cols-[12rem_minmax(0,1fr)_20rem]">
      <nav :aria-label="t('dashboard.catalogue.groups')" class="hidden min-h-0 overflow-y-auto border-e p-2 md:block">
        <button
          type="button"
          class="flex w-full items-center justify-between rounded-[var(--radius-md)] px-2 py-1.5 text-start text-sm hover:bg-[var(--c-surface-hover)]"
          :class="group === 'all' ? 'bg-[var(--c-accent-subtle)] font-medium' : ''"
          :aria-current="group === 'all' ? 'true' : undefined"
          @click="group = 'all'"
        >
          <span>{{ t('dashboard.catalogue.all') }}</span><span class="text-2xs tabular text-[var(--c-text-muted)]">{{ formatFull(searched.length) }}</span>
        </button>
        <button
          v-for="g in groups"
          :key="g.id"
          type="button"
          class="mt-0.5 flex w-full items-center justify-between gap-2 rounded-[var(--radius-md)] px-2 py-1.5 text-start text-sm hover:bg-[var(--c-surface-hover)]"
          :class="group === g.id ? 'bg-[var(--c-accent-subtle)] font-medium' : ''"
          :aria-current="group === g.id ? 'true' : undefined"
          @click="group = g.id"
        >
          <span>{{ g.name }}</span><span class="text-2xs tabular text-[var(--c-text-muted)]">{{ formatFull(g.count) }}</span>
        </button>
      </nav>

      <div class="flex min-h-0 flex-col">
        <div class="flex flex-col gap-2 border-b p-3">
          <Field :label="t('dashboard.catalogue.search')" control-id="widget-catalog-search" hide-label>
            <Search
              id="widget-catalog-search"
              ref="searchInput"
              v-model="query"
              :placeholder="t('dashboard.catalogue.searchHint')"
              :dir="query ? 'auto' : undefined"
              @keydown.enter.prevent
            />
          </Field>
          <Select
            :model-value="group"
            :aria-label="t('dashboard.catalogue.group')"
            @update:model-value="group = $event as WidgetGroupId | 'all'"
            outer-class="md:hidden"
          >
            <option value="all">{{ t('dashboard.catalogue.option', { group: t('dashboard.catalogue.all'), n: formatFull(searched.length) }) }}</option>
            <option v-for="g in groups" :key="g.id" :value="g.id">{{ t('dashboard.catalogue.option', { group: g.name, n: formatFull(g.count) }) }}</option>
          </Select>
          <p class="text-2xs text-[var(--c-text-muted)]" aria-live="polite">
            {{ shownCount }}
          </p>
        </div>

        <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
          <ul v-if="visible.length" class="grid grid-cols-1 gap-2 sm:grid-cols-2" :aria-label="t('dashboard.catalogue.list')">
            <li v-for="entry in visible" :key="entry.key">
              <button
                type="button"
                class="flex h-full w-full items-start gap-2.5 rounded-[var(--radius-md)] border px-3 py-2.5 text-start hover:bg-[var(--c-surface-hover)] disabled:cursor-not-allowed"
                :class="selectedKey === entry.key ? 'border-[var(--c-accent)] bg-[var(--c-accent-subtle)]' : ''"
                :aria-pressed="selectedKey === entry.key"
                @click="select(entry)"
                @dblclick="() => { select(entry); goConfigure() }"
              >
                <WidgetIcon :name="entry.icon" class="mt-0.5 text-[var(--c-text-secondary)]" />
                <span class="min-w-0 flex-1">
                  <span class="block text-sm font-medium">{{ entry.name }}</span>
                  <!--
                    Two lines on every card; the whole text is in the panel beside the list. No
                    `block` here: it also sets display, comes later in the stylesheet, and switched
                    the clamp off - the KPI cards printed their full definitions (2026-10-20).
                  -->
                  <span class="mt-0.5 line-clamp-2 text-xs text-[var(--c-text-muted)]">{{ entry.description }}</span>
                  <span v-if="missingFor(entry).length" class="mt-1 block text-2xs text-[var(--c-warning-text)]">
                    {{ t('dashboard.page.needs', { permissions: listed(missingFor(entry)) }) }}
                  </span>
                </span>
              </button>
            </li>
          </ul>
          <div v-else class="flex flex-col items-center gap-2 py-10 text-center text-sm">
            <p>{{ noMatch }}</p>
            <div class="flex gap-2">
              <Button v-if="query" size="sm" @click="query = ''">{{ t('actions.clearSearch') }}</Button>
              <Button v-if="group !== 'all'" size="sm" variant="ghost" @click="group = 'all'">{{ t('dashboard.catalogue.searchAll') }}</Button>
            </div>
          </div>
        </div>
        <!-- Below 1024 px the side panel is not drawn; the same details are a disclosure here. -->
        <details v-if="selected && selectedDefinition" class="shrink-0 border-t px-3 py-2 lg:hidden">
          <summary class="cursor-pointer text-xs font-medium text-[var(--c-text-secondary)]">{{ t('dashboard.catalogue.aboutName', { name: selected.name }) }}</summary>
          <p class="mt-2 text-xs text-[var(--c-text-secondary)]">{{ selected.description }}</p>
          <WidgetAbout
            class="mt-2 max-h-[40dvh] overflow-y-auto"
            :definition="selectedDefinition"
            :filters="describeFilters(selected.type)"
            :needs="selectedNeeds"
            :missing="selectedMissing"
          />
        </details>
      </div>

      <aside class="hidden min-h-0 overflow-y-auto border-s p-4 lg:block" :aria-label="t('dashboard.catalogue.aboutSelected')">
        <template v-if="selected && selectedDefinition">
          <div class="flex items-center gap-2">
            <WidgetIcon :name="selected.icon" />
            <h3 class="text-sm font-semibold">{{ selected.name }}</h3>
          </div>
          <p class="mt-1 text-xs text-[var(--c-text-secondary)]">{{ selected.description }}</p>
          <WidgetAbout
            class="mt-3"
            :definition="selectedDefinition"
            :filters="describeFilters(selected.type)"
            :needs="selectedNeeds"
            :missing="selectedMissing"
          />
        </template>
        <p v-else class="text-xs text-[var(--c-text-muted)]">{{ t('dashboard.catalogue.selectOne') }}</p>
      </aside>
    </div>

    <!-- ------------------------------------------------------- configure -->
    <div v-else-if="form && definition" class="flex min-h-0 flex-1 flex-col">
      <div class="border-b px-3 py-2 lg:hidden">
        <SegmentedControl
          v-model="mobileTab"
          :options="[{ value: 'settings', label: t('dashboard.catalogue.settings') }, { value: 'preview', label: t('dashboard.catalogue.preview') }]"
          :label="t('dashboard.catalogue.show')"
        />
      </div>
      <div class="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div
          ref="configColumn"
          class="min-h-0 overflow-y-auto overscroll-contain p-4"
          :class="mobileTab === 'settings' ? '' : 'max-lg:hidden'"
        >
          <ConfigForm
            v-model:config="form.config"
            v-model:title="form.title"
            v-model:subtitle="form.subtitle"
            v-model:overrides="form.overrides"
            :definition="definition"
            :dashboard-view="dashboardView"
            :errors="allErrors"
            :instance="previewInstance!"
          />
        </div>
        <section
          class="min-h-0 overflow-y-auto border-s bg-[var(--c-surface-sunken)] p-4"
          :class="mobileTab === 'preview' ? '' : 'max-lg:hidden'"
          :aria-label="t('dashboard.catalogue.preview')"
        >
          <div class="lg:sticky lg:top-0">
            <p class="mb-2 text-2xs font-semibold tracking-wide text-[var(--c-text-muted)] uppercase">{{ t('dashboard.catalogue.preview') }}</p>
            <div
              v-if="previewInstance"
              ref="previewBox"
  class="preview"
              :style="{ height: previewHeight, minHeight: `${previewNeeds}px` }"
            >
              <WidgetFrame
                :title="cardTitle(previewInstance)"
                :subtitle="previewInstance.subtitle"
                :chrome="definition.chrome ?? 'card'"
                fit
                :plot="previewPlot"
              >
                <WidgetErrorBoundary>
                  <component
                    :is="definition.component"
                    :instance="previewInstance"
                    :lens="previewLens"
                    mode="preview"
                    :snapshot="null"
                    :active="open && step === 'configure'"
                  />
                </WidgetErrorBoundary>
              </WidgetFrame>
            </div>
            <p v-if="errors.length || overrideErrors.length" class="mt-2 text-xs text-[var(--c-warning-text)]">
              {{ t('dashboard.catalogue.previewOld') }}
            </p>
          </div>
        </section>
      </div>
    </div>

    <template #actions>
      <template v-if="confirmingClose">
        <span id="add-widget-discard" class="me-auto text-sm" role="alert">{{ t('dashboard.catalogue.discard') }}</span>
        <Button ref="keepEditing" variant="ghost" aria-describedby="add-widget-discard" @click="keepEditingSettings">{{ t('actions.keepEditing') }}</Button>
        <Button variant="danger" @click="requestClose">{{ t('actions.discard') }}</Button>
      </template>
      <template v-else-if="step === 'select'">
        <span v-if="full" class="me-auto text-xs text-[var(--c-warning-text)]">{{ t('dashboard.catalogue.full', { n: formatFull(maxWidgets) }) }}</span>
        <Button variant="ghost" @click="requestClose">{{ t('actions.cancel') }}</Button>
        <Button type="submit" variant="primary" :disabled="!selected || selectedMissing.length > 0 || full">{{ t('actions.continue') }}</Button>
      </template>
      <template v-else>
        <Button v-if="!widget" variant="ghost" class="me-auto" @click="back">{{ t('actions.back') }}</Button>
        <span v-if="!valid" class="me-auto text-xs text-[var(--c-text-muted)]">{{ t('dashboard.catalogue.fix') }}</span>
        <Button ref="cancelButton" variant="ghost" @click="requestClose">{{ t('actions.cancel') }}</Button>
        <Button type="submit" variant="primary" :disabled="!valid">{{ widget ? t('actions.apply') : t('dashboard.catalogue.add') }}</Button>
      </template>
    </template>
  </Modal>
</template>

<style scoped>
/* While it loads, the skeleton fills the preview, as it did when the preview had a fixed height: at its
   own height it ran 6px past a short card (Model network age, 2026-12-20). The content is measured once it
   has arrived, never the skeleton. */
.preview :deep([data-fit-content]:has([aria-busy='true'])) {
  height: 100%;
}
</style>
