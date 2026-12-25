<script setup lang="ts">
import StatusBadge from '@/design-system/StatusBadge.vue'
import Notice from '@/design-system/Notice.vue'
import { useRiskStatus } from '@/api/risk'
import { provideWarnings } from './composables/cardWarnings'
import RiskNotice from './widgets/risk/RiskNotice.vue'
import { VISIBLE_ROWS } from './composables/wholeRows'
import { countsBindings } from './composables/countsBindings'
import { requiredPermissions } from './registry/contract'
import IconButton from '@/design-system/IconButton.vue'
import PageHeader from '@/design-system/PageHeader.vue'
/**
 * The dashboard: a saved dashboard, a template, or - at `/` with nothing chosen - Device Population,
 * the page this used to be (ADR-016 §7). Old links keep their meaning: the URL lens is read the way
 * the old page read it, and `/` never redirects.
 *
 * View and edit are two modes of one page. Edit works on a draft (useDashboardDraft); the saved
 * version stays in TanStack Query. Save sends the whole draft with the revision it started from, and
 * a 409 keeps the draft and asks what to do. A dirty draft is guarded on Cancel, on leaving the route
 * and on closing the tab.
 *
 * If the dashboards API itself is unavailable, `/` still shows Device Population: the analytics never
 * depended on it.
 */
import { computed, onBeforeUnmount, onMounted, provide, ref, watch } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter, type RouteLocationNormalized } from 'vue-router'
import { useQueryClient } from '@tanstack/vue-query'
import { api, ApiError } from '@/api/client'
import {
  useCreateDashboard,
  useDashboard,
  useDashboardList,
  useDeleteDashboard,
  useDuplicateDashboard,
  useSetDefault,
  useSetFavorite,
  useSetOfficial,
  useEarlierDashboard,
  useRestoreDashboard,
  useUpdateDashboard,
  type DashboardList,
  type DashboardSummary,
} from '@/api/dashboards'
import { useDailyChanges } from '@/api/dashboard'
import { Permission, useAuth } from '@/features/auth/useAuth'
import Button from '@/design-system/Button.vue'
import DateText from '@/design-system/DateText.vue'
import { formatFull, isolated } from '@/lib/format'
import DashboardGrid from './components/DashboardGrid.vue'
import WidgetHost from './components/WidgetHost.vue'
import ViewBar from './components/ViewBar.vue'
import DashboardSwitcher from './components/DashboardSwitcher.vue'
import ActionMenu, { type ActionMenuItem } from './components/ActionMenu.vue'
import NameDialog from './components/NameDialog.vue'
import DeleteDialog from './components/DeleteDialog.vue'
import ConfirmDialog from './components/ConfirmDialog.vue'
import VersionsDialog from './components/VersionsDialog.vue'
import WallDialog from './components/WallDialog.vue'
import { startWall, stopWall, wall } from './composables/wall'
import ConflictDialog from './components/ConflictDialog.vue'
import DashboardSettingsDialog from './components/DashboardSettingsDialog.vue'
import AddWidgetDialog, { type WizardResult } from './components/AddWidgetDialog.vue'
import ShareDialog from './components/ShareDialog.vue'
import ExportDialog, { type ExportKind } from './components/ExportDialog.vue'
import { conflictOf, problemText } from './components/apiProblem'
import { useDashboardDraft } from './composables/useDashboardDraft'
import { useDashboardLens, type LensFilterKey } from './composables/useDashboardLens'
import { canMove, readingOrder, type Columns, type MoveTarget, type SizePreset } from './composables/layout'
import { refreshDashboard } from './composables/refresh'
import { migrateDefinition } from './registry/migrations'
import { validateDefinition } from './registry/validate'
import { cardTitle, changeWords, listed, problemWords } from './registry/words'
import {
  DEFAULT_TEMPLATE_KEY,
  getTemplate,
  instantiateTemplate,
  templateDescription,
  templateName,
  templateReference,
  visibleTemplateDefinition,
} from './templates'
import { cloneDefinition, type CountBy, type DashboardDefinition, type DashboardLens, type WidgetInstance } from './types/definition'
import { DASHBOARD_CONTEXT, type FieldError, type WidgetMode } from './types/widget'

const route = useRoute()
const router = useRouter()
const queryClient = useQueryClient()
const { can } = useAuth()
const { t, locale } = useI18n()
const draft = useDashboardDraft()
const { urlLens, setFilter, clearFilters, setCountBy, setIncludeUnknown, setRange } = useDashboardLens()

// ---------------------------------------------------------------- which one

const list = useDashboardList()
const others = ref<DashboardSummary[] | null>(null)

const routeId = computed(() => (typeof route.params.id === 'string' ? Number(route.params.id) : null))
const routeTemplate = computed(() => (typeof route.params.key === 'string' ? route.params.key : null))

type Target = { kind: 'dashboard'; id: number } | { kind: 'template'; key: string }

const target = computed<Target | null>(() => {
  if (routeId.value !== null && Number.isFinite(routeId.value)) return { kind: 'dashboard', id: routeId.value }
  if (routeTemplate.value) return { kind: 'template', key: routeTemplate.value }
  // `/`: wait for the person's default rather than flash Device Population first - unless the list
  // cannot be had at all, when Device Population is what `/` always was.
  if (list.isPending.value) return null
  const preference = list.data.value?.default
  if (preference?.dashboardId) return { kind: 'dashboard', id: preference.dashboardId }
  if (preference?.templateKey && getTemplate(preference.templateKey)) return { kind: 'template', key: preference.templateKey }
  return { kind: 'template', key: DEFAULT_TEMPLATE_KEY }
})

