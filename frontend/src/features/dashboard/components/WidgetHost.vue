<script setup lang="ts">
import { listTab } from '../composables/riskLink'
import HelpTip from '@/design-system/HelpTip.vue'
import DateText from '@/design-system/DateText.vue'
import { I18nT } from 'vue-i18n'
import { formatFull } from '@/lib/format'
import { type RiskStatus } from '@/api/risk'
import { standaloneCard, CARD_STATUS } from '../composables/cardWarnings'
import WidgetList from './WidgetList.vue'
/**
 * One widget on a dashboard: whether it may be drawn at all, the lens it is computed with, what its
 * card says about that, and when its queries may run.
 *
 * Decided before anything mounts, so a widget the person may not use sends no request - a 403 is
 * audited, and a card that queries only to be refused teaches people to ignore errors:
 *  - a type this build does not know, or a config saved by a newer version, is a fallback card;
 *  - a permission the person lacks (dashboard access never grants data access) is a fallback card
 *    naming it.
 *
 * Queries wait until the card scrolls into view (`active`), and stay enabled once it has; exports
 * and previews are active at once.
 */
import { computed, onBeforeUnmount, onMounted, provide, shallowRef, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAuth } from '@/features/auth/useAuth'
import { getWidget, isList } from '../registry'
import { requiredPermissions, typeSpec } from '../registry/contract'
import { cardTitle, listed, typeDescription } from '../registry/words'
import { effectiveLens, rangeLabel, supportsRange } from '../composables/lens'
import type { DashboardLens, WidgetInstance } from '../types/definition'
import type { WidgetMode, WidgetSnapshotData } from '../types/widget'
import type { ActionMenuItem } from './ActionMenu.vue'
import WidgetFrame, { type FrameBadge } from './WidgetFrame.vue'
import WidgetErrorBoundary from './WidgetErrorBoundary.vue'
import NotesDialog from '@/features/notes/NotesDialog.vue'
import FigureAlertDialog from '@/features/notifications/FigureAlertDialog.vue'
import type { KpiMetric } from '../widgets/overview/kpiMetrics'
import { isArticle, widgetArticle } from '@/features/help/articles'

const props = withDefaults(
  defineProps<{
    widget: WidgetInstance
    /** The dashboard's saved defaults. */
    defaults: DashboardLens
    /** What the URL names. */
    urlLens: DashboardLens
    mode: WidgetMode
    snapshot?: WidgetSnapshotData | null
    /** Edit-menu context: whether this widget can move up or down in reading order. */
    canMoveUp?: boolean
    canMoveDown?: boolean
    /** Whether the 12-column grid is in use (resize presets need it). */
    wide?: boolean
    /** The dashboard holds as many widgets as it may: Duplicate is not offered. */
    full?: boolean
  }>(),
  { snapshot: null, canMoveUp: false, canMoveDown: false, wide: true, full: false },
)

const emit = defineEmits<{ action: [key: string] }>()

if (props.mode === 'export' || props.mode === 'preview') standaloneCard()
const status = shallowRef<RiskStatus>()
provide(CARD_STATUS, status)

const { can } = useAuth()
const { t, te } = useI18n()

const definition = computed(() => getWidget(props.widget.type))
const spec = computed(() => typeSpec(props.widget.type))

const missing = computed(() => requiredPermissions(props.widget.type, props.widget.config).filter((p) => !can(p)))

/** Why the widget cannot be drawn, or null when it can. */
const blocked = computed<string | null>(() => {
  if (!definition.value || !spec.value) return t('dashboard.card.unknownType')
  if (props.widget.configVersion > spec.value.configVersion) return t('dashboard.card.newer')
  if (props.widget.configVersion < spec.value.configVersion) return t('dashboard.card.older')
  if (missing.value.length) return t('dashboard.card.needs', { permissions: listed(missing.value) })
  return null
})

const lens = computed(() =>
  spec.value ? effectiveLens(spec.value, props.defaults, props.urlLens, props.widget.overrides ?? {}) : {},
)

/** The dashboard-level view: defaults with the URL on top. */
const view = computed<DashboardLens>(() => ({ ...props.defaults, ...props.urlLens }))

