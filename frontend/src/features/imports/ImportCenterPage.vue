<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { computed, reactive, ref } from 'vue'
import Button from '@/design-system/Button.vue'
import Card from '@/design-system/Card.vue'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import DateField from '@/design-system/DateField.vue'
import DateText from '@/design-system/DateText.vue'
import Pagination from '@/design-system/Pagination.vue'
import UploadDropzone from './UploadDropzone.vue'
import ImportHistoryTable from './ImportHistoryTable.vue'
import TacVersionPanel from './TacVersionPanel.vue'
import { RouterLink } from 'vue-router'
import {
  useBlockages,
  useImportActions,
  useImportHistory,
  useUnqueuedFiles,
  useWorkerHealth,
  useFreshness,
  useStageDurations,
} from './useImportQueries'
import { formatFull, formatBytes, plainDay } from '@/lib/format'
import { ApiError } from '@/api/client'
import type { ImportHistoryQuery, UnqueuedFile } from '@/api/imports'

const { t } = useI18n()

/**
 * Import Center: bring files in, and see what happened to the ones already brought in.
 *
 * The layout puts state before action, which is the reverse of the obvious arrangement. An
 * operator arriving here usually wants to know whether yesterday landed, not to upload
 * something — and if a day is missing, that changes which file they reach for. Upload sits in
 * the right-hand column, always visible, never the first thing read.
 */
const source = ref<'' | 'SQM' | 'TAC'>('')
const statusFilter = ref('')
const fileName = ref('')
const page = ref(1)

const query = computed<ImportHistoryQuery>(() => ({
  source: source.value || undefined,
  status: statusFilter.value || undefined,
  fileName: fileName.value || undefined,
  page: page.value,
  pageSize: 25,
}))

const history = useImportHistory(query)
const sqmTypicals = useStageDurations('SQM')
const tacTypicals = useStageDurations('TAC')
const health = useWorkerHealth()
const blockages = useBlockages()
const freshness = useFreshness()
const unqueued = useUnqueuedFiles()
const { queueFile } = useImportActions()

/**
 * A stored file with no import is one of two things, and they are told apart by its date.
 *
 * With a date, its upload ended before it reached the queue: it only needs queueing. Without one,
 * nothing went wrong - its name does not say which day it is, or says two, and a daily file filed
 * under the wrong day is believed by everything after it. So it waits, and is asked about here.
 */
const waitingForDate = computed(() => (unqueued.data.value ?? []).filter((f) => f.dateState !== 'settled'))
const leftBehind = computed(() => (unqueued.data.value ?? []).filter((f) => f.dateState === 'settled'))

/** The date typed for a file whose name offers nothing to choose from, by file. */
const typedDate = reactive<Record<number, string>>({})

/**
 * The last day a file may be given: tomorrow, counted in UTC as the server counts it - the files
 * are named in Tehran, where the day turns three and a half hours earlier.
 */
const latestDate = computed(() => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10))

/** What is being asked, in the terms of the file's source. */
function question(file: UnqueuedFile): string {
  const what = file.sourceCode === 'TAC' ? t('screens.imports.theDatasetSOwnDate') : t('screens.imports.theDayItDescribes')
  switch (file.dateState) {
    case 'ambiguous':
      return t('screens.imports.theDateInItsNameCanBe', { v0: what })
    case 'several':
      return t('screens.imports.itsNameHoldsMoreThanOneDate', { v0: what })
    case 'future':
      return t('screens.imports.theDateInItsNameHasNot', { v0: what })
    default:
      return t('screens.imports.itsNameHasNoDateWhatIs', { v0: what })
  }
}

/** Why the last file could not be queued: refused, or no longer readable. */
const queueProblem = ref<string | null>(null)

function queueStored(file: UnqueuedFile, date?: string) {
  queueProblem.value = null
  queueFile.mutate(
    { file, date },
    {
      onError: (error) => {
        queueProblem.value =
          error instanceof ApiError && error.problem?.detail
            ? error.problem.detail
            : t('screens.imports.couldNotBeQueued', { v0: file.originalFileName })
      },
    },
  )
}

const queueing = (file: UnqueuedFile) =>
  queueFile.isPending.value && queueFile.variables.value?.file.fileId === file.fileId

