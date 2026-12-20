<script setup lang="ts">
import Notice from '@/design-system/Notice.vue'
import { param, useFilterAddress } from '@/lib/useFilterAddress'
import Checkbox from '@/design-system/Checkbox.vue'
import Select from '@/design-system/Select.vue'
import Field from '@/design-system/Field.vue'
import FilterResults from '@/design-system/FilterResults.vue'
import FilterBar from '@/design-system/FilterBar.vue'
import PageHeader from '@/design-system/PageHeader.vue'
import { I18nT, useI18n } from 'vue-i18n'
import { computed, reactive, ref, toRefs, watch } from 'vue'
import Card from '@/design-system/Card.vue'
import SegmentedControl from '@/design-system/SegmentedControl.vue'
import Button from '@/design-system/Button.vue'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import Pagination from '@/design-system/Pagination.vue'
import DeviceImage from './DeviceImage.vue'
import ImageCandidateCard from './ImageCandidateCard.vue'
import {
  CANDIDATE_PAGE_SIZE,
  useBulkApprove,
  useImageCandidates,
  useImageCandidateFacets,
  useCandidateDecision,
  useLiveImages,
  useLiveImageDecision,
  type BulkApproveResult,
  type CandidateFilters,
  type DeviceImageCandidate,
  type DeviceImageSummary,
  type FacetCount,
} from '@/api/deviceImageCandidates'
import { ApiError, apiUrl } from '@/api/client'
import { formatBytes, formatFull } from '@/lib/format'

const { t } = useI18n()

/**
 * Review images before they go live.
 *
 * **The current image stays live until somebody approves the candidate.** That is the whole point
 * of this screen: automatic sourcing put shop-shelf photographs and, once, a picture of an office
 * building into the catalogue, and the fix is not a better search but a person looking before
 * anything changes (ADR-011).
 *
 * Two queues, and they answer different questions.
 *
 * **Proposed** is "should this replace what is there" - a proposal nobody has acted on. Since the
 * curated package arrived it holds ~2,600 of them, so it is a workbench: filters, the models
 * with the most bindings first, and approve-what-you-have-checked in bulk.
 * **Current images** is "should this still be there" - the 84 pictures a script put into the
 * catalogue before any review step existed. Flagging those was not the same as giving anybody a
 * way to deal with them, and for an image with no proposal the candidate queue is simply empty.
 */
const tab = ref<'candidates' | 'current'>('candidates')

// ------------------------------------------------------------------ current images

const liveStatus = ref<'needs_review' | 'verified' | 'all'>('needs_review')
const livePage = ref(1)

const LIVE_STATUSES = [
  { value: 'needs_review' as const, get label() { return t('screens.devices.unverified2') } },
  { value: 'verified' as const, get label() { return t('screens.devices.verified') } },
  { value: 'all' as const, get label() { return t('dashboard.form.all') } },
]

function keep(image: DeviceImageSummary) {
  liveDecision.mutate({ modelKey: image.modelKey, decision: 'verify' })
}

function remove(image: DeviceImageSummary) {
  liveDecision.mutate({ modelKey: image.modelKey, decision: 'remove' })
}

function liveSrc(image: DeviceImageSummary): string {
  return apiUrl(
    `/api/v1/devices/image-candidates/current/${encodeURIComponent(image.modelKey)}`)
}

// ------------------------------------------------------------------ proposed: filters

const STATUSES = [
  { value: 'needs_review' as const, get label() { return t('screens.devices.awaitingReview') } },
  { value: 'approved' as const, get label() { return t('screens.devices.approved') } },
  { value: 'rejected' as const, get label() { return t('screens.devices.rejected') } },
  { value: 'all' as const, get label() { return t('dashboard.form.all') } },
]

const filters = reactive<CandidateFilters>({
  status: 'needs_review',
  brand: '',
  sourceType: '',
  onNetwork: null,
  warnings: 'any',
  sort: 'bindings',
})
const page = ref(1)

/** A checkbox, so "only off the network" is not offered: the warnings and sort cover that need. */
const onNetworkOnly = computed({
  get: () => filters.onNetwork === true,
  set: (value: boolean) => {
    filters.onNetwork = value ? true : null
  },
})

const hasNarrowingFilters = computed(() =>
  filters.brand !== '' || filters.sourceType !== '' || filters.onNetwork !== null
  || filters.warnings !== 'any')