const badges = computed<FrameBadge[]>(() => {
  const s = spec.value
  if (!s) return []
  const list: FrameBadge[] = []
  const v = view.value
  const ignoresFilters =
    (['vendor', 'deviceType', 'operatingSystem', 'tac', 'segment'] as const).some((k) => v[k] && !s.filters.includes(k)) ||
    (v.includeUnknownDevice === false && !s.filters.includes('includeUnknownDevice'))
  if (ignoresFilters && props.widget.type !== 'tools.text') {
    list.push({ label: t('dashboard.card.networkWide'), description: t('dashboard.card.networkWideNote') })
  }
  // Risk cards count over each rule's own window. Operations cards show the system's state, not the data's days, so the
  // range does not concern them (the owner, 2026-12-19). What is left with a fixed window is an Explorer card: its query
  // sets its days. What changed writes its own two days on the card, and a text has none.
  const type = props.widget.type
  if (v.range && v.range !== 'all' && !supportsRange(s) && type !== 'change.whatChanged' && type !== 'tools.text' && !type.startsWith('risk.') && !type.startsWith('ops.')) {
    const words = s.time === 'fixedWindow' ? 'dashboard.card.queryDays' : 'dashboard.card.currentPopulation'
    list.push({ label: t(words), description: t(`${words}Note`, { range: rangeLabel(v.range) }) })
  }
  const overridden = Object.keys(props.widget.overrides ?? {})
  if (overridden.length) {
    list.push({
      label: t('dashboard.card.ownView'),
      description: t('dashboard.card.ownViewNote', { settings: listed(overridden.map(settingName)) }),
      tone: 'accent',
    })
  }
  return list
})

const rule = computed(() => status.value?.rules.find(r => r.rule === props.widget.config.rule))
const overviewDate = computed(() => props.widget.type === 'risk.overview' ? status.value?.run?.asOf : null)
const tip = computed(() => {
  const { type, config } = props.widget
  const key = 'dashboard.card.' + type.split('.')[1] + 'Tip'
  if (type === 'risk.deviceTypes' && rule.value?.family !== 'Sim') return typeDescription(type)
  if (type === 'risk.simChangeEvidence' && !config.showFlagged) return typeDescription(type)
  return type.startsWith('risk.') && te(key) ? t(key) : typeDescription(type)
})
const articleId = computed(() => widgetArticle(props.widget.type))
const title = computed(() => cardTitle(props.widget))

/** A view setting by name; one this build does not know, by its code. */
function settingName(key: string): string {
  const message = `dashboard.card.settings.${key}`
  return te(message) ? t(message) : key
}

const menu = computed<ActionMenuItem[]>(() => {
  if (props.mode === 'edit') {
    const items: ActionMenuItem[] = []
    if (!blocked.value || definition.value) items.push({ key: 'configure', label: t('dashboard.card.configure'), disabled: !!blocked.value })
    items.push({
      key: 'duplicate',
      label: t('actions.duplicate'),
      disabled: !!blocked.value || props.full,
      hint: props.full ? t('dashboard.card.full') : undefined,
    })
    items.push({ key: 'move:up', label: t('dashboard.card.moveUp'), disabled: !props.canMoveUp, separated: true })
    items.push({ key: 'move:down', label: t('dashboard.card.moveDown'), disabled: !props.canMoveDown })
    items.push({ key: 'move:start', label: t('dashboard.card.moveStart'), disabled: !props.canMoveUp })
    items.push({ key: 'move:end', label: t('dashboard.card.moveEnd'), disabled: !props.canMoveDown })
    const sizeHint = props.wide ? undefined : t('dashboard.card.wideOnly')
    items.push({ key: 'size:small', label: t('dashboard.card.sizeSmall'), disabled: !props.wide, hint: sizeHint, separated: true })
    items.push({ key: 'size:medium', label: t('dashboard.card.sizeMedium'), disabled: !props.wide })
    items.push({ key: 'size:large', label: t('dashboard.card.sizeLarge'), disabled: !props.wide })
    items.push({ key: 'size:full', label: t('dashboard.card.sizeFull'), disabled: !props.wide })
    items.push({ key: 'remove', label: t('actions.remove'), danger: true, separated: true })
    return items
  }
  if (props.mode === 'view' && !blocked.value && definition.value) {
    const items: ActionMenuItem[] = []
    const { type, config } = props.widget
    const route = type === 'risk.status' || type === 'risk.evidenceQuality' ? '/risk?tab=rules'
      : type === 'device.newModels' ? '/devices/new-models'
      : type === 'ops.recentImports' ? '/imports'
      : type === 'planning.classes' ? '/planning?tab=' + String(config.view)
      : type === 'planning.iot' ? '/planning?tab=iot'
      : type === 'planning.lifecycle' || type === 'planning.brands' ? '/planning?tab=lifecycle'
      : type === 'risk.list' && rule.value ? '/risk?tab=' + listTab(rule.value.list) + '&rule=' + encodeURIComponent(rule.value.rule)
      : null
    if (route) items.push({ key: route, label: t('dashboard.card.openFull') })
    if (definition.value.byDay) items.push({ key: 'notes', label: t('notes.open') })
    if (figures.value.length) items.push({ key: 'alert', label: t('alerts.open') })
    const exportsOk = can('data.export')
    const hint = exportsOk ? undefined : t('dashboard.page.needs', { permissions: listed(['data.export']) })
    if (definition.value.exports.csv) items.push({ key: 'export:csv', label: t('dashboard.card.downloadCsv'), disabled: !exportsOk, hint })
    if (definition.value.exports.image) items.push({ key: 'export:png', label: t('dashboard.card.saveImage'), disabled: !exportsOk, hint })
    return items
  }
  return []
})