const dashboardId = computed(() => (target.value?.kind === 'dashboard' ? target.value.id : null))
const detail = useDashboard(dashboardId)
const template = computed(() => (target.value?.kind === 'template' ? (getTemplate(target.value.key) ?? null) : null))

const migrated = computed(() => (detail.data.value ? migrateDefinition(detail.data.value.definition) : null))
const templateView = computed(() => (template.value ? visibleTemplateDefinition(template.value, can) : null))

const currentKey = computed(() =>
  dashboardId.value !== null ? String(dashboardId.value) : template.value ? `template:${template.value.key}` : null,
)

const editing = computed(() => draft.editing && draft.key === currentKey.value)

/** An earlier version, looked at on the page itself before it is brought back (IM-03). Never in the address: it is a visit, not a place. */
const lookingAt = ref<number | null>(null)
const earlier = useEarlierDashboard(dashboardId, lookingAt)
const was = computed(() => (lookingAt.value === null ? null : earlier.data.value ?? null))
const restored = ref<{ from: number; now: number } | null>(null)
watch(currentKey, () => { lookingAt.value = null; restored.value = null })
const restore = useRestoreDashboard()
function lookAt(revision: number | null) {
  restore.reset()
  restored.value = null
  lookingAt.value = revision
}
async function restoreEarlier() {
  if (!was.value || !detail.data.value) return
  const from = was.value.revision
  const saved = await restore.mutateAsync({ id: detail.data.value.id, revision: from, expectedRevision: detail.data.value.revision }).catch(() => null)
  if (!saved) return
  lookingAt.value = null
  restored.value = { from, now: saved.revision }
}
const savedDefinition = computed<DashboardDefinition | null>(() => migrated.value?.definition ?? templateView.value?.definition ?? null)
const definition = computed<DashboardDefinition | null>(() => (
  editing.value ? draft.definition : was.value ? migrateDefinition(was.value.definition).definition : savedDefinition.value))
const widgets = computed<WidgetInstance[]>(() => definition.value?.widgets ?? [])
const mode = computed<WidgetMode>(() => (editing.value ? 'edit' : 'view'))

/** What it is called: its own name, or a template's in the reader's language. */
const name = computed(() => {
  if (editing.value) return draft.name
  if (was.value) return was.value.name
  if (detail.data.value) return detail.data.value.name
  if (template.value) return templateName(template.value)
  return target.value ? '' : t('nav.dashboard')
})
/** What it is called whatever the reader's language: what the server is told, and what its files are named after. */
const storedName = computed(() => template.value?.name ?? name.value)
const description = computed(() => {
  if (editing.value) return draft.description
  if (was.value) return was.value.description
  if (detail.data.value) return detail.data.value.description
  return template.value ? templateDescription(template.value) : ''
})
const access = computed(() => detail.data.value?.access ?? null)
const notFound = computed(() => detail.isError.value && detail.error.value instanceof ApiError && detail.error.value.status === 404)

const unknownTemplate = computed(() => target.value?.kind === 'template' && !template.value)

/**
 * What the switcher and the browser tab call this - set on mount, after every navigation and when the
 * language changes: the router names the tab after the route on each, a lens change included.
 */
watch(
  [name, () => route.fullPath, locale],
  ([value]) => {
    if (value) document.title = `${value} · Quadrasense`
  },
  { immediate: true, flush: 'post' },
)

// --------------------------------------------------------------------- lens

const defaults = computed<DashboardLens>(() => definition.value?.defaults ?? {})
const view = computed<DashboardLens>(() => ({ ...defaults.value, ...urlLens.value }))

function onCountBy(value: CountBy) {
  setCountBy(value, defaults.value.countBy ?? 'bindings')
}
function onIncludeUnknown(value: boolean) {
  setIncludeUnknown(value, defaults.value.includeUnknownDevice ?? false)
}
function onRange(value: string) {
  setRange(value, defaults.value.range ?? 'all')
}
function onRemoveFilter(key: LensFilterKey) {
  setFilter(key, undefined)
}

// ------------------------------------------------------------------ context

const daily = useDailyChanges({ enabled: computed(() => can(Permission.DashboardView)) })
const dataThrough = computed(() => daily.data.value?.at(-1)?.date ?? null)
const refreshToken = ref(0)
const refreshedAt = ref(new Date())

const visibleRows = new Map<string, number>()
provide(VISIBLE_ROWS, visibleRows)
watch(currentKey, () => visibleRows.clear())
provide(DASHBOARD_CONTEXT, {
  mode,
  setRange: onRange,
  setLensFilter: (key, value) => setFilter(key, value),
  dataThrough,
  refreshToken,
  snapshot: ref(null),
})

function refresh() {
  refreshedAt.value = new Date()
  void refreshDashboard(queryClient, refreshToken)
}

let timer: ReturnType<typeof setInterval> | null = null
watch(
  // A wall is never touched, so a dashboard that does not refresh by itself does there.
  () => [definition.value?.refreshMinutes || (wall.value ? 15 : 0), editing.value] as const,
  ([minutes, isEditing]) => {
    if (timer) clearInterval(timer)
    timer = null
    if (minutes > 0 && !isEditing) timer = setInterval(refresh, minutes * 60_000)
  },
  { immediate: true },
)

// -------------------------------------------------------------- grid & menu

const columns = ref<Columns>(12)
const order = computed(() => readingOrder(widgets.value))

function onCommit(positions: { id: string; x: number; y: number; w: number; h: number }[], gesture: 'move' | 'resize') {
  if (editing.value) draft.commitLayout(positions, gesture)
}