const params = toRefs(filters)
watch(filters, () => { page.value = 1 }, { flush: 'sync' })
watch(liveStatus, () => { livePage.value = 1 }, { flush: 'sync' })
const currentPage = computed({
  get: () => tab.value === 'current' ? livePage.value : page.value,
  set: (value: number) => {
    if (tab.value === 'current') livePage.value = value
    else page.value = value
  },
})
const proposed = param(params.status, STATUSES.map(s => s.value))
const current = param(liveStatus, LIVE_STATUSES.map(s => s.value))
const queueStatus = () => tab.value === 'current' ? current : proposed
useFilterAddress({
  tab: param(tab, ['candidates', 'current']),
  status: {
    read: (q, k) => queueStatus().read(q, k),
    write: () => queueStatus().write(),
  },
  brand: param(params.brand), sourceType: param(params.sourceType),
  warnings: param(params.warnings, ['any', 'with', 'high', 'without']),
  onNetwork: param(onNetworkOnly), sort: param(params.sort, ['bindings', 'score']),
  page: param(currentPage),
})

const live = useLiveImages(liveStatus, livePage)
const liveDecision = useLiveImageDecision()

const liveItems = computed(() => live.data.value?.items ?? [])
const liveTotal = computed(() => live.data.value?.total ?? 0)

const queue = useImageCandidates(() => filters, page)
const facets = useImageCandidateFacets(() => filters.status)

const items = computed(() => queue.data.value?.items ?? [])
const total = computed(() => queue.data.value?.total ?? 0)

/** The cards on screen belong to the previous filters or page while the next ones load. */
const stale = computed(() => queue.isPlaceholderData.value)

const facetTotal = computed(() => facets.data.value?.total ?? null)

/**
 * A facet list that always contains the value in use. Switching status can leave the chosen
 * brand with no candidates; without this the select would show a blank rather than the filter
 * that is actually applied.
 */
function withCurrent(list: FacetCount[] | undefined, current: string): FacetCount[] {
  const values = list ?? []
  if (current === '' || values.some((f) => f.value === current)) return values
  return [{ value: current, count: 0 }, ...values]
}

const brandOptions = computed(() => withCurrent(facets.data.value?.brands, filters.brand))
const sourceOptions = computed(() => withCurrent(facets.data.value?.sourceTypes, filters.sourceType))

function counted(label: string, count: number | null | undefined): string {
  return count == null ? label : `${label} (${formatFull(count)})`
}

const warningOptions = computed(() => {
  const f = facets.data.value
  return [
    { value: 'any' as const, label: counted(t('screens.devices.withOrWithoutWarnings'), f?.total) },
    { value: 'with' as const, label: counted(t('screens.devices.withWarnings'), f?.withWarnings) },
    { value: 'high' as const, label: counted(t('phrases.highRisk'), f?.highWarnings) },
    {
      value: 'without' as const,
      label: counted(t('screens.devices.withoutWarnings'), f ? f.total - f.withWarnings : null),
    },
  ]
})

const chips = computed(() => [
  filters.brand && { text: filters.brand, remove: () => { filters.brand = '' } },
  filters.sourceType && { text: filters.sourceType, remove: () => { filters.sourceType = '' } },
  filters.warnings !== 'any' && {
    text: warningOptions.value.find(o => o.value === filters.warnings)!.label,
    remove: () => { filters.warnings = 'any' },
  },
  onNetworkOnly.value && { text: t('screens.devices.onTheNetworkOnly'), remove: () => { onNetworkOnly.value = false } },
])

// ------------------------------------------------------------------ proposed: selection

/**
 * Ids ticked on the page in view.
 *
 * Per page, on purpose: it is cleared on every page or filter change, and only ids of cards
 * currently on screen and awaiting review are ever sent. A person approves what they have seen,
 * never a selection that scrolled away three pages ago.
 */
const selected = ref(new Set<number>())

/** Per card, so one card's spinner does not run on all 48 Approve buttons. */
const pendingDecisions = ref(new Map<number, 'approve' | 'reject'>())

// A card whose own approve or reject is in flight is not selectable: "Approve selected" could
// otherwise send a candidate the reviewer is rejecting at that moment.
const reviewable = computed(() =>
  items.value.filter((c) => c.status === 'needs_review' && !pendingDecisions.value.has(c.id)))
