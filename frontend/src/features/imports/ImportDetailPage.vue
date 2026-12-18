<script setup lang="ts">
import StoredText from '@/i18n/StoredText.vue'
import { I18nT, useI18n } from 'vue-i18n'
import { computed, ref, watch } from 'vue'
import Button from '@/design-system/Button.vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import Card from '@/design-system/Card.vue'
import Modal from '@/design-system/Modal.vue'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import DateText from '@/design-system/DateText.vue'
import StatusBadge from '@/design-system/StatusBadge.vue'
import ImportProgressPanel from './ImportProgressPanel.vue'
import EventTimeline from '@/design-system/EventTimeline.vue'
import FilePreview from './FilePreview.vue'
import {
  useImportDetail,
  useQuarantineSamples,
  useImportActions,
  useStageDurations,
} from './useImportQueries'
import { isTerminal, isRunning } from '@/api/imports'
import { ApiError } from '@/api/client'
import { formatBytes, formatDuration, formatFull } from '@/lib/format'

const { t } = useI18n()

/**
 * One import, in full.
 *
 * The page answers three questions in the order they get asked: did it work, what happened
 * while it ran, and what exactly was wrong with the rows that did not make it. Lineage — what
 * this import replaced and what replaced it — sits with the file facts, because it is a
 * property of the data, not of the run.
 */
const route = useRoute()
const router = useRouter()
const jobId = computed(() => Number(route.params['jobId']))

const detail = useImportDetail(jobId)
const { cancel, reprocess } = useImportActions()

const openRule = ref<number | null>(null)
const confirmingRepeat = ref(false)

// The page is reused when a lineage link leads to another job, and an open rule belongs to the
// job it was opened on: carried over, it asked the new job for a summary id that is not its own.
watch(jobId, () => {
  openRule.value = null
  confirmingRepeat.value = false
})
const showPreview = ref(false)
const samples = useQuarantineSamples(jobId, openRule)

const summary = computed(() => detail.data.value?.summary)
const typicals = useStageDurations(() => summary.value?.sourceCode)

const running = computed(() => (summary.value ? !isTerminal(summary.value.status) : false))

/*
 * Cancel. Offered while the server says it would be taken (`cancellable`), and asked about first:
 * stopping a running import removes what it loaded, and a file replacing a day already in the
 * system has removed that day before loading - so the day stays empty until it is imported
 * again. Past the point where stopping would leave work half-done the button gives way to a line
 * saying why; a cancel asked for shows as stopping until the worker has acted on it.
 */
const confirmingCancel = ref(false)
const stopping = computed(() => !!summary.value?.cancelRequested && running.value)
const pastCancelPoint = computed(
  () => !!summary.value && running.value && !summary.value.cancellable && !stopping.value,
)
const waiting = computed(() => !!summary.value && running.value && !isRunning(summary.value.status))
const cancelError = computed(() => {
  const error = cancel.error.value
  if (!error) return null
  return error instanceof ApiError ? (error.problem?.detail ?? error.message) : t('screens.imports.theCancelWasNotTaken')
})

function confirmCancel() {
  cancel.mutate(jobId.value, { onSettled: () => (confirmingCancel.value = false) })
}

/** "Import again" opens the import it queued, rather than leaving the reader on the old one. */
function importAgain() {
  if (!confirmingRepeat.value || reprocess.isPending.value) return
  reprocess.mutate(jobId.value, {
    onSettled: () => (confirmingRepeat.value = false),
    onSuccess: (queued) => void router.push(`/imports/${queued.jobId}`),
  })
}

/** Row counts, only the ones that carry information for this particular job. */
const counters = computed(() => {
  const s = summary.value
  if (!s) return []

  return [
    { get label() { return t('screens.imports.rowsRead') }, value: formatFull(s.rowsInput) },
    { get label() { return t('screens.imports.rowsImported') }, value: formatFull(s.rowsInserted) },
    ...(s.rowsInvalid > 0 ? [{ get label() { return t('imports.status.Quarantined') }, value: formatFull(s.rowsInvalid), warn: true }] : []),
    { get label() { return t('screens.imports.attempt') }, value: String(s.attempt) },
    { get label() { return t('screens.imports.duration') }, value: formatDuration(s.durationMs) },
  ]
})

