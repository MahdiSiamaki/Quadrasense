<script setup lang="ts">
import Notice from '@/design-system/Notice.vue'
import Checkbox from '@/design-system/Checkbox.vue'
/**
 * Exporting a dashboard (ADR-016 §11): an image (PNG), a printout the browser can save as PDF, or the
 * data as CSV.
 *
 * Nothing is exported from what the browser happens to hold. The server prepares every export: it
 * checks access, data.export and each widget's own permission, loads each permitted aggregate itself
 * and audits it. An image or printout is then drawn from that data, in a light report style, by the
 * same widget components; a CSV is written by the server, with formula neutralisation.
 *
 * What cannot be included is said before anything is produced - a widget the person may not use, a
 * source not ready, a risk list that runs only on request - and the person chooses to leave it out
 * or show it as a card that says why. Never a silently incomplete export.
 */
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toBlob } from 'html-to-image'
import { downloadWidgetCsv, prepareSnapshot, type DashboardSnapshot } from '@/api/dashboards'
import { saveFile } from '@/api/client'
import Button from '@/design-system/Button.vue'
import Modal from '@/design-system/Modal.vue'
import SegmentedControl from '@/design-system/SegmentedControl.vue'
import { clearChartColorCache } from '@/lib/chart-colors'
import { reportText } from '@/i18n/service'
import { formatFull } from '@/lib/format'
import { EXPORT_PIXEL_RATIO } from '@/lib/report-mode'
import { getWidget } from '../registry'
import { cardTitle } from '../registry/words'
import { readingOrder } from '../composables/layout'
import { csvMessage, fitReport, imagePages, showImagePage } from '../composables/reportFit'
import type { DashboardDefinition, DashboardLens } from '../types/definition'
import { NAMED_BY_STATUS } from '../types/widget'
import { problemText } from './apiProblem'
import ReportView from './ReportView.vue'

export type ExportKind = 'png' | 'print' | 'csv'

const props = defineProps<{
  open: boolean
  kind: ExportKind
  /** Preselected widgets; all when null. */
  widgetIds: string[] | null
  dashboardId: number | null
  /** What the page calls it: the report's heading. */
  name: string
  /** What it is called whatever the reader's language: for the server, and in a file's name. */
  storedName: string
  definition: DashboardDefinition | null
  lens: DashboardLens
}>()

const emit = defineEmits<{ close: [] }>()

const { t } = useI18n()

type Phase = 'choose' | 'preparing' | 'review' | 'producing' | 'done'

const kind = ref<ExportKind>('png')
const phase = ref<Phase>('choose')
const chosen = ref<string[]>([])
const snapshot = ref<DashboardSnapshot | null>(null)
const showUnavailable = ref(false)
const error = ref<unknown>(null)
/** What came of it, put into words where it is drawn. */
const message = ref<(() => string) | null>(null)
let abort: AbortController | null = null

const widgets = computed(() => (props.definition ? readingOrder(props.definition.widgets) : []))

watch(
  () => props.open,
  (open) => {
    if (!open) return
    kind.value = props.kind
    phase.value = 'choose'
    chosen.value = props.widgetIds ?? widgets.value.map((w) => w.id)
    snapshot.value = null
    showUnavailable.value = false
    error.value = null
    message.value = null
  },
)

const kindOptions = computed(() => [
  { value: 'png' as const, label: t('dashboard.menu.png') },
  { value: 'print' as const, label: t('dashboard.menu.print') },
  { value: 'csv' as const, label: t('dashboard.exporting.csv') },
])

const csvable = computed(() => new Set(widgets.value.filter((w) => getWidget(w.type)?.exports.csv).map((w) => w.id)))
const selectable = computed(() => (kind.value === 'csv' ? widgets.value.filter((w) => csvable.value.has(w.id)) : widgets.value))