function onWidgetAction(widget: WidgetInstance, key: string) {
  if (key.startsWith('/')) return router.push(key)
  if (key === 'configure') return openConfigure(widget)
  if (key === 'duplicate') return widgets.value.length < maxWidgets.value ? void draft.duplicateWidget(widget.id) : undefined
  if (key === 'remove') return draft.removeWidget(widget.id)
  if (key.startsWith('move:')) return draft.moveWidget(widget.id, key.slice(5) as MoveTarget)
  if (key.startsWith('size:')) return draft.resizeWidget(widget.id, key.slice(5) as SizePreset)
  if (key === 'export:csv') return openExport('csv', [widget.id])
  if (key === 'export:png') return openExport('png', [widget.id])
}

// --------------------------------------------------------------------- edit

const saveError = ref<unknown>(null)
const validationErrors = ref<FieldError[]>([])
const update = useUpdateDashboard()
const create = useCreateDashboard()
const conflict = ref<{ updatedBy: string | null; updatedAt: string | null } | null>(null)

const canEdit = computed(() => !!access.value?.canEdit)
const canCreate = computed(() => can(Permission.DashboardCreate))

/** The most widgets a dashboard holds; Add and Duplicate both stop there. */
const maxWidgets = computed(() => list.data.value?.limits.maxWidgets ?? 24)

function startEditing() {
  if (!savedDefinition.value || !currentKey.value || !detail.data.value) return
  saveError.value = null
  validationErrors.value = []
  draft.begin(
    currentKey.value,
    cloneDefinition(savedDefinition.value),
    detail.data.value.name,
    detail.data.value.description,
    detail.data.value.revision,
  )
}

async function save() {
  const d = detail.data.value
  if (!editing.value || !d || !draft.definition || update.isPending.value) return
  saveError.value = null
  const problems = validateDefinition(draft.definition, { maxWidgets: maxWidgets.value })
  validationErrors.value = problems
  if (problems.length) return

  try {
    const saved = await update.mutateAsync({
      id: d.id,
      name: draft.name,
      description: draft.description,
      definition: draft.definition,
      // The revision the draft was taken from, never the cache's: a refetch may have moved that on.
      expectedRevision: draft.revision ?? d.revision,
    })
    draft.markSaved(saved.definition, saved.name, saved.description, undefined, saved.revision)
    draft.end()
  } catch (error) {
    const winner = conflictOf(error)
    if (winner) conflict.value = { updatedBy: winner.updatedBy, updatedAt: winner.updatedAt }
    else saveError.value = error
  }
}

const confirmCancel = ref(false)
function cancelEditing() {
  if (draft.isDirty) confirmCancel.value = true
  else draft.end()
}

async function reloadSaved() {
  conflict.value = null
  draft.end()
  await detail.refetch()
}

/** Keeps the draft's changes as a new private dashboard. */
async function saveConflictAsCopy() {
  conflict.value = null
  if (!draft.definition) return
  try {
    const created = await create.mutateAsync({
      name: await freeName(t('dashboard.conflict.copyName', { name: draft.name })),
      description: draft.description,
      definition: draft.definition,
      sourceTemplate: detail.data.value?.sourceTemplate ?? null,
    })
    draft.end()
    await router.push({ name: 'dashboard-view', params: { id: created.id }, query: route.query })
  } catch (error) {
    saveError.value = error
  }
}

async function freeName(wanted: string) {
  const taken = new Set((list.data.value?.mine ?? []).map((d) => d.name.trim().toLowerCase()))
  let name = wanted.slice(0, 100)
  for (let n = 2; taken.has(name.trim().toLowerCase()) && n < 100; n++) name = `${wanted.slice(0, 94)} (${formatFull(n)})`
  return name
}

function onKeydown(event: KeyboardEvent) {
  // The browser ends full screen itself; this is for a screen that would not give it.
  if (event.key === 'Escape' && wall.value && !document.fullscreenElement) stopWall()
  if (!editing.value) return
  const target = event.target as HTMLElement | null
  if (target?.closest('input, textarea, select, [contenteditable="true"], dialog')) return
  const mod = event.ctrlKey || event.metaKey
  if (mod && event.key.toLowerCase() === 'z' && !event.shiftKey) {
    event.preventDefault()
    draft.undo()
  } else if (mod && (event.key.toLowerCase() === 'y' || (event.key.toLowerCase() === 'z' && event.shiftKey))) {
    event.preventDefault()
    draft.redo()
  }
}

// ---------------------------------------------------------- leaving, guarded

const pendingLeave = ref<RouteLocationNormalized | null>(null)

function guard(to: RouteLocationNormalized, from: RouteLocationNormalized) {
  // A lens change is the same dashboard: never guarded.
  if (to.path === from.path) return true
  if (editing.value && draft.isDirty) {
    pendingLeave.value = to
    return false
  }
  if (editing.value) draft.end()
  return true
}

onBeforeRouteLeave(guard)
onBeforeRouteUpdate(guard)

async function leaveAnyway() {
  const to = pendingLeave.value
  pendingLeave.value = null
  draft.end()
  if (to) await router.push(to.fullPath)
}

function onBeforeUnload(event: BeforeUnloadEvent) {
  if (editing.value && draft.isDirty) {
    event.preventDefault()
    event.returnValue = ''
  }
}

onMounted(() => {
  window.addEventListener('beforeunload', onBeforeUnload)
  window.addEventListener('keydown', onKeydown)
  document.addEventListener('fullscreenchange', onFullscreenChange)
})

onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', onBeforeUnload)
  window.removeEventListener('keydown', onKeydown)
  document.removeEventListener('fullscreenchange', onFullscreenChange)
  if (!route.name?.toString().startsWith('dashboard')) stopWall()
  if (timer) clearInterval(timer)
})

// --------------------------------------------------------- dashboard actions