const selectedItems = computed(() => reviewable.value.filter((c) => selected.value.has(c.id)))
const allSelected = computed(() =>
  reviewable.value.length > 0 && selectedItems.value.length === reviewable.value.length)
const someSelected = computed(() => selectedItems.value.length > 0 && !allSelected.value)

/**
 * Models with two of their candidates ticked. The server refuses such a batch outright - one
 * image would silently replace the other - so the button is disabled here first, with the reason.
 */
const duplicateModels = computed(() => {
  const byModel = new Map<string, DeviceImageCandidate[]>()
  for (const c of selectedItems.value) {
    byModel.set(c.modelKey, [...(byModel.get(c.modelKey) ?? []), c])
  }
  return [...byModel.values()].filter((group) => group.length > 1).map((group) => title(group[0]!))
})

const replacing = computed(() => selectedItems.value.filter((c) => c.currentStatus !== 'missing'))
const replacingVerified = computed(() =>
  replacing.value.filter((c) => c.currentStatus === 'verified').length)

function setSelected(id: number, value: boolean) {
  if (value) selected.value.add(id)
  else selected.value.delete(id)
}

function toggleAll(event: Event) {
  const checked = (event.target as HTMLInputElement).checked
  selected.value.clear()
  if (checked) for (const c of reviewable.value) selected.value.add(c.id)
}

function clearSelection() {
  selected.value.clear()
}

// ------------------------------------------------------------------ proposed: decisions

const decision = useCandidateDecision()
const bulk = useBulkApprove()

type Notice = { tone: 'success' | 'danger'; text: string }
const notice = ref<Notice | null>(null)

function title(c: DeviceImageCandidate): string {
  return `${c.brand} ${c.marketingName}`
}

/**
 * The message worth showing. ProblemDetails for validation and the batch conflict; the single
 * routes answer a conflict with `{ id, message }`, which is read too rather than shown as a bare
 * "Request failed with status 409".
 */
function describe(error: unknown): string {
  if (error instanceof ApiError) {
    const fields = error.fieldErrors.map((e) => e.message)
    if (fields.length) return fields.join(' ')
    const body = error.problem as { detail?: string; message?: string; title?: string } | null
    return body?.detail ?? body?.message ?? body?.title ?? error.message
  }
  return error instanceof Error ? error.message : t('dashboard.errors.somethingWrong')
}

/**
 * One card's decision, awaited on its own.
 *
 * Not mutate() with per-call callbacks: the 48 cards share one mutation observer, and a second
 * mutate() detaches it from the first - a reviewer clicking card B while A's request was in flight
 * never heard that A failed, and A's spinner never stopped. Each call's own promise settles.
 */
async function decide(candidate: DeviceImageCandidate, kind: 'approve' | 'reject', reason?: string) {
  notice.value = null
  pendingDecisions.value.set(candidate.id, kind)
  try {
    await decision.mutateAsync({ id: candidate.id, decision: kind, reason })
    selected.value.delete(candidate.id)
    notice.value = {
      tone: 'success',
      text: t(kind === 'approve' ? 'screens.devices.approvedModel' : 'screens.devices.rejectedModel', { model: title(candidate) }),
    }
  } catch (error) {
    notice.value = {
      tone: 'danger',
      text: t(kind === 'approve' ? 'screens.devices.failedApproval' : 'screens.devices.failedRejection', { model: title(candidate), error: describe(error) }),
    }
  } finally {
    pendingDecisions.value.delete(candidate.id)
  }
}

function approveSelected() {
  const ids = selectedItems.value.map((c) => c.id)
  if (ids.length === 0 || duplicateModels.value.length > 0) return

  notice.value = null
  bulk.mutate(ids, {
    onSuccess: (result: BulkApproveResult) => {
      selected.value.clear()
      const approved = formatFull(result.approved.length)
      const gone = result.notAwaitingReview.length
      const text = gone
        ? t('screens.devices.partialApproval', { approved, gone: formatFull(gone) }, gone)
        : t('screens.devices.approvedCount', { approved })
      notice.value = { tone: 'success', text }
    },
    onError: (error) => {
      notice.value = { tone: 'danger', text: t('screens.devices.nothingWasApproved', { v0: describe(error) }) }
    },
  })
}