function toggle(id: string, on: boolean) {
  chosen.value = on ? [...new Set([...chosen.value, id])] : chosen.value.filter((x) => x !== id)
}

const selected = computed(() => chosen.value.filter((id) => selectable.value.some((w) => w.id === id)))

function title(id: string) {
  const w = widgets.value.find((x) => x.id === id)
  return w ? cardTitle(w) : id
}

/** A widget's part of a file name: what it is stored as. */
function fileTitle(id: string) {
  const w = widgets.value.find((x) => x.id === id)
  return w?.title ?? w?.type ?? id
}

const unavailable = computed(() => (snapshot.value?.widgets ?? []).filter((w) => w.status !== 'ok' && selected.value.includes(w.id)))
const includable = computed(() => (snapshot.value?.widgets ?? []).filter((w) => w.status === 'ok' && selected.value.includes(w.id)))

async function prepare() {
  if (!props.definition || !selected.value.length) return
  error.value = null
  message.value = null
  abort?.abort()
  abort = new AbortController()

  if (kind.value === 'csv') {
    phase.value = 'producing'
    try {
      const file = await downloadWidgetCsv(
        { dashboardId: props.dashboardId, name: props.storedName, definition: props.definition, lens: props.lens, widgetIds: selected.value },
        abort.signal,
      )
      const asked = selected.value.length
      const name = slug(props.storedName)
      saveFile(file, asked === 1 ? `${name}-${slug(fileTitle(selected.value[0]!))}.csv` : `${name}.zip`)
      message.value = () => csvMessage(asked, file.included ?? null, file.requested ?? null)
      phase.value = 'done'
    } catch (e) {
      error.value = e
      phase.value = 'choose'
    }
    return
  }

  phase.value = 'preparing'
  try {
    snapshot.value = await prepareSnapshot(
      {
        dashboardId: props.dashboardId,
        name: props.storedName,
        definition: props.definition,
        lens: props.lens,
        widgetIds: selected.value,
        purpose: kind.value,
      },
      abort.signal,
    )
    phase.value = 'review'
  } catch (e) {
    error.value = e
    phase.value = 'choose'
  }
}

// ---------------------------------------------------------------- rendering

const rendering = ref(false)
const pages = ref<string[][]>([])
const host = ref<HTMLElement | null>(null)

/**
 * The tallest an image page may be, in CSS pixels. Captured at twice that, it stays under the 16,384 pixels a
 * canvas may have; past that html-to-image shrinks the whole image to fit, quietly blurring every page.
 */
const MAX_PAGE_PX = 7000

/** Lays the rendered report out for a copy that cannot scroll, then waits for the charts to redraw at their new sizes. */
async function fitAndSettle() {
  if (host.value) fitReport(host.value)
  await settled()
}

/** The report is drawn light, whatever the app's theme, then the theme is put back. */
async function withLightTheme<T>(work: () => Promise<T>): Promise<T> {
  const root = document.documentElement
  const before = root.dataset['theme']
  root.dataset['themeSwitching'] = ''
  root.dataset['theme'] = 'light'
  clearChartColorCache()
  try {
    return await work()
  } finally {
    if (before) root.dataset['theme'] = before
    else delete root.dataset['theme']
    clearChartColorCache()
    void document.body?.offsetWidth
    delete root.dataset['themeSwitching']
  }
}

/** Charts draw on mount and on their container's first size; give them two frames and a moment. */
async function settled() {
  await nextTick()
  await new Promise((r) => setTimeout(r, 400))
}

/** A name as part of a file's: letters of any script and figures, and the joiner Persian words are written with. */
function slug(text: string) {
  return text.toLowerCase().replace(/[^\p{L}\p{N}\u200c]+/gu, '-').replace(/^-|-$/g, '') || 'dashboard'
}