type NameMode = 'new' | 'template' | 'duplicate' | 'rename'
const nameDialog = ref<NameMode | null>(null)
const nameError = ref<unknown>(null)
// Each name dialog opens clean: a refusal belongs to the attempt that drew it, not to the next dialog.
watch(nameDialog, (mode) => {
  if (mode) nameError.value = null
})
const duplicate = useDuplicateDashboard()
const remove = useDeleteDashboard()
const setDefault = useSetDefault()
const setFavorite = useSetFavorite()

const templateCopy = computed(() => (template.value ? instantiateTemplate(template.value, can) : null))

const nameDialogProps = computed(() => {
  switch (nameDialog.value) {
    case 'new':
      return {
        title: t('dashboard.naming.new'),
        description: t('dashboard.naming.newNote'),
        initialName: t('dashboard.naming.new'),
        submit: t('actions.create'),
        notes: [] as string[],
      }
    case 'template': {
      const shown = template.value ? templateName(template.value) : ''
      return {
        title: t('dashboard.naming.use', { name: shown }),
        description: t('dashboard.naming.useNote'),
        initialName: shown,
        submit: t('dashboard.naming.useSubmit'),
        notes: (templateCopy.value?.omitted ?? []).map((o) =>
          t('dashboard.naming.leftOut', { title: isolated(cardTitle(o.widget)), permissions: listed(o.missing) }),
        ),
      }
    }
    case 'duplicate':
      return {
        title: t('dashboard.naming.duplicate'),
        description: t('dashboard.naming.duplicateNote'),
        initialName: t('dashboard.naming.duplicateName', { name: name.value }),
        submit: t('actions.duplicate'),
        notes: [],
      }
    case 'rename':
      return { title: t('dashboard.naming.rename'), description: undefined, initialName: name.value, submit: t('actions.rename'), notes: [] }
    default:
      return { title: '', description: undefined, initialName: '', submit: '', notes: [] }
  }
})

const nameBusy = computed(() => create.isPending.value || duplicate.isPending.value || update.isPending.value)

async function onName(value: { name: string; description: string }) {
  nameError.value = null
  try {
    if (nameDialog.value === 'new') {
      const created = await create.mutateAsync({ name: value.name, description: value.description, definition: { schemaVersion: 1, defaults: {}, refreshMinutes: 0, widgets: [] } })
      nameDialog.value = null
      await router.push({ name: 'dashboard-view', params: { id: created.id } })
      draft.begin(String(created.id), created.definition, created.name, created.description, created.revision)
    } else if (nameDialog.value === 'template' && template.value && templateCopy.value) {
      const created = await create.mutateAsync({
        name: value.name,
        description: value.description,
        definition: templateCopy.value.definition,
        sourceTemplate: templateReference(template.value),
      })
      nameDialog.value = null
      await router.push({ name: 'dashboard-view', params: { id: created.id }, query: route.query })
    } else if (nameDialog.value === 'duplicate' && detail.data.value) {
      const created = await duplicate.mutateAsync({ id: detail.data.value.id, name: value.name })
      nameDialog.value = null
      await router.push({ name: 'dashboard-view', params: { id: created.id }, query: route.query })
    } else if (nameDialog.value === 'rename') {
      // The dialog shows the description, so what is typed there is saved with the name.
      if (editing.value) {
        draft.rename(value.name, value.description)
        nameDialog.value = null
      } else if (detail.data.value && savedDefinition.value) {
        await update.mutateAsync({
          id: detail.data.value.id,
          name: value.name,
          description: value.description,
          definition: savedDefinition.value,
          expectedRevision: detail.data.value.revision,
        })
        nameDialog.value = null
      }
    }
  } catch (error) {
    // A conflict is put into words by the dialog, in the reader's language.
    nameError.value = error
  }
}

const deleting = ref(false)
const deleteError = ref<unknown>(null)
async function onDelete() {
  if (!detail.data.value) return
  deleteError.value = null
  try {
    await remove.mutateAsync(detail.data.value.id)
    deleting.value = false
    await router.push({ name: 'dashboard' })
  } catch (error) {
    deleteError.value = error
  }
}

const isDefault = computed(() =>
  dashboardId.value !== null ? !!detail.data.value?.isDefault : (list.data.value?.default.templateKey ?? null) === template.value?.key,
)

async function toggleDefault() {
  if (isDefault.value) await setDefault.mutateAsync({ dashboardId: null, templateKey: null })
  else if (dashboardId.value !== null) await setDefault.mutateAsync({ dashboardId: dashboardId.value, templateKey: null })
  else if (template.value) await setDefault.mutateAsync({ dashboardId: null, templateKey: template.value.key })
}

async function toggleFavorite() {
  if (!detail.data.value) return
  await setFavorite.mutateAsync({ id: detail.data.value.id, favorite: !detail.data.value.isFavorite })
}

const setOfficial = useSetOfficial()
const official = computed(() => !!detail.data.value?.official)
const versionsOpen = ref(false)

async function loadOthers() {
  const all = await api.get<DashboardList>('/api/v1/dashboards', { scope: 'all' })
  others.value = all.others ?? []
}

// ------------------------------------------------------------ fullscreen

const page = ref<HTMLElement | null>(null)
const fullscreen = ref(false)
function onFullscreenChange() {
  fullscreen.value = !!page.value && document.fullscreenElement === page.value.closest('main')
  if (!document.fullscreenElement) stopWall()
}
const choosingWall = ref(false)
async function showOnWall(stops: string[], seconds: number) {
  choosingWall.value = false
  await page.value?.closest('main')?.requestFullscreen().catch(() => undefined)
  startWall(router, stops, seconds)
}
async function toggleFullscreen() {
  if (document.fullscreenElement) await document.exitFullscreen()
  else await page.value?.closest('main')?.requestFullscreen()
}

// ----------------------------------------------------- wizard, share, export