/** Nothing can be decided on cards that are about to be replaced, or while a batch is running. */
const locked = computed(() => stale.value || bulk.isPending.value)

// ------------------------------------------------------------------ proposed: paging

const queueTop = ref<HTMLElement | null>(null)

function goToPage(next: number) {
  page.value = next
  // Next is at the bottom of 48 cards; the next page starts at the top - for the eye and for the
  // keyboard, whose focus otherwise stayed on Next below 48 cards it would have to tab back through.
  queueTop.value?.scrollIntoView({ block: 'start' })
  queueTop.value?.focus({ preventScroll: true })
}

watch(filters, () => {
  selected.value.clear()
  notice.value = null
})

watch(page, () => {
  selected.value.clear()
})

/**
 * Approving the whole of the last page empties it. Step back to the page that now is the last
 * rather than showing "nothing here" with candidates still in the queue.
 */
watch(
  () => queue.data.value,
  (data) => {
    if (!data || queue.isPlaceholderData.value) return
    const last = Math.max(1, Math.ceil(data.total / CANDIDATE_PAGE_SIZE))
    if (page.value > last) page.value = last
  },
)

const emptyMessage = computed(() => {
  if (hasNarrowingFilters.value) return t('screens.devices.noCandidatesMatchTheseFilters')
  if (filters.status === 'needs_review') {
    return t('screens.devices.nothingAwaitingReviewStageCandidatesWithThe')
  }
  return t('screens.devices.nothingInThisQueue')
})
</script>