async function produce() {
  if (!snapshot.value) return
  const ids = (showUnavailable.value ? selected.value : includable.value.map((w) => w.id))
  if (!ids.length) {
    message.value = () => t('dashboard.exporting.nothingLeft')
    return
  }
  phase.value = 'producing'
  error.value = null
  try {
    await withLightTheme(async () => {
      if (kind.value === 'print') {
        pages.value = [ids]
        rendering.value = true
        await settled()
        await fitAndSettle()
        await new Promise<void>((resolve) => {
          window.addEventListener('afterprint', () => resolve(), { once: true })
          window.print()
          // Some browsers do not fire afterprint for a cancelled dialog; do not wait for ever.
          setTimeout(resolve, 60_000)
        })
      } else {
        // Drawn whole first, so the pages are cut where the cards really end rather than where the grid
        // said they would: a card grows with its content, and the estimate was what kept a page in bounds.
        pages.value = [readingOrder(widgets.value.filter((w) => ids.includes(w.id))).map((w) => w.id)]
        rendering.value = true
        await settled()
        await fitAndSettle()
        const whole = host.value?.querySelector<HTMLElement>('.report-view')
        if (whole) {
          const split = imagePages(whole, MAX_PAGE_PX)
          if (split.length > 1) {
            pages.value = split.map(page => page.ids)
            await settled()
            host.value?.querySelectorAll<HTMLElement>('.report-view').forEach((report, index) => {
              showImagePage(report, split[index]!)
            })
            await fitAndSettle()
          }
        }
        const nodes = [...(host.value?.querySelectorAll<HTMLElement>('.report-view') ?? [])]
        // Refuse an indivisible oversize item before saving any part instead of blurring or
        // truncating it silently. Leave some headroom above the planning limit for wrapping.
        if (nodes.some(node => node.scrollHeight * EXPORT_PIXEL_RATIO > 16_384)) {
          throw new Error(t('dashboard.exporting.noImage'))
        }
        for (const [index, node] of nodes.entries()) {
          const blob = await toBlob(node, { pixelRatio: EXPORT_PIXEL_RATIO, backgroundColor: '#ffffff', cacheBust: true })
          if (!blob) throw new Error(t('dashboard.exporting.noImage'))
          const suffix = nodes.length > 1 ? `-part${index + 1}` : ''
          saveFile({ blob, filename: null }, `${slug(props.storedName)}${suffix}.png`)
        }
      }
    })
    const images = pages.value.length
    message.value =
      kind.value === 'print'
        ? () => t('dashboard.exporting.printed')
        : images > 1
          ? () => t('dashboard.exporting.savedParts', { n: formatFull(images) })
          : () => t('dashboard.exporting.savedImage')
    phase.value = 'done'
  } catch (e) {
    error.value = e
    phase.value = 'review'
  } finally {
    rendering.value = false
  }
}

function close() {
  abort?.abort()
  emit('close')
}

/** What a kind of export says of itself: what it holds, what is in its files, what it is doing, its buttons. */
const words = computed(() => {
  const csv = kind.value === 'csv'
  return {
    note: csv ? t('dashboard.exporting.csvNote') : t('dashboard.exporting.reportNote'),
    scope: csv ? t('dashboard.exporting.csvScope') : t('dashboard.exporting.reportScope'),
    producing: csv ? t('dashboard.exporting.writing') : t('dashboard.exporting.drawing'),
    prepare: csv ? t('actions.download') : t('dashboard.exporting.prepare'),
    produce: kind.value === 'print' ? t('actions.print') : t('dashboard.exporting.saveImage'),
    close: phase.value === 'done' ? t('common.close') : t('actions.cancel'),
  }
})
</script>