const wizard = ref<{ open: boolean; widget: WidgetInstance | null }>({ open: false, widget: null })

function openAdd() {
  wizard.value = { open: true, widget: null }
}
function openConfigure(widget: WidgetInstance) {
  wizard.value = { open: true, widget }
}
function onWizard(result: WizardResult) {
  if (result.id) {
    draft.updateWidget(result.id, { config: result.config, title: result.title, subtitle: result.subtitle, overrides: result.overrides }, 'configure')
  } else {
    draft.addWidget(result.type, result.config, result.title, result.overrides, result.subtitle)
  }
  wizard.value = { open: false, widget: null }
}

const sharing = ref(false)
const exporting = ref<{ kind: ExportKind; widgetIds: string[] | null } | null>(null)
function openExport(kind: ExportKind, widgetIds: string[] | null = null) {
  exporting.value = { kind, widgetIds }
}

const settings = ref(false)
function onSettings(value: { description: string; refreshMinutes: 0 | 5 | 15 | 30; defaults: DashboardLens }) {
  draft.setSettings(value)
  settings.value = false
}

// --------------------------------------------------------------- toolbar

const moreItems = computed<ActionMenuItem[]>(() => {
  const items: ActionMenuItem[] = [
    { key: 'refresh', label: t('dashboard.page.refresh') },
    { key: 'fullscreen', label: fullscreen.value ? t('dashboard.page.exitFullScreen') : t('dashboard.page.fullScreen') },
    { key: 'wall', label: t('wall.open') },
  ]
  if (canCreate.value) items.push({ key: 'new', label: t('dashboard.menu.new'), separated: true })
  if (canCreate.value && (access.value?.canDuplicate || template.value)) {
    items.push({ key: 'duplicate', label: template.value ? t('dashboard.menu.ownCopy') : t('dashboard.menu.duplicate') })
  }
  if (canCreate.value) items.push({ key: 'import', label: t('dashboard.menu.import') })
  if (access.value?.canEdit) {
    items.push({ key: 'rename', label: t('dashboard.menu.rename'), separated: true })
    items.push({ key: 'versions', label: t('versions.open') })
  }
  if (detail.data.value && can(Permission.DashboardManage)) {
    items.push({ key: 'official', label: t(official.value ? 'dashboard.official.take' : 'dashboard.official.give'), separated: !access.value?.canEdit })
  }
  items.push({
    key: 'default',
    label: isDefault.value ? t('dashboard.menu.stopOpeningAtHome') : t('dashboard.menu.openAtHome'),
    separated: !access.value?.canEdit,
  })
  if (detail.data.value) items.push({ key: 'config', label: t('dashboard.menu.structure') })
  if (access.value?.canDelete) items.push({ key: 'delete', label: t('dashboard.menu.delete'), danger: true, separated: true })
  return items
})

const exportItems = computed<ActionMenuItem[]>(() => {
  const exportsOk = can(Permission.DataExport)
  const hint = exportsOk ? undefined : t('dashboard.page.needs', { permissions: listed([Permission.DataExport]) })
  return [
    { key: 'png', label: t('dashboard.menu.png'), disabled: !exportsOk, hint },
    { key: 'print', label: t('dashboard.menu.print'), disabled: !exportsOk, hint },
    { key: 'csv', label: t('dashboard.menu.csv'), disabled: !exportsOk, hint },
  ]
})

const importInput = ref<HTMLInputElement | null>(null)
/** What went wrong with an import, put into words where it is drawn. */
const importError = ref<(() => string) | null>(null)
const importing = ref(false)

async function onImportFile(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  ;(event.target as HTMLInputElement).value = ''
  if (!file) return
  importError.value = null
  if (file.size > 512 * 1024) {
    importError.value = () => t('dashboard.page.importTooLarge')
    return
  }
  importing.value = true
  try {
    const document = JSON.parse(await file.text())
    const migratedDoc = migrateDefinition(document?.definition)
    const created = await api.post<{ id: number }>('/api/v1/dashboards/import', {
      document: { ...document, definition: migratedDoc.definition },
      name: null,
    })
    void queryClient.invalidateQueries({ queryKey: ['dashboards', 'list'] })
    await router.push({ name: 'dashboard-view', params: { id: created.id } })
  } catch (error) {
    importError.value = error instanceof SyntaxError ? () => t('dashboard.page.importNotJson') : () => problemText(error) ?? ''
  } finally {
    importing.value = false
  }
}