<template>
  <div class="space-y-5">
    <PageHeader :title="t('settings.sections.deviceImages')" article="devices" :help="t('screens.devices.imagesProposedByTheSourcingToolAnd')">
      <template #actions>
        <SegmentedControl
          v-model="tab"
          :options="[
            { value: 'candidates', label: t('screens.devices.proposed') },
            { value: 'current', label: t('screens.devices.currentImages') },
          ]"
          :label="t('screens.devices.whichQueue')"
        />
      </template>
    </PageHeader>
    <template v-if="tab === 'current'">
      <FilterBar>
        <Field v-slot="{ control }" :label="t('screens.devices.whichImages')">
          <Select v-bind="control" v-model="liveStatus" :options="LIVE_STATUSES" />
        </Field>
      </FilterBar>
      <FilterResults :count="live.data.value?.total" :pending="live.isPlaceholderData.value" :failed="live.isError.value" :revision="live.dataUpdatedAt.value" />
    </template>

    <!-- ============================================================== Proposed -->
    <section v-if="tab === 'candidates'" class="space-y-3" :aria-label="t('screens.devices.proposedImages')">
      <div ref="queueTop" tabindex="-1" class="space-y-3 focus:outline-none">
        <FilterBar layout="images" :chips="chips">
          <Field v-slot="{ control }" :label="t('screens.devices.reviewStatus')">
            <Select v-bind="control" v-model="filters.status" :options="STATUSES" />
          </Field>
          <Field v-slot="{ control }" control-id="candidate-brand" :label="t('risk.columns.brand')">
            <Select v-bind="control" v-model="filters.brand">
              <option value="">{{ counted(t('screens.devices.allBrands'), facetTotal) }}</option>
              <option v-for="option in brandOptions" :key="option.value" :value="option.value">
                {{ option.value }} ({{ formatFull(option.count) }})
              </option>
            </Select>
          </Field>
          <Field v-slot="{ control }" control-id="candidate-source" :label="t('dashboard.catalogue.about.source')">
            <Select v-bind="control" v-model="filters.sourceType">
              <option value="">{{ counted(t('screens.devices.allSources'), facetTotal) }}</option>
              <option v-for="option in sourceOptions" :key="option.value" :value="option.value">
                {{ option.value }} ({{ formatFull(option.count) }})
              </option>
            </Select>
          </Field>
          <Field v-slot="{ control }" control-id="candidate-warnings" :label="t('screens.devices.warnings')">
            <Select v-bind="control" v-model="filters.warnings">
              <option v-for="option in warningOptions" :key="option.value" :value="option.value">
                {{ option.label }}
              </option>
            </Select>
          </Field>
          <template #check>
            <Checkbox v-model="onNetworkOnly" :label="counted(t('screens.devices.onTheNetworkOnly'), facets.data.value?.onNetwork)" />
          </template>
        </FilterBar>
        <FilterResults :count="queue.data.value?.total" :pending="stale" :failed="queue.isError.value" :revision="queue.dataUpdatedAt.value" />
        <div class="flex items-center justify-between gap-3">
          <p v-if="queue.data.value" class="tabular text-xs text-[var(--c-text-secondary)]">
            {{ t('screens.devices.candidateCount', { n: formatFull(total) }, total) }}
          </p>
          <Field v-slot="{ control }" control-id="candidate-sort" :label="t('screens.users.sort')" hide-label>
            <Select v-bind="control" v-model="filters.sort">
              <option value="bindings">{{ t('screens.devices.mostBindingsFirst') }}</option>
              <option value="score">{{ t('screens.devices.highestScoreFirst') }}</option>
            </Select>
          </Field>
        </div>
      </div>

      <!--
        Selection bar. Sticky under the app header: the button that acts on the selection has to
        be reachable from the bottom of 48 cards, not only from the top.
      -->
      <div
        v-if="reviewable.length > 0"
        class="sticky top-[var(--header-h)] z-5 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[var(--radius-lg)] border bg-[var(--c-surface)] px-3 py-2 shadow-[var(--shadow-sm)]"
      >
        <Checkbox
          :model-value="allSelected"
          :indeterminate="someSelected"
          :disabled="locked"
          @change="toggleAll"
          :label="t('screens.devices.selectAllOnThisPage')"
        />

        <p class="tabular text-xs text-[var(--c-text-secondary)]" aria-live="polite">
          {{ t('screens.devices.selection', { n: formatFull(selectedItems.length) }) }}
        </p>

        <Notice v-if="duplicateModels.length" tone="danger">
          {{ t('screens.devices.duplicateSelection', { models: duplicateModels.join(t('lists.separator')) }) }}
        </Notice>
        <p v-else-if="replacing.length" class="text-2xs text-[var(--c-text-muted)]">
          {{ t(replacingVerified ? 'screens.devices.replacesVerified' : 'screens.devices.replacesCurrent',
            { n: formatFull(replacing.length), verified: formatFull(replacingVerified) }, replacing.length) }}
        </p>

        <div class="ms-auto flex items-center gap-2">
          <Button variant="ghost" size="sm" :disabled="selectedItems.length === 0" @click="clearSelection">
            {{ t('dateField.clear') }}
          </Button>
          <Button
            variant="primary"
            size="sm"
            :pending="bulk.isPending.value"
            :disabled="selectedItems.length === 0 || duplicateModels.length > 0 || stale"
            @click="approveSelected"
          >
            {{ t('screens.devices.approveCount', { n: formatFull(selectedItems.length) }) }}
          </Button>
        </div>
      </div>
      <!-- Held while the queue loads, in the bar's shape, so the cards do not drop when it comes (R43). -->
      <div v-else-if="queue.isPending.value" class="flex h-[3.125rem] animate-pulse items-center rounded-[var(--radius-lg)] border bg-[var(--c-surface)] px-3" aria-hidden="true">
        <span class="h-3 w-48 rounded bg-[var(--c-surface-sunken)]" />
      </div>

      <!--
        Announced from one live region that is always there: a role="status" element inserted
        together with its text is often not read out at all. The visible notice is separate.
      -->
      <p class="sr-only" role="status" aria-live="polite">{{ notice?.tone === 'success' ? notice.text : '' }}</p>
      <p class="sr-only" role="alert">{{ notice?.tone === 'danger' ? notice.text : '' }}</p>
      <p
        v-if="notice"
        class="rounded-[var(--radius-md)] border px-3 py-2 text-xs"
        :class="notice.tone === 'danger'
          ? 'border-[var(--c-danger)] bg-[var(--c-danger-subtle)] text-[var(--c-text)]'
          : 'border-[var(--c-success)] bg-[var(--c-success-subtle)] text-[var(--c-text)]'"
        aria-hidden="true"
      >
        {{ notice.text }}
      </p>

      <AsyncBoundary
        :is-loading="queue.isPending.value"
        :is-error="queue.isError.value"
        :error="queue.error.value"
        :is-empty="items.length === 0"
        :empty-message="emptyMessage"
        :min-height="queue.isPending.value ? '35rem' : '14rem'"
        @retry="queue.refetch()"
      >
        <!--
          Equal-height cards: grid items stretch, and each card is a column whose decision bar is
          its footer, so a row of cards ends on one line however much evidence each one carries.
        -->
        <div
          class="grid grid-cols-1 gap-4 transition-opacity sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
          :class="stale ? 'opacity-60' : ''"
          :aria-busy="stale"
        >
          <ImageCandidateCard
            v-for="candidate in items"
            :key="candidate.id"
            :candidate="candidate"
            :selected="selected.has(candidate.id)"
            :locked="locked"
            :pending="pendingDecisions.get(candidate.id) ?? null"
            @update:selected="setSelected(candidate.id, $event)"
            @approve="decide(candidate, 'approve')"
            @reject="decide(candidate, 'reject', $event)"
          />
        </div>

        <Pagination
          v-if="total > CANDIDATE_PAGE_SIZE"
          :page="page"
          :page-size="CANDIDATE_PAGE_SIZE"
          :total="total"
          :loading="stale"
          @update:page="goToPage"
        />
      </AsyncBoundary>
    </section>

    <!--
      ============================================================== Current images
      A grid rather than a comparison, because there is nothing to compare against - the
      question is only whether this picture should stay.
    -->
    <AsyncBoundary
      v-else
      :is-loading="live.isPending.value"
      :is-error="live.isError.value"
      :error="live.error.value"
      :is-empty="liveItems.length === 0"
      :empty-message="t('screens.devices.noImagesInThisState')"
      min-height="14rem"
      @retry="live.refetch()"
    >
      <div class="space-y-4">
        <p class="text-xs text-[var(--c-text-muted)]">
          {{ t('screens.devices.liveCount', { n: formatFull(liveTotal) }, liveTotal) }}
          <template v-if="liveStatus === 'needs_review'">
            <I18nT keypath="screens.devices.reviewImages" scope="global">
              <template #keep><strong>{{ t('screens.devices.keep') }}</strong></template>
              <template #remove><strong>{{ t('actions.remove') }}</strong></template>
            </I18nT>
          </template>
        </p>

        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" :class="{ 'opacity-60': live.isPlaceholderData.value }" :inert="live.isPlaceholderData.value">
          <Card v-for="image in liveItems" :key="image.modelKey">
            <div class="mx-auto size-36">
              <DeviceImage
                :tac="image.modelKey"
                :has-image="true"
                :src="liveSrc(image)"
                :name="image.brand"
                size="lg"
              />
            </div>

            <p class="mt-2 text-sm font-semibold" :title="`${image.brand} ${image.marketingName}`">
              <bdi class="truncate-name">{{ image.brand }} {{ image.marketingName }}</bdi>
            </p>

            <p class="mt-0.5 text-2xs text-[var(--c-text-muted)]">
              {{ image.sourceType }}
              <template v-if="image.sourceDomain"> · {{ image.sourceDomain }}</template>
              · {{ formatBytes(image.byteSize) }}
            </p>

            <p
              v-if="image.status === 'verified'"
              class="mt-0.5 text-2xs text-[var(--c-success-text)]"
            >
              <I18nT v-if="image.verifiedBy" keypath="screens.devices.verifiedBy" scope="global">
                <template #actor><bdi>{{ image.verifiedBy }}</bdi></template>
              </I18nT>
              <template v-else>{{ t('screens.security.verified') }}</template>
            </p>
            <p v-else class="mt-0.5 text-2xs text-[var(--c-warning-text)]">
              {{ t('screens.devices.nobodyHasCheckedThis') }}
            </p>

            <div v-if="image.status !== 'verified'" class="mt-2.5 flex gap-2">
              <Button variant="primary" :pending="liveDecision.isPending.value" @click="keep(image)">
                {{ t('screens.devices.keep') }}
              </Button>
              <Button variant="danger" :pending="liveDecision.isPending.value" @click="remove(image)">
                {{ t('actions.remove') }}
              </Button>
            </div>
            <div v-else class="mt-2.5">
              <Button variant="ghost" :pending="liveDecision.isPending.value" @click="remove(image)">
                {{ t('actions.remove') }}
              </Button>
            </div>
          </Card>
        </div>

        <Pagination
          v-if="liveTotal > 24"
          :page="livePage"
          :page-size="24"
          :total="liveTotal"
          @update:page="livePage = $event"
        />
      </div>
    </AsyncBoundary>
  </div>
</template>