<template>
  <Modal
    :open="open"
    size="lg"
    :title="t('dashboard.exporting.title')"
    :description="words.note"
    :busy="phase === 'preparing' || phase === 'producing'"
    @close="close"
  >
    <div class="flex flex-col gap-4 text-sm">
      <SegmentedControl
        v-if="phase === 'choose'"
        v-model="kind"
        :options="kindOptions"
        :label="t('dashboard.exporting.as')"
      />

      <template v-if="phase === 'choose'">
        <fieldset class="flex flex-col gap-1">
          <legend class="mb-1 text-xs font-medium text-[var(--c-text-secondary)]">{{ t('dashboard.exporting.widgets') }}</legend>
          <Checkbox
            v-for="w in selectable"
            :key="w.id"
            :model-value="chosen.includes(w.id)"
            @change="toggle(w.id, ($event.target as HTMLInputElement).checked)"
          >
            <bdi>{{ title(w.id) }}</bdi>
          </Checkbox>
          <p v-if="kind === 'csv' && selectable.length < widgets.length" class="mt-1 text-2xs text-[var(--c-text-muted)]">
            {{ t('dashboard.exporting.notInCsv') }}
          </p>
        </fieldset>
        <p class="text-2xs text-[var(--c-text-muted)]">{{ words.scope }}</p>
      </template>

      <p v-else-if="phase === 'preparing'" aria-live="polite">{{ t('dashboard.exporting.preparing') }}</p>

      <template v-else-if="phase === 'review' && snapshot">
        <p>{{ t('dashboard.exporting.ready', { ready: formatFull(includable.length), n: formatFull(selected.length) }, selected.length) }}</p>
        <div v-if="unavailable.length" class="flex flex-col gap-2 rounded-[var(--radius-md)] border px-3 py-2">
          <p class="text-xs font-medium">{{ t('dashboard.exporting.cannot') }}</p>
          <ul class="space-y-1 text-xs">
            <li v-for="w in unavailable" :key="w.id">
              <strong><bdi>{{ title(w.id) }}</bdi></strong>
              -
              <template v-if="NAMED_BY_STATUS.has(w.status)">{{ t(`dashboard.exporting.reasons.${w.status}`) }}</template>
              <bdi v-else-if="w.reason">{{ reportText(w.reason) }}</bdi>
              <template v-else-if="w.status === 'forbidden'">{{ t('dashboard.exporting.reasons.forbidden') }}</template>
              <template v-else>{{ t('dashboard.exporting.reasons.other') }}</template>
            </li>
          </ul>
          <Checkbox v-model="showUnavailable" :label="t('dashboard.exporting.showUnavailable')" />
        </div>
      </template>

      <p v-else-if="phase === 'producing'" aria-live="polite">{{ words.producing }}</p>

      <Notice v-if="message">{{ message() }}</Notice>
      <Notice v-if="error" tone="danger"><bdi>{{ problemText(error) }}</bdi></Notice>
    </div>

    <template #actions>
      <Button variant="ghost" :disabled="phase === 'preparing' || phase === 'producing'" @click="close">{{ words.close }}</Button>
      <Button v-if="phase === 'choose'" variant="primary" :disabled="!selected.length || !definition" @click="prepare">
        {{ words.prepare }}
      </Button>
      <Button v-else-if="phase === 'review'" variant="primary" :disabled="!includable.length && !showUnavailable" @click="produce">
        {{ words.produce }}
      </Button>
    </template>
  </Modal>

  <!-- Off screen while drawing; for print, the only thing @media print shows. -->
  <Teleport to="body">
    <div
      v-if="rendering && snapshot && definition"
      ref="host"
      class="print-host pointer-events-none fixed top-0 start-[-20000px] flex flex-col gap-8 bg-white"
      aria-hidden="true"
      data-theme="light"
    >
      <ReportView
        v-for="(page, index) in pages"
        :key="`${pages.length}-${index}`"
        :name="name"
        :snapshot="snapshot"
        :definition="definition"
        :url-lens="lens"
        :widget-ids="page"
        :show-unavailable="showUnavailable"
        :page="{ index: index + 1, count: pages.length }"
        :variant="kind === 'print' ? 'print' : 'image'"
      />
    </div>
  </Teleport>
</template>