async function downloadConfig() {
  if (!detail.data.value) return
  const document = await api.get<unknown>(`/api/v1/dashboards/${detail.data.value.id}/config`)
  const blob = new Blob([JSON.stringify(document, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = window.document.createElement('a')
  link.href = url
  // Letters of any script stay in the file's name, with the joiner Persian words are written with.
  link.download = `${detail.data.value.name.replace(/[^\p{L}\p{N}_.\u200c-]+/gu, '-').toLowerCase()}.dashboard.json`
  window.document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

function onMore(key: string) {
  if (key === 'refresh') refresh()
  else if (key === 'fullscreen') void toggleFullscreen()
  else if (key === 'wall') choosingWall.value = true
  else if (key === 'versions') versionsOpen.value = true
  else if (key === 'official' && detail.data.value) setOfficial.mutate({ id: detail.data.value.id, official: !official.value })
  else if (key === 'settings') settings.value = true
  else if (key === 'new') nameDialog.value = 'new'
  else if (key === 'duplicate') nameDialog.value = template.value ? 'template' : 'duplicate'
  else if (key === 'import') importInput.value?.click()
  else if (key === 'rename') nameDialog.value = 'rename'
  else if (key === 'default') void toggleDefault()
  else if (key === 'config') void downloadConfig()
  else if (key === 'delete') {
    deleteError.value = null
    deleting.value = true
  }
}

const ownership = computed(() => {
  if (template.value) return { label: t('dashboard.ownership.template'), description: t('dashboard.ownership.templateNote') }
  const d = detail.data.value
  if (!d) return null
  if (d.access.level === 'owner') {
    return d.grantCount > 0
      ? { label: t('dashboard.ownership.shared'), description: t('dashboard.ownership.sharedNote', { n: formatFull(d.grantCount) }, d.grantCount) }
      : { label: t('dashboard.ownership.private'), description: t('dashboard.ownership.privateNote') }
  }
  if (d.access.level === 'manager') {
    return { label: t('dashboard.ownership.by', { owner: d.owner.displayName }), description: t('dashboard.ownership.byNote') }
  }
  return {
    label: t('dashboard.ownership.sharedBy', { owner: d.owner.displayName }),
    description: d.access.level === 'editor' ? t('dashboard.ownership.canChange') : t('dashboard.ownership.canView'),
  }
})

const omitted = computed(() => templateView.value?.omitted ?? [])
/** The template's cards this person may not use, each with what it needs. */
const omittedWords = computed(() =>
  t(
    'dashboard.page.leftOut',
    {
      n: formatFull(omitted.value.length),
      widgets: omitted.value
        .map((o) => t('dashboard.page.leftOutWidget', { title: isolated(cardTitle(o.widget)), permissions: listed(o.missing) }))
        .join(t('lists.longSeparator')),
    },
    omitted.value.length,
  ),
)
const problems = computed(() => (migrated.value?.problems ?? []).map((problem) => problemWords(problem)))

const editItems = computed<ActionMenuItem[]>(() => [
  { key: 'rename', label: t('actions.rename') },
  { key: 'settings', label: t('dashboard.page.settings') },
])
const identifiers = ['MSISDN', 'IMSI', 'IMEI'].join(' + ')
const showBinding = computed(() => widgets.value.some(widget =>
  requiredPermissions(widget.type, widget.config).every(permission => can(permission))
  && countsBindings(widget, defaults.value, urlLens.value)))
const warnings = provideWarnings()
// Subscribe to the cards' query without enabling it. This reserves a line only
// where a shared warning can appear, including before the first response.
const risk = useRiskStatus(false)
const warningPending = computed(() => risk.isPending.value && !warnings.value.size &&
  widgets.value.filter(widget => widget.type.startsWith('risk.') &&
    requiredPermissions(widget.type, widget.config).every(permission => can(permission))).length > 1)
</script>

<template>
  <div ref="page" class="flex flex-col gap-5">
    <!-- Title, switcher and actions -->
    <h1 v-if="wall" class="text-xl font-semibold"><bdi>{{ name }}</bdi></h1>
    <PageHeader v-else fresh article="dashboards" :help="t('dashboard.card.short')" :title="name || t('nav.dashboard')">
      <template v-if="description || showBinding" #help>
        <bdi v-if="description">{{ description }}</bdi>{{ description && showBinding ? ' ' : '' }}
        <I18nT v-if="showBinding" keypath="dashboard.page.binding" scope="global">
          <template #binding><strong>{{ t('dashboard.page.bindingTerm') }}</strong></template>
          <template #identifiers><bdi dir="ltr" class="whitespace-nowrap">{{ identifiers }}</bdi></template>
        </I18nT>
      </template>
      <template #badge>
        <DashboardSwitcher v-if="!editing"
          :list="list.data.value"
          :others="others"
          :current-id="dashboardId"
          :current-template="template?.key ?? null"
          :label="name || t('nav.dashboard')"
          :can-manage="can(Permission.DashboardManage)"
          @open-dashboard="(id) => router.push({ name: 'dashboard-view', params: { id }, query: route.query })"
          @open-template="(key) => router.push({ name: 'dashboard-template', params: { key }, query: route.query })"
          @load-others="loadOthers"
        />
        <StatusBadge v-if="official && !editing" compact tone="accent" :dot="false" :aria-description="t('dashboard.official.note')">{{ t('dashboard.official.mark') }}</StatusBadge>
        <StatusBadge v-if="ownership && !editing" :aria-description="ownership.description" compact :dot="false">{{ ownership.label }}</StatusBadge>
        <StatusBadge v-if="editing" compact tone="accent">{{ t('dashboard.page.editing') }}</StatusBadge>
        <IconButton v-if="detail.data.value && !editing" icon="star" :size="28"
          :class="{ 'text-[var(--c-warning-text)]! [&>svg]:fill-current': detail.data.value.isFavorite }"
          :aria-pressed="detail.data.value.isFavorite"
          :label="detail.data.value.isFavorite ? t('dashboard.page.removeFavourite') : t('dashboard.page.addFavourite')"
          @click="toggleFavorite" />
      </template>
      <template v-if="was" #actions />
      <template v-else-if="!editing" #actions>
        <Button v-if="canEdit" @click="startEditing">{{ t('actions.edit') }}</Button>
        <Button v-else-if="template && canCreate" @click="nameDialog = 'template'">{{ t('dashboard.page.makeCopy') }}</Button>
        <Button v-if="access?.canShare" @click="sharing = true">{{ t('actions.share') }}</Button>
        <ActionMenu :label="t('dashboard.page.export')" :text="t('dashboard.page.export')" size="md"
          :items="exportItems" @select="(k) => openExport(k as ExportKind)" />
        <ActionMenu :label="t('shell.moreOnDashboard')" size="md" :items="moreItems" @select="onMore">
          <template #hint-refresh>
            <I18nT keypath="dashboard.page.refreshed" scope="global">
              <template #time><DateText :value="refreshedAt.toISOString()" as="time" /></template>
            </I18nT>
          </template>
        </ActionMenu>
      </template>
      <template v-else #actions>
        <Button @click="openAdd">{{ t('dashboard.page.addWidget') }}</Button>
        <IconButton icon="undo" :label="t('dashboard.page.undo')" :disabled="!draft.canUndo"
          :aria-description="draft.undoChange ? t('dashboard.page.undoTitle', { change: changeWords(draft.undoChange) }) : t('dashboard.page.nothingToUndo')"
          @click="draft.undo()" />
        <IconButton icon="undo" class="-scale-x-100" :label="t('dashboard.page.redo')" :disabled="!draft.canRedo"
          :aria-description="draft.redoChange ? t('dashboard.page.redoTitle', { change: changeWords(draft.redoChange) }) : t('dashboard.page.nothingToRedo')"
          @click="draft.redo()" />
        <ActionMenu :label="t('shell.renameAndSettings')" size="md" :items="editItems" @select="onMore" />
        <Button variant="ghost" :disabled="update.isPending.value" @click="cancelEditing">{{ t('actions.cancel') }}</Button>
        <Button variant="primary" :pending="update.isPending.value" :disabled="!draft.isDirty" @click="save">{{ t('actions.save') }}</Button>
      </template>
    </PageHeader>
    <!-- Use the notice's own line height and padding. In Persian one line
         can be taller than the minimum before any text wraps. -->
    <Notice v-if="lookingAt !== null" tone="info">
      <p v-if="was">
        <I18nT keypath="versions.looking" scope="global">
          <template #n>{{ formatFull(was.revision) }}</template>
          <template #when><DateText :value="was.savedAt" as="datetime" /></template>
          <template #person><bdi>{{ was.savedBy }}</bdi></template>
        </I18nT>
      </p>
      <p v-else>{{ earlier.isError.value ? t('versions.failed') : t('states.loading') }}</p>
      <p v-if="restore.isError.value" class="mt-1 text-[var(--c-danger-text)]"><bdi>{{ problemText(restore.error.value) }}</bdi></p>
      <template #action>
        <span class="flex flex-wrap gap-2">
          <Button v-if="was" size="sm" variant="primary" :pending="restore.isPending.value" @click="restoreEarlier">{{ t('versions.restore') }}</Button>
          <Button size="sm" @click="lookAt(null)">{{ t('versions.back') }}</Button>
        </span>
      </template>
    </Notice>
    <Notice v-else-if="restored" tone="info">{{ t('versions.restored', { from: formatFull(restored.from), n: formatFull(restored.now) }) }}</Notice>

    <div v-if="warningPending" class="animate-pulse rounded-[var(--radius-md)] bg-[var(--c-surface-sunken)]" aria-hidden="true">
      <Notice class="invisible" tone="warning">&nbsp;</Notice>
    </div>
    <RiskNotice v-for="[key, status] in warnings" :key="key" :status="status" summary />

    <input ref="importInput" type="file" accept="application/json,.json" class="hidden" @change="onImportFile" />

    <p v-if="importing" class="text-xs text-[var(--c-text-muted)]" aria-live="polite">{{ t('dashboard.page.importing') }}</p>
    <Notice v-if="importError" tone="danger"><bdi>{{ importError() }}</bdi></Notice>

    <Notice v-if="editing && (saveError || validationErrors.length)" tone="danger">
      <p class="font-medium text-[var(--c-danger-text)]">{{ t('dashboard.page.notSaved') }}</p>
      <p v-if="saveError"><bdi>{{ problemText(saveError) }}</bdi></p>
      <ul v-if="validationErrors.length" class="mt-1 list-disc ps-4">
        <li v-for="(e, i) in validationErrors.slice(0, 8)" :key="i"><bdi dir="ltr">{{ e.field }}</bdi>: {{ problemWords(e) }}</li>
      </ul>
    </Notice>

    <p v-if="editing && columns !== 12" class="text-xs text-[var(--c-text-muted)]">
      {{ t('dashboard.page.needsWideScreen') }}
    </p>

    <p v-if="omitted.length" class="text-xs text-[var(--c-text-muted)]">{{ omittedWords }}</p>
    <p v-if="problems.length" class="text-xs text-[var(--c-warning-text)]">{{ problems.join(' ') }}</p>

    <ViewBar
      v-if="definition && !wall"
      :widgets="widgets"
      :view="view"
      :defaults="defaults"
      @count-by="onCountBy"
      @include-unknown="onIncludeUnknown"
      @range="onRange"
      @segment="(id) => setFilter('segment', id || undefined)"
      @remove-filter="onRemoveFilter"
      @clear-filters="clearFilters"
    />

    <!-- States -->
    <div v-if="notFound" class="rounded-[var(--radius-lg)] border px-4 py-8 text-center text-sm">
      <p class="font-medium">{{ t('dashboard.page.notFound') }}</p>
      <RouterLink :to="{ name: 'dashboard' }" class="mt-2 inline-block text-[var(--c-accent)] underline-offset-2 hover:underline">{{ t('dashboard.page.openDefault') }}</RouterLink>
    </div>
    <div v-else-if="unknownTemplate" class="rounded-[var(--radius-lg)] border px-4 py-8 text-center text-sm">
      <p class="font-medium">{{ t('dashboard.page.noTemplate') }}</p>
      <RouterLink :to="{ name: 'dashboard' }" class="mt-2 inline-block text-[var(--c-accent)] underline-offset-2 hover:underline">{{ t('dashboard.page.openDefault') }}</RouterLink>
    </div>
    <Notice v-else-if="detail.isError.value" tone="danger">
      <p class="font-medium">{{ t('dashboard.page.loadFailed') }}</p>
      <p class="mt-1 text-xs text-[var(--c-text-muted)]"><bdi>{{ problemText(detail.error.value) }}</bdi></p>
      <Button class="mt-3" size="sm" @click="detail.refetch()">{{ t('states.tryAgain') }}</Button>
    </Notice>
    <!-- Reserve a dashboard's scroll gutter while the default is being resolved.
         In RTL the scrollbar arriving with the cards moves the whole document. -->
    <div v-else-if="!definition" class="grid min-h-dvh grid-cols-2 content-start gap-3 lg:grid-cols-6" aria-busy="true">
      <div v-for="i in 6" :key="i" class="h-[5.5rem] rounded-[var(--radius-lg)] bg-[var(--c-surface-sunken)]" />
    </div>
    <div v-else-if="!widgets.length" class="rounded-[var(--radius-lg)] border border-dashed px-4 py-10 text-center text-sm">
      <p class="font-medium">{{ t('dashboard.page.empty') }}</p>
      <p class="mt-1 text-xs text-[var(--c-text-muted)]">
        <template v-if="editing">{{ t('dashboard.page.emptyEditing') }}</template>
        <template v-else-if="canEdit">{{ t('dashboard.page.emptyCanEdit') }}</template>
        <template v-else>{{ t('dashboard.page.emptyOther') }}</template>
      </p>
      <Button v-if="editing" class="mt-3" variant="primary" size="sm" @click="openAdd">{{ t('dashboard.page.addWidget') }}</Button>
    </div>

    <DashboardGrid
      v-if="definition && widgets.length && !notFound"
      :key="currentKey ?? 'none'"
      :dashboard="currentKey ?? undefined"
      :widgets="widgets"
      :editable="editing"
      class="-mx-2.5"
      @commit="onCommit"
      @columns="(c) => (columns = c)"
    >
      <template #item="{ widget }">
        <WidgetHost
          :widget="widget"
          :defaults="defaults"
          :url-lens="urlLens"
          :mode="mode"
          :can-move-up="canMove(order, widget.id, 'up')"
          :can-move-down="canMove(order, widget.id, 'down')"
          :wide="columns === 12"
          :full="widgets.length >= maxWidgets"
          @action="(key) => onWidgetAction(widget, key)"
        />
      </template>
    </DashboardGrid>

    <!-- Dialogs: mounted always and toggled, the pattern Modal needs (it opens on a change of `open`). -->
    <NameDialog
      :open="nameDialog !== null"
      :title="nameDialogProps.title"
      :description="nameDialogProps.description"
      :initial-name="nameDialogProps.initialName"
      :initial-description="nameDialog === 'rename' ? description : ''"
      :with-description="nameDialog !== 'duplicate'"
      :submit-label="nameDialogProps.submit"
      :notes="nameDialogProps.notes"
      :busy="nameBusy"
      :error="nameError"
      @close="nameDialog = null"
      @submit="onName"
    />
    <DeleteDialog
      :open="deleting"
      :name="detail.data.value?.name ?? ''"
      :shared="(detail.data.value?.grantCount ?? 0) > 0"
      :busy="remove.isPending.value"
      :error="deleteError"
      @close="deleting = false"
      @confirm="onDelete"
    />
    <ConfirmDialog
      :open="confirmCancel"
      :title="t('dashboard.discard.title')"
      :message="t('dashboard.discard.message')"
      :confirm-label="t('dashboard.discard.confirm')"
      danger
      @close="confirmCancel = false"
      @confirm="() => { confirmCancel = false; draft.end() }"
    />
    <ConfirmDialog
      :open="pendingLeave !== null"
      :title="t('dashboard.leave.title')"
      :message="t('dashboard.leave.message')"
      :confirm-label="t('dashboard.leave.confirm')"
      danger
      @close="pendingLeave = null"
      @confirm="leaveAnyway"
    />
    <ConflictDialog
      :open="conflict !== null"
      :updated-by="conflict?.updatedBy ?? null"
      :updated-at="conflict?.updatedAt ?? null"
      :can-copy="canCreate"
      @close="conflict = null"
      @reload="reloadSaved"
      @copy="saveConflictAsCopy"
    />
    <DashboardSettingsDialog
      :open="settings"
      :description="draft.description"
      :refresh-minutes="draft.definition?.refreshMinutes ?? 0"
      :defaults="draft.definition?.defaults ?? {}"
      :current="view"
      @close="settings = false"
      @apply="onSettings"
    />
    <AddWidgetDialog
      :open="wizard.open"
      :widget="wizard.widget"
      :defaults="defaults"
      :url-lens="urlLens"
      :widget-count="widgets.length"
      :max-widgets="maxWidgets"
      @close="wizard = { open: false, widget: null }"
      @done="onWizard"
    />
    <VersionsDialog
      v-if="detail.data.value"
      :open="versionsOpen" :dashboard-id="detail.data.value.id" :revision="detail.data.value.revision"
      @close="versionsOpen = false"
      @look="(revision) => { versionsOpen = false; lookAt(revision) }"
    />
    <WallDialog
      :open="choosingWall" :list="list.data.value" :current="dashboardId !== null ? `/dashboards/${dashboardId}` : `/dashboards/templates/${template?.key ?? DEFAULT_TEMPLATE_KEY}`"
      @close="choosingWall = false" @start="showOnWall"
    />
    <ShareDialog
      v-if="detail.data.value"
      :open="sharing"
      :dashboard="detail.data.value"
      @close="sharing = false"
    />
    <ExportDialog
      :open="exporting !== null"
      :kind="exporting?.kind ?? 'png'"
      :widget-ids="exporting?.widgetIds ?? null"
      :dashboard-id="detail.data.value?.id ?? null"
      :name="name"
      :stored-name="storedName"
      :definition="definition"
      :lens="urlLens"
      @close="exporting = null"
    />
  </div>
</template>