function toggleRule(summaryId: number) {
  openRule.value = openRule.value === summaryId ? null : summaryId
}
</script>

<template>
  <div class="space-y-5">
    <RouterLink
      to="/imports"
      class="inline-flex items-center gap-1 text-xs font-medium text-[var(--c-text-secondary)] hover:text-[var(--c-text)]"
    >
      {{ t('screens.imports.importCenter') }}
    </RouterLink>

    <AsyncBoundary
      :is-loading="detail.isPending.value"
      :is-error="detail.isError.value"
      :error="detail.error.value"
      min-height="24rem"
      @retry="detail.refetch()"
    >
      <div v-if="detail.data.value && summary" class="space-y-5">
        <!-- Heading -->
        <header class="flex flex-wrap items-start justify-between gap-4">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <h1 class="text-lg font-semibold tracking-tight wrap-anywhere">
                <bdi>{{ summary.originalFileName }}</bdi>
              </h1>
              <StatusBadge :status="summary.status" />
              <span
                v-if="summary.isEffective"
                class="rounded-full bg-[var(--c-success-subtle)] px-2 py-0.5 text-2xs font-medium text-[var(--c-success-text)]"
                :title="t('screens.imports.thisImportIsTheOneCurrentlyIn')"
              >
                {{ t('screens.imports.inEffect') }}
              </span>
            </div>
            <!--
              "SQM · Oct 3, 2026 · 337.0 MB": a file with no business day leaves the day out, not a dash.
              wrap-anywhere: a user name has no length limit and must not widen a phone's page.
            -->
            <p class="mt-1 text-sm wrap-anywhere text-[var(--c-text-secondary)]">
              {{ summary.sourceCode }}<template v-if="summary.businessDate"> · <DateText :value="summary.businessDate" /></template>
              · {{ formatBytes(summary.fileBytes) }}
              · <I18nT keypath="screens.imports.uploader" scope="global">
                <template #actor><bdi>{{ summary.createdBy }}</bdi></template>
              </I18nT>
            </p>
          </div>

          <div class="flex shrink-0 gap-2">
            <Button
              v-if="running && summary.cancellable && !stopping"
              variant="danger"
              size="sm"
              @click="confirmingCancel = true"
            >
              {{ t('actions.cancel') }}
            </Button>
            <Button v-if="stopping" variant="danger" size="sm" pending>{{ t('screens.imports.stopping') }}</Button>
            <Button
              v-if="!running && detail.data.value.isBlobPresent"
              size="sm"
              :pending="reprocess.isPending.value"
              @click="confirmingRepeat = true"
            >
              {{ t('screens.imports.importAgain') }}
            </Button>
          </div>
        </header>

        <p
          v-if="pastCancelPoint"
          class="rounded-[var(--radius-md)] border px-3 py-2 text-xs text-[var(--c-text-secondary)]"
        >
          {{
            summary.sourceCode === 'TAC'
              ? t('screens.imports.thisImportIsRegisteringItsTACVersion')
              : t('screens.imports.thisImportHasLoadedItsDataAnd')
          }}
        </p>
        <p
          v-if="cancelError"
          class="rounded-[var(--radius-md)] border border-[var(--c-danger)] bg-[var(--c-danger-subtle)] px-3 py-2 text-xs text-[var(--c-danger-text)]"
          role="alert"
        >
          {{ cancelError }}
        </p>

        <Modal
          v-if="confirmingRepeat"
          open
          :title="t('screens.imports.repeatTitle')"
          size="sm"
          :busy="reprocess.isPending.value"
          @close="confirmingRepeat = false"
        >
          <div class="space-y-2 text-sm">
            <p>{{ t('screens.imports.repeatHistory') }}</p>
            <I18nT
              v-if="summary.businessDate && (summary.isEffective || detail.data.value.hasEffectiveDay)"
              keypath="screens.imports.repeatDay"
              tag="p"
              scope="global"
            >
              <template #date><DateText :value="summary.businessDate" /></template>
            </I18nT>
            <p v-if="summary.finishedAt && summary.durationMs !== null">
              {{ t('screens.imports.repeatDuration', { duration: formatDuration(summary.durationMs) }) }}
            </p>
          </div>
          <template #actions>
            <Button variant="ghost" :disabled="reprocess.isPending.value" @click="confirmingRepeat = false">
              {{ t('actions.cancel') }}
            </Button>
            <Button variant="primary" :pending="reprocess.isPending.value" @click="importAgain">
              {{ t('screens.imports.importAgain') }}
            </Button>
          </template>
        </Modal>

        <Modal
          :open="confirmingCancel"
          :title="t('screens.imports.cancelThisImport')"
          size="sm"
          :busy="cancel.isPending.value"
          @close="confirmingCancel = false"
        >
          <p v-if="waiting" class="text-sm">
            {{ t('screens.imports.itHasNotStartedSoItSimply') }}
          </p>
          <p v-else class="text-sm">
            {{ t('screens.imports.itStopsWithinAFewSecondsAnd') }}
          </p>

          <template #actions>
            <Button variant="ghost" :disabled="cancel.isPending.value" @click="confirmingCancel = false">
              {{ t('screens.imports.keepIt') }}
            </Button>
            <Button variant="danger" :pending="cancel.isPending.value" @click="confirmCancel">
              {{ t('screens.imports.cancelTheImport') }}
            </Button>
          </template>
        </Modal>

        <!-- Live progress. Only while something is actually happening; a finished job showing a
             full progress bar adds nothing the status badge has not already said. -->
        <Card v-if="running">
          <ImportProgressPanel
            :summary="summary"
            :progress="detail.data.value.progress"
            :typicals="typicals.data.value"
          />
        </Card>

        <div
          v-if="summary.errorSummary"
          class="rounded-[var(--radius-md)] border border-[var(--c-danger)] bg-[var(--c-danger-subtle)] p-4"
          role="alert"
        >
          <p class="text-sm font-semibold">{{ t('screens.imports.whyItFailed') }}</p>
          <p class="mt-1 text-sm wrap-anywhere"><StoredText source="import" :text="summary.errorSummary" /></p>
        </div>

        <!-- Counters -->
        <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <Card v-for="counter in counters" :key="counter.label">
            <p class="text-xs text-[var(--c-text-muted)]">{{ counter.label }}</p>
            <p
              class="tabular mt-0.5 text-lg font-semibold tracking-tight"
              :style="counter.warn ? { color: 'var(--c-warning-text)' } : undefined"
            >
              {{ counter.value }}
            </p>
          </Card>
        </div>

        <!--
          minmax(0, 1fr) and min-w-0: a bare 1fr track is at least as wide as its content, so the
          preview of a 26-column TAC file widened the column instead of scrolling inside its card.
        -->
        <div class="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div class="min-w-0 space-y-5">
            <Card :title="t('screens.imports.theFileAsDelivered')" :subtitle="t('screens.imports.theFirstRowsExactlyAsTheyArrived')">
              <template #actions>
                <button
                  type="button"
                  class="text-xs font-medium text-[var(--c-accent)] hover:underline"
                  :aria-expanded="showPreview"
                  @click="showPreview = !showPreview"
                >
                  {{ showPreview ? t('dashboard.form.hideUnknown') : t('screens.imports.showFirstRows') }}
                </button>
              </template>
              <FilePreview :job-id="jobId" :open="showPreview" />
              <p v-if="!showPreview" class="text-xs text-[var(--c-text-muted)]">
                {{ t('screens.imports.notLoadedUntilAskedForTheseFiles') }}
              </p>
            </Card>

            <Card :title="t('screens.imports.whatHappened')" :subtitle="t('screens.imports.recordedByTheWorkerAsItRan')">
              <EventTimeline :events="detail.data.value.events" />
            </Card>

            <Card
              v-if="detail.data.value.quarantine.length"
              :title="t('screens.imports.quarantine')"
              :subtitle="t('screens.imports.rowsGroupedByTheRuleTheyBroke')"
              flush
            >
              <ul>
                <li
                  v-for="group in detail.data.value.quarantine"
                  :key="group.summaryId"
                  class="border-b last:border-0"
                >
                  <button
                    type="button"
                    class="flex w-full items-start gap-3 px-4 py-3 text-start hover:bg-[var(--c-surface-hover)]"
                    :aria-expanded="openRule === group.summaryId"
                    @click="toggleRule(group.summaryId)"
                  >
                    <span
                      class="mt-1 size-2 shrink-0 rounded-full"
                      :style="{
                        backgroundColor:
                          group.severity === 'error' ? 'var(--c-danger)' : 'var(--c-warning)',
                      }"
                      aria-hidden="true"
                    />
                    <span class="min-w-0 flex-1">
                      <span class="block text-sm font-medium">
                        <StoredText source="import" :text="group.message" />
                      </span>
                      <span class="block text-2xs text-[var(--c-text-muted)]">
                        {{ group.ruleCode
                        }}<template v-if="group.columnName"> · <I18nT keypath="screens.imports.columnNamed" scope="global"><template #name><bdi>{{ group.columnName }}</bdi></template></I18nT></template>
                        <template v-if="group.firstRowNumber">
   · {{ t('screens.imports.atLine', { line: formatFull(group.firstRowNumber) }) }}