/** Status groupings an operator actually filters by, not the seventeen raw statuses. */
const STATUS_PRESETS = [
  { value: '', get label() { return t('dashboard.form.all') } },
  { value: 'Completed,PartiallyCompleted', get label() { return t('screens.imports.succeeded') } },
  { value: 'Failed,Quarantined', get label() { return t('imports.status.Failed') } },
  // Every non-terminal status. Deduplicating (a daily file) and Enriching (a TAC file) were
  // missing, so a job in either stage disappeared from "In flight" while it was running.
  {
    value:
      'Uploaded,Queued,Retrying,Validating,Parsing,Normalizing,Deduplicating,Enriching,Importing,Aggregating,Finalizing',
    get label() { return t('screens.imports.inFlight') },
  },
  { value: 'Duplicate', get label() { return t('screens.imports.duplicates') } },
]

function resetPaging() {
  page.value = 1
}

function refreshAfterUpload() {
  void history.refetch()
  void unqueued.refetch()
}
</script>

<template>
  <div class="space-y-5">
    <header class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-xl font-semibold tracking-tight">{{ t('pages.importCenter') }}</h1>
        <p class="mt-0.5 text-sm text-[var(--c-text-secondary)]">
          {{ t('screens.imports.dailySubscriberChangesAndGSMATACSnapshots') }}
        </p>
      </div>

      <!-- Worker state, stated plainly. A queue that is not draining is the single most
           useful thing to notice on this page, and it should not need a click. -->
      <div v-if="health.data.value" class="flex items-center gap-4 text-xs">
        <span class="flex items-center gap-1.5">
          <span
            class="size-1.5 rounded-full"
            :class="health.data.value.activeWorkers > 0 ? 'animate-pulse' : ''"
            :style="{
              backgroundColor:
                health.data.value.activeWorkers > 0 ? 'var(--c-success)' : 'var(--c-text-muted)',
            }"
            aria-hidden="true"
          />
          <span class="text-[var(--c-text-secondary)]">
            {{ formatFull(health.data.value.activeWorkers) }} {{ t('screens.imports.worker', health.data.value.activeWorkers) }}
            <template v-if="health.data.value.workerHostedInApi">{{ t('screens.imports.inTheAPI') }}</template>
          </span>
        </span>
        <span class="text-[var(--c-text-secondary)]">
          {{ formatFull(health.data.value.queued) }} {{ t('screens.imports.queued') }} {{ formatFull(health.data.value.running) }} {{ t('screens.imports.running') }}
        </span>
        <span v-if="health.data.value.staleLeases > 0" class="font-medium text-[var(--c-danger-text)]">
          {{ formatFull(health.data.value.staleLeases) }} {{ t('screens.imports.staleLeaseS') }}
        </span>
      </div>
    </header>

    <!--
      The state that used to be silent.

      A 319.6 MB file was uploaded successfully and sat at "Queued" forever, because no worker
      process was running. Every component reported success; nothing said why nothing happened.
      This is the one combination worth interrupting the page for: work waiting, and nothing
      alive to take it.
    -->
    <div
      v-if="health.data.value?.stalled"
      class="rounded-[var(--radius-md)] border border-[var(--c-warning)] p-4"
      role="alert"
    >
      <p class="text-sm font-semibold">
        {{ formatFull(health.data.value.queued) }} {{ t('screens.imports.job', health.data.value.queued) }} {{ t('screens.imports.queuedAndNoImportWorkerIsRunning') }}
      </p>
      <p class="mt-1 text-sm text-[var(--c-text-secondary)]">
        {{ t('screens.imports.nothingWillBeImportedUntilOneStarts') }}
        <code dir="ltr" class="text-xs">Import:RunWorkerInProcess=false</code>{{ t('screens.imports.orTheWorkerProcessHasStoppedStart') }}
      </p>
      <pre
        class="mt-2 overflow-x-auto rounded-[var(--radius-md)] bg-[var(--c-surface-sunken)] px-3 py-2 text-xs"
      ><code dir="ltr">dotnet run --project backend/src/Sqm.Ingestion</code></pre>
      <p
        v-if="health.data.value.oldestQueuedAt"
        class="mt-2 text-2xs text-[var(--c-text-muted)]"
      >
        {{ t('screens.imports.theOldestHasBeenWaitingSince') }} <DateText :value="health.data.value.oldestQueuedAt" as="datetime" />.
      </p>
    </div>

    <!--
      The same silence with a worker running. On the laptop the file store is a USB disk: when it
      leaves, the worker holds rather than failing a day, and from here a hold looks like a broken
      worker unless the page says otherwise.
    -->
    <div
      v-if="health.data.value?.storeReachable === false"
      class="rounded-[var(--radius-md)] border border-[var(--c-warning)] p-4"
      role="alert"
    >
      <p class="text-sm font-semibold">{{ t('screens.imports.importsArePausedTheFileStoreCannot') }}</p>
      <p class="mt-1 text-sm text-[var(--c-text-secondary)]">
        {{ t('screens.imports.checkThatTheDiskHoldingTheUploaded') }}
        <template v-if="health.data.value.queued > 0">
          {{ formatFull(health.data.value.queued) }} {{ t('screens.imports.queuedJob', health.data.value.queued) }} {{ t('screens.imports.willStartByThemselvesWhenItReturns') }}
        </template>
        <template v-else>{{ t('screens.imports.importsStartAgainByThemselvesWhenIt') }}</template>
      </p>
    </div>

    <!--
      The other silent state. Five days were uploaded and sat at "Queued" with a worker running,
      because an earlier day had failed: days of a source import in order, so that none is folded
      over a gap. The rule is right; a wait nobody can see the reason for looks like a broken worker.
    -->
    <div
      v-for="b in blockages.data.value ?? []"
      :key="`${b.sourceCode}:${b.businessDate}`"
      class="rounded-[var(--radius-md)] border border-[var(--c-warning)] p-4"
      role="alert"
    >
      <p class="text-sm font-semibold">
        {{ formatFull(b.waiting) }} {{ b.sourceCode }} {{ t('screens.imports.file') }}{{ b.waiting === 1 ? t('screens.imports.is') : t('screens.imports.sAre') }} {{ t('screens.imports.waitingBehind') }}
        <DateText :value="b.businessDate" />{{ t('screens.imports.whoseImport') }} {{ b.status === 'CANCELLED' ? t('screens.imports.wasCancelled') : t('dashboard.cards.blockages.failed') }}.
      </p>
      <p class="mt-1 text-sm text-[var(--c-text-secondary)]">
        {{ t('screens.imports.daysOfASourceAreImportedIn') }} <span class="font-medium">{{ t('screens.imports.importAgain') }}</span>{{ t('screens.imports.theWaitingFilesFollowOnTheirOwn') }}
      </p>
      <RouterLink :to="`/imports/${b.jobId}`" class="mt-2 inline-block text-sm font-medium text-[var(--c-accent)] hover:underline">
        {{ t('dashboard.cards.quickLookup.open') }} <DateText :value="b.businessDate" />
      </RouterLink>
    </div>

    <!--
      A file whose name does not say its date (ADR-025). Nothing failed: it is stored, and it waits
      because a date is never guessed. Where the name can mean two dates they are the two buttons;
      where it offers none, the date is typed. The server holds the answer to the same rule, so a
      date the name cannot mean is refused there and said here.
    -->
    <div
      v-if="waitingForDate.length"
      id="files-waiting-for-a-date"
      class="scroll-mt-20 rounded-[var(--radius-md)] border border-[var(--c-warning)] p-4"
      role="alert"
    >
      <p class="text-sm font-semibold">
        {{ t('phrases.waitingDate', { n: formatFull(waitingForDate.length) }, waitingForDate.length) }}
      </p>
      <p class="mt-1 text-sm text-[var(--c-text-secondary)]">
        {{ t('screens.imports.aFileSDateIsReadFrom') }}
      </p>
      <ul class="mt-2 divide-y">
        <li
          v-for="file in waitingForDate"
          :key="file.fileId"
          class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2"
        >
          <div class="min-w-0">
            <p class="text-sm wrap-anywhere">
              <bdi>{{ file.originalFileName }}</bdi>
              <span v-if="file.archiveName" class="text-[var(--c-text-muted)]">{{ t('screens.imports.from') }} <bdi>{{ file.archiveName }}</bdi></span>
            </p>
            <p class="text-xs text-[var(--c-text-muted)]">
              {{ file.sourceCode }} · {{ formatBytes(file.sizeBytes) }} {{ t('screens.imports.uploadedBy') }} {{ file.uploadedBy }},
              <DateText :value="file.uploadedAt" as="relative" />
            </p>
            <p class="mt-0.5 text-xs text-[var(--c-text-secondary)]">{{ question(file) }}</p>
          </div>

          <!-- What the name can mean: one press answers. -->
          <div v-if="file.dateCandidates.length" class="flex flex-wrap items-center gap-2">
            <Button
              v-for="candidate in file.dateCandidates"
              :key="candidate"
              size="sm"
              :pending="queueing(file) && queueFile.variables.value?.date === candidate"
              :disabled="queueFile.isPending.value"
              @click="queueStored(file, candidate)"
            >
              <DateText :value="candidate" />
            </Button>
          </div>

          <!-- The name offers nothing: any day that has happened. -->
          <form
            v-else
            class="flex items-center gap-2"
            @submit.prevent="typedDate[file.fileId] && queueStored(file, typedDate[file.fileId])"
          >
            <DateField
              :model-value="typedDate[file.fileId] ?? ''"
              required
              :max="latestDate"
              :label="t('screens.imports.theDateOf', { v0: file.originalFileName })"
              class="rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-2 py-1 text-xs"
              @update:model-value="typedDate[file.fileId] = $event"
            />
            <Button
              size="sm"
              type="submit"
              :pending="queueing(file)"
              :disabled="queueFile.isPending.value || !typedDate[file.fileId]"
            >
              {{ t('screens.imports.queueImport') }}
            </Button>
          </form>
        </li>
      </ul>
      <p v-if="queueProblem" class="mt-2 text-sm text-[var(--c-danger-text)]" role="status">{{ queueProblem }}</p>
    </div>

    <!--
      The quietest of them. A file stored with no job blocks nothing and fails nothing, so its day
      simply never arrives: the file for 2026-10-26 sat like that for two days and was found by
      counting. Queued from the copy already stored, so nothing has to be sent again.
    -->
    <div
      v-if="leftBehind.length"
      class="rounded-[var(--radius-md)] border border-[var(--c-warning)] p-4"
      role="alert"
    >
      <p class="text-sm font-semibold">
        {{ formatFull(leftBehind.length) }} {{ t('screens.imports.uploadedFile') }}{{ leftBehind.length === 1 ? t('screens.imports.has') : t('screens.imports.sHave') }}
        {{ t('screens.imports.noImport') }}
      </p>
      <p class="mt-1 text-sm text-[var(--c-text-secondary)]">
        {{ t('screens.imports.theUploadEndedBeforeTheFileReached') }}
      </p>
      <ul class="mt-2 divide-y">
        <li
          v-for="file in leftBehind"
          :key="file.fileId"
          class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-1.5"
        >
          <div class="min-w-0">
            <p class="text-sm wrap-anywhere"><bdi>{{ file.originalFileName }}</bdi></p>
            <p class="text-xs text-[var(--c-text-muted)]">
              {{ file.sourceCode }} · {{ formatBytes(file.sizeBytes) }} {{ t('screens.imports.uploadedBy') }} {{ file.uploadedBy }},
              <DateText :value="file.uploadedAt" as="relative" />
              <template v-if="file.date"> {{ t('screens.imports.dated') }} <DateText :value="file.date" /></template>
            </p>
          </div>
          <Button size="sm" :pending="queueing(file)" :disabled="queueFile.isPending.value" @click="queueStored(file)">
            {{ t('screens.imports.queueImport') }}
          </Button>
        </li>
      </ul>
      <p
        v-if="queueProblem && !waitingForDate.length"
        class="mt-2 text-sm text-[var(--c-danger-text)]"
        role="status"
      >
        {{ queueProblem }}
      </p>
    </div>

    <!-- Freshness, per source. Placed above the fold because "is the data current?" is the
         question this whole page exists to answer. -->
    <div v-if="freshness.data.value?.length" class="grid gap-3 sm:grid-cols-2">
      <Card v-for="row in freshness.data.value" :key="row.sourceCode">
        <div class="flex items-start justify-between gap-4">
          <div class="min-w-0">
            <p class="text-xs font-medium text-[var(--c-text-muted)]">
              {{ row.sourceCode }}
            </p>
            <p class="mt-0.5 text-lg font-semibold tracking-tight">
              <DateText :value="row.latestBusinessDate" />
            </p>
            <!-- A snapshot's date is its dataset's, from the file name: not a day of data. -->
            <p class="text-xs text-[var(--c-text-secondary)]">
              {{ row.isSnapshot ? t('screens.imports.datasetDateOfTheNewestSnapshot') : t('screens.imports.latestDayImported') }}<template v-if="row.latestImportedAt">
                {{ t('screens.imports.loaded') }}
                <DateText :value="row.latestImportedAt" as="relative" />
              </template>
            </p>
          </div>

          <div class="shrink-0 space-y-1 text-end">
            <p
              v-if="row.daysBehind !== null"
              class="text-xs font-medium"
              :style="{
                color:
                  row.daysBehind > 45
                    ? 'var(--c-danger-text)'
                    : row.daysBehind > 35
                      ? 'var(--c-warning-text)'
                      : 'var(--c-text-secondary)',
              }"
            >
              {{ formatFull(row.daysBehind) }} {{ row.isSnapshot ? t('screens.imports.daysOld') : t('screens.imports.daysBehind') }}
            </p>
            <p
              v-if="row.missingBusinessDates.length"
              class="text-xs text-[var(--c-warning-text)]"
              :title="row.missingBusinessDates.slice(0, 20).map(plainDay).join(', ')"
            >
              {{ formatFull(row.missingBusinessDates.length) }} {{ t('screens.imports.daySMissing') }}
            </p>
            <p v-if="row.failedLast7Days" class="text-xs text-[var(--c-danger-text)]">
              {{ formatFull(row.failedLast7Days) }} {{ t('screens.imports.failedThisWeek') }}
            </p>
          </div>
        </div>
      </Card>
    </div>

    <!-- minmax(0, 1fr): the history table scrolls inside its card instead of widening the column. -->
    <div class="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <!-- History -->
      <Card :title="t('screens.imports.importHistory')" flush>
        <template #actions>
          <div class="flex flex-wrap items-center gap-2">
            <input
              v-model="fileName"
              type="search"
              :placeholder="t('screens.imports.filterByFileName')"
              class="w-44 rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-2 py-1 text-xs"
              @input="resetPaging"
            />
            <select
              v-model="source"
              class="rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-2 py-1 text-xs"
              :aria-label="t('screens.imports.dataSource')"
              @change="resetPaging"
            >
              <option value="">{{ t('screens.devices.allSources') }}</option>
              <option value="SQM">{{ t('screens.imports.sqm') }}</option>
              <option value="TAC">{{ t('risk.columns.tac') }}</option>
            </select>
            <select
              v-model="statusFilter"
              class="rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-2 py-1 text-xs"
              :aria-label="t('dashboard.cards.risk.list.column.status')"
              @change="resetPaging"
            >
              <option v-for="preset in STATUS_PRESETS" :key="preset.label" :value="preset.value">
                {{ preset.label }}
              </option>
            </select>
          </div>
        </template>

        <AsyncBoundary
          gap="none"
          :is-loading="history.isPending.value"
          :is-error="history.isError.value"
          :error="history.error.value"
          :is-empty="history.data.value?.items.length === 0"
          :empty-message="t('screens.imports.nothingHasBeenImportedYet')"
          min-height="20rem"
          @retry="history.refetch()"
        >
          <ImportHistoryTable
            :rows="history.data.value?.items ?? []"
            :typicals="{ SQM: sqmTypicals.data.value, TAC: tacTypicals.data.value }"
          />
          <!-- The shared pager: the same range, keys and press as every other list. -->
          <Pagination
            v-if="history.data.value"
            :page="page"
            :page-size="history.data.value.pageSize"
            :total="history.data.value.total"
            :loading="history.isFetching.value"
            @update:page="page = $event"
          />
        </AsyncBoundary>

      </Card>

      <!-- Upload -->
      <div class="space-y-5">
        <!-- A file that arrives may wait for its date: the list of those is asked again with the history. -->
        <Card :title="t('screens.imports.dailySubscriberChanges')" :subtitle="t('screens.imports.oneFilePerDayNamedWithIts')">
          <UploadDropzone
            source-code="SQM"
            :hint="t('screens.imports.dailySubsDeviceSimInfoYYYYMM')"
            @uploaded="refreshAfterUpload"
          />
        </Card>

        <Card :title="t('screens.imports.gsmaTACDatabase')" :subtitle="t('screens.imports.aFullSnapshotActivatedSeparately')">
          <UploadDropzone
            source-code="TAC"
            :hint="t('screens.imports.asGSMADeliversItRarAndAll')"
            @uploaded="refreshAfterUpload"
          />
        </Card>

        <TacVersionPanel />
      </div>
    </div>
  </div>
</template>