const notesOpen = ref(false)
/** The figures this card shows, which a person can ask to be told about (NF-14). */
const figures = computed<KpiMetric[]>(() => {
  const { type, config } = props.widget
  return type === 'metric.kpi' ? [config.metric as KpiMetric] : type === 'metric.kpiSummary' ? (config.metrics as KpiMetric[]) : []
})
const alertOpen = ref(false)
const alertFilter = computed(() => {
  const { vendor, deviceType, operatingSystem, tac, segment, includeUnknownDevice } = lens.value
  return { vendor, deviceType, operatingSystem, tac, segment, includeUnknownDevice }
})
function act(key: string) {
  if (key === 'notes') notesOpen.value = true
  else if (key === 'alert') alertOpen.value = true
  else emit('action', key)
}

/** Lazy mount: queries wait until the card is near the viewport, then stay enabled. */
const root = ref<HTMLElement | null>(null)
const seen = ref(props.mode === 'export' || props.mode === 'preview')
let observer: IntersectionObserver | null = null

onMounted(() => {
  if (seen.value || !root.value || typeof IntersectionObserver === 'undefined') {
    seen.value = true
    return
  }
  observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        seen.value = true
        observer?.disconnect()
        observer = null
      }
    },
    { rootMargin: '200px 0px' },
  )
  observer.observe(root.value)
})

onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <div ref="root" class="h-full" :data-widget-id="widget.id" :data-widget-type="widget.type" :data-pending="!seen && !blocked ? true : undefined">
    <WidgetFrame
      :title="title"
      :subtitle="widget.subtitle"
      :badges="blocked ? [] : badges"
      :menu="menu"
      :editing="mode === 'edit'"
      :chrome="blocked ? 'card' : (definition?.chrome ?? 'card')"
      :fit="mode === 'export' || mode === 'view' || mode === 'edit' || definition?.ignoreSavedHeight === true"
      :plot="definition?.growth === 'chart' && widget.config.display !== 'table'"
      @action="act"
    >
      <template v-if="!blocked && tip && mode !== 'export'" #help>
        <!-- The card's own article: what it counts, its options, how it is worked out and an example (W10). -->
        <HelpTip :label="title" :text="tip" :article="isArticle(articleId) ? articleId : 'dashboards'" />
      </template>
      <template v-if="!blocked && (rule || overviewDate)" #window>
        <I18nT v-if="rule?.windowDays && rule.windowTo" keypath="dashboard.cards.risk.status.window" :plural="rule.windowDays" scope="global">
          <template #n>{{ formatFull(rule.windowDays) }}</template>
          <template #date><DateText :value="rule.windowTo" /></template>
        </I18nT>
        <DateText v-else-if="overviewDate" :value="overviewDate" />
        <template v-else-if="rule && !rule.windowDays">{{ t('dashboard.cards.risk.status.allTime') }}</template>
      </template>
      <div v-if="blocked" class="flex h-full flex-col justify-center gap-1 text-sm" role="note">
        <p class="font-medium text-[var(--c-text-secondary)]">{{ blocked }}</p>
        <p v-if="mode === 'edit'" class="text-xs text-[var(--c-text-muted)]">{{ t('dashboard.card.blockedEdit') }}</p>
        <p v-else class="text-xs text-[var(--c-text-muted)]">{{ t('dashboard.card.blockedView') }}</p>
      </div>
      <WidgetErrorBoundary v-else>
        <component :is="isList(widget) ? WidgetList : 'div'"
          v-bind="isList(widget) ? { widgetId: widget.id, report: mode === 'export', overview: widget.type === 'risk.overview' } : { class: 'h-full' }"
        >
          <component
            :is="definition!.component"
            :instance="widget"
            :lens="lens"
            :mode="mode"
            :snapshot="snapshot"
            :active="seen"
          />
        </component>
      </WidgetErrorBoundary>
    </WidgetFrame>
    <NotesDialog v-if="definition?.byDay" :open="notesOpen" @close="notesOpen = false" />
    <FigureAlertDialog v-if="figures.length && mode === 'view'" :open="alertOpen" :metrics="figures" :filter="alertFilter" @close="alertOpen = false" />
  </div>
</template>