</template
                        >
                      </span>
                    </span>
                    <span class="tabular shrink-0 text-sm font-semibold">
                      {{ formatFull(group.occurrenceCount) }}
                    </span>
                  </button>

                  <div v-if="openRule === group.summaryId" class="px-4 pb-3">
                    <p v-if="samples.isPending.value" class="text-xs text-[var(--c-text-muted)]">
                      {{ t('screens.imports.loadingExamples') }}
                    </p>
                    <!-- An error is not an absence: "no examples" would misreport a failed request. -->
                    <p v-else-if="samples.isError.value" class="text-xs text-[var(--c-danger-text)]">
                      {{ t('screens.imports.theExamplesCouldNotBeLoaded') }}
                      <button type="button" class="underline" @click="samples.refetch()">{{ t('states.tryAgain') }}</button>
                    </p>
                    <table v-else-if="samples.data.value?.length" class="w-full text-2xs">
                      <thead class="text-start text-[var(--c-text-muted)]">
                        <tr>
                          <th scope="col" class="py-1 pe-3 font-medium">{{ t('dashboard.widget.options.line') }}</th>
                          <th scope="col" class="py-1 pe-3 font-medium">{{ t('screens.imports.rowAsDelivered') }}</th>
                          <th scope="col" class="py-1 font-medium">{{ t('screens.imports.offendingValue') }}</th>
                        </tr>
                      </thead>
                      <tbody class="font-mono">
                        <tr v-for="sample in samples.data.value" :key="sample.rowNumber" class="border-t">
                          <td class="tabular py-1 pe-3 align-top">{{ formatFull(sample.rowNumber) }}</td>
                          <td class="py-1 pe-3 align-top wrap-anywhere"><bdi dir="ltr">{{ sample.rawLine }}</bdi></td>
                          <td class="py-1 align-top wrap-anywhere"><bdi dir="ltr">{{ sample.offendingValue ?? '—' }}</bdi></td>
                        </tr>
                      </tbody>
                    </table>
                    <p v-else class="text-xs text-[var(--c-text-muted)]">
                      {{ t('screens.imports.noExamplesWereRetainedForThisRule') }}
                    </p>
                  </div>
                </li>
              </ul>
            </Card>
          </div>

          <!-- File facts and lineage -->
          <Card :title="t('dashboard.cards.recentImports.column.file')">
            <dl class="space-y-3 text-xs">
              <div>
                <dt class="text-[var(--c-text-muted)]">{{ t('screens.imports.contentHashSHA256') }}</dt>
                <dd class="mt-0.5 font-mono wrap-anywhere">
                  {{ detail.data.value.sha256 }}
                </dd>
                <dd class="mt-0.5 text-2xs text-[var(--c-text-muted)]">
                  {{ t('screens.imports.aFileIsIdentifiedByItsContent') }}
                </dd>
              </div>

              <!-- The archive is not kept: the file inside is what was stored, and hashed above. -->
              <div v-if="detail.data.value.archiveName">
                <dt class="text-[var(--c-text-muted)]">{{ t('screens.imports.unpackedFrom') }}</dt>
                <dd class="mt-0.5 wrap-anywhere"><bdi>{{ detail.data.value.archiveName }}</bdi></dd>
                <dd class="mt-0.5 text-2xs text-[var(--c-text-muted)]">
                  {{ t('screens.imports.theArchiveItArrivedInOnlyThe') }}
                </dd>
              </div>

              <div>
                <dt class="text-[var(--c-text-muted)]">{{ t('screens.imports.storedAt') }}</dt>
                <dd class="mt-0.5 font-mono wrap-anywhere">
                  <bdi dir="ltr">{{ detail.data.value.storedPath }}</bdi>
                  <span v-if="!detail.data.value.isBlobPresent" class="text-[var(--c-danger-text)]">
                    {{ t('screens.imports.deleted') }}
                  </span>
                </dd>
              </div>

              <div>
                <dt class="text-[var(--c-text-muted)]">{{ t('imports.status.Queued') }}</dt>
                <dd class="mt-0.5"><DateText :value="summary.createdAt" as="datetime" /></dd>
              </div>
              <div v-if="summary.startedAt">
                <dt class="text-[var(--c-text-muted)]">{{ t('screens.imports.started') }}</dt>
                <dd class="mt-0.5"><DateText :value="summary.startedAt" as="datetime" /></dd>
              </div>
              <div v-if="summary.finishedAt">
                <dt class="text-[var(--c-text-muted)]">{{ t('dashboard.cards.recentImports.column.finished') }}</dt>
                <dd class="mt-0.5"><DateText :value="summary.finishedAt" as="datetime" /></dd>
              </div>

              <div
                v-if="
                  detail.data.value.supersedesJobId ||
                  detail.data.value.supersededByJobId ||
                  detail.data.value.reprocessOfJobId
                "
                class="border-t pt-3"
              >
                <dt class="text-[var(--c-text-muted)]">{{ t('screens.imports.lineage') }}</dt>
                <dd class="mt-1 space-y-1">
                  <p v-if="detail.data.value.reprocessOfJobId">
                    <I18nT keypath="screens.imports.rerun" scope="global">
                      <template #job><RouterLink :to="`/imports/${detail.data.value.reprocessOfJobId}`" class="font-medium text-[var(--c-accent)] hover:underline">
                      <I18nT keypath="screens.imports.jobLink" scope="global">
                        <template #id><IdentifierText :value="String(detail.data.value.reprocessOfJobId)" /></template>
                      </I18nT>
                    </RouterLink></template>
                    </I18nT>
                  </p>
                  <p v-if="detail.data.value.supersedesJobId">
                    <I18nT keypath="screens.imports.replacedJob" scope="global">
                      <template #job><RouterLink :to="`/imports/${detail.data.value.supersedesJobId}`" class="font-medium text-[var(--c-accent)] hover:underline">
                      <I18nT keypath="screens.imports.jobLink" scope="global">
                        <template #id><IdentifierText :value="String(detail.data.value.supersedesJobId)" /></template>
                      </I18nT>
                    </RouterLink></template>
                    </I18nT>
                  </p>
                  <p v-if="detail.data.value.supersededByJobId" class="text-[var(--c-warning-text)]">
                    <I18nT keypath="screens.imports.supersededJob" scope="global">
                      <template #job><RouterLink :to="`/imports/${detail.data.value.supersededByJobId}`" class="font-medium hover:underline">
                      <I18nT keypath="screens.imports.jobLink" scope="global">
                        <template #id><IdentifierText :value="String(detail.data.value.supersededByJobId)" /></template>
                      </I18nT>
                    </RouterLink></template>
                    </I18nT>
                  </p>
                </dd>
              </div>
            </dl>
          </Card>
        </div>
      </div>
    </AsyncBoundary>
  </div>
</template>
