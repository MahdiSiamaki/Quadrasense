<script setup lang="ts">
import Notice from '@/design-system/Notice.vue'
import { param, useFilterAddress, useFilterText } from '@/lib/useFilterAddress'
import Select from '@/design-system/Select.vue'
import Search from '@/design-system/Search.vue'
import Field from '@/design-system/Field.vue'
import FilterResults from '@/design-system/FilterResults.vue'
import FilterBar from '@/design-system/FilterBar.vue'
import PageHeader from '@/design-system/PageHeader.vue'
import { I18nT, useI18n } from 'vue-i18n'
import { computed, reactive, ref } from 'vue'
import Button from '@/design-system/Button.vue'
import Card from '@/design-system/Card.vue'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import DateInput from '@/design-system/DateInput.vue'
import DateText from '@/design-system/DateText.vue'
import Pagination from '@/design-system/Pagination.vue'
import UploadDropzone from './UploadDropzone.vue'
import ImportHistoryTable from './ImportHistoryTable.vue'
import TacVersionPanel from './TacVersionPanel.vue'
import HeldImportsNotice from './HeldImportsNotice.vue'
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
import HelpTip from '@/design-system/HelpTip.vue'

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

/** Status groupings an operator actually filters by, not the seventeen raw statuses. */
const STATUS_PRESETS = [
  { value: '', get label() { return t('dashboard.form.all') } },
  { value: 'Completed,PartiallyCompleted', get label() { return t('screens.imports.succeeded') } },
  { value: 'Held', get label() { return t('imports.status.Held') } },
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

useFilterAddress({
  fileName: param(fileName),
  source: param(source, ['SQM', 'TAC']),
  status: param(statusFilter, STATUS_PRESETS.map(s => s.value)),
}, { page })
const { draft, apply } = useFilterText(fileName, true)
const chips = computed(() => [
  fileName.value && { text: fileName.value, remove: () => { fileName.value = '' } },
  source.value && { text: source.value, remove: () => { source.value = '' } },
  statusFilter.value && {
    text: STATUS_PRESETS.find(s => s.value === statusFilter.value)!.label,
    remove: () => { statusFilter.value = '' },
  },
])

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

function refreshAfterUpload() {
  void history.refetch()
  void unqueued.refetch()
}
</script>

<template>
  <div class="space-y-5">
    <PageHeader :title="t('pages.importCenter')" article="imports" :help="t('screens.imports.dailySubscriberChangesAndGSMATACSnapshots')" />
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
          {{ t(health.data.value.workerHostedInApi ? 'screens.imports.apiWorkers' : 'screens.imports.workers', { n: formatFull(health.data.value.activeWorkers) }, health.data.value.activeWorkers) }}
        </span>
      </span>
      <span class="text-[var(--c-text-secondary)]">
        {{ t('screens.imports.queueCounts', { queued: formatFull(health.data.value.queued), running: formatFull(health.data.value.running) }) }}
      </span>
      <span v-if="health.data.value.staleLeases > 0" class="font-medium text-[var(--c-danger-text)]">
        {{ t('screens.imports.leases', { n: formatFull(health.data.value.staleLeases) }, health.data.value.staleLeases) }}
      </span>
    </div>

    <!--
      The state that used to be silent.

      A 319.6 MB file was uploaded successfully and sat at "Queued" forever, because no worker
      process was running. Every component reported success; nothing said why nothing happened.
      This is the one combination worth interrupting the page for: work waiting, and nothing
      alive to take it.
    -->
    <Notice v-if="health.data.value?.stalled" tone="warning">
      <p class="text-sm font-semibold">
        {{ t('screens.imports.noWorkers', { n: formatFull(health.data.value.queued) }, health.data.value.queued) }}
      </p>
      <p class="mt-1 text-sm text-[var(--c-text-secondary)]">
        <I18nT keypath="screens.imports.workerHelp" scope="global">
          <template #setting><code dir="ltr" class="text-xs">Import:RunWorkerInProcess=false</code></template>
        </I18nT>
      </p>
      <pre
        class="mt-2 overflow-x-auto rounded-[var(--radius-md)] bg-[var(--c-surface-sunken)] px-3 py-2 text-xs"
      ><code dir="ltr">dotnet run --project backend/src/Sqm.Ingestion</code></pre>
      <p
        v-if="health.data.value.oldestQueuedAt"
        class="mt-2 text-2xs text-[var(--c-text-muted)]"
      >
        <I18nT keypath="screens.imports.oldestQueued" scope="global">
          <template #when><DateText :value="health.data.value.oldestQueuedAt" as="datetime" /></template>
        </I18nT>
      </p>
    </Notice>

    <!--
      The same silence with a worker running. On the laptop the file store is a USB disk: when it
      leaves, the worker holds rather than failing a day, and from here a hold looks like a broken
      worker unless the page says otherwise.
    -->
    <Notice v-if="health.data.value?.storeReachable === false" tone="warning">
      <p class="text-sm font-semibold">{{ t('screens.imports.importsArePausedTheFileStoreCannot') }}</p>
      <p class="mt-1 text-sm text-[var(--c-text-secondary)]">
        {{ t(health.data.value.queued > 0 ? 'screens.imports.diskQueued' : 'screens.imports.checkDisk', { n: formatFull(health.data.value.queued) }, health.data.value.queued) }}
      </p>
    </Notice>

    <HeldImportsNotice />

    <!--
      The other silent state. Five days were uploaded and sat at "Queued" with a worker running,
      because an earlier day had failed: days of a source import in order, so that none is folded
      over a gap. The rule is right; a wait nobody can see the reason for looks like a broken worker.
    -->
    <Notice v-for="b in blockages.data.value ?? []" :key="`${b.sourceCode}:${b.businessDate}`" tone="warning">
      <p class="text-sm font-semibold">
        <I18nT :keypath="b.status === 'CANCELLED' ? 'screens.imports.blockedCancelled' : 'screens.imports.blockedFailed'" scope="global" :plural="b.waiting">
          <template #n>{{ formatFull(b.waiting) }}</template>
          <template #source><bdi>{{ b.sourceCode }}</bdi></template>
          <template #day><DateText :value="b.businessDate" /></template>
        </I18nT>
      </p>
      <p class="mt-1 text-sm text-[var(--c-text-secondary)]">
        <I18nT keypath="screens.imports.resumeFiles" scope="global">
          <template #action><span class="font-medium">{{ t('screens.imports.importAgain') }}</span></template>
        </I18nT>
      </p>
      <RouterLink :to="`/imports/${b.jobId}`" class="mt-2 inline-block text-sm font-medium text-[var(--c-accent)] hover:underline">
        {{ t('dashboard.cards.quickLookup.open') }} <DateText :value="b.businessDate" />
      </RouterLink>
    </Notice>

    <!--
      A file whose name does not say its date (ADR-025). Nothing failed: it is stored, and it waits
      because a date is never guessed. Where the name can mean two dates they are the two buttons;
      where it offers none, the date is typed. The server holds the answer to the same rule, so a
      date the name cannot mean is refused there and said here.
    -->
    <Notice v-if="waitingForDate.length" id="files-waiting-for-a-date" tabindex="-1" tone="warning">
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
              <span v-if="file.archiveName" class="text-[var(--c-text-muted)]"> · <I18nT keypath="screens.imports.fromArchive" scope="global"><template #archive><bdi>{{ file.archiveName }}</bdi></template></I18nT></span>
            </p>
            <p class="text-xs text-[var(--c-text-muted)]">
              <I18nT keypath="screens.imports.uploadDetails" scope="global">
                <template #source><bdi>{{ file.sourceCode }}</bdi></template>
                <template #size>{{ formatBytes(file.sizeBytes) }}</template>
                <template #actor><bdi>{{ file.uploadedBy }}</bdi></template>
                <template #when><DateText :value="file.uploadedAt" as="relative" /></template>
              </I18nT>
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
            <DateInput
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
      <!-- Read out by the notice around it, which is a live region of its own. -->
      <p v-if="queueProblem" class="mt-2 text-sm text-[var(--c-danger-text)]">{{ queueProblem }}</p>
    </Notice>

    <!--
      The quietest of them. A file stored with no job blocks nothing and fails nothing, so its day
      simply never arrives: the file for 2026-10-26 sat like that for two days and was found by
      counting. Queued from the copy already stored, so nothing has to be sent again.
    -->
    <Notice v-if="leftBehind.length" tone="warning">
      <p class="text-sm font-semibold">
        {{ t('screens.imports.notQueued', { n: formatFull(leftBehind.length) }, leftBehind.length) }}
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
              <I18nT keypath="screens.imports.uploadDetails" scope="global">
                <template #source><bdi>{{ file.sourceCode }}</bdi></template>
                <template #size>{{ formatBytes(file.sizeBytes) }}</template>
                <template #actor><bdi>{{ file.uploadedBy }}</bdi></template>
                <template #when><DateText :value="file.uploadedAt" as="relative" /></template>
              </I18nT>
              <template v-if="file.date">
                · <I18nT keypath="screens.imports.datedFile" scope="global"><template #day><DateText :value="file.date" /></template></I18nT>
              </template>
            </p>
          </div>
          <Button size="sm" :pending="queueing(file)" :disabled="queueFile.isPending.value" @click="queueStored(file)">
            {{ t('screens.imports.queueImport') }}
          </Button>
        </li>
      </ul>
      <p v-if="queueProblem && !waitingForDate.length" class="mt-2 text-sm text-[var(--c-danger-text)]">
        {{ queueProblem }}
      </p>
    </Notice>

    <!-- Freshness, per source. Placed above the fold because "is the data current?" is the
         question this whole page exists to answer. -->
    <AsyncBoundary v-if="freshness.isPending.value" is-loading :is-error="false" min-height="5.8rem" />
    <div v-else-if="freshness.data.value?.length" class="grid gap-3 sm:grid-cols-2">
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
                · <I18nT keypath="screens.imports.loadedAt" scope="global"><template #when><DateText :value="row.latestImportedAt" as="relative" /></template></I18nT>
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
              {{ t(row.isSnapshot ? 'screens.imports.ageDays' : 'screens.imports.lagDays', { n: formatFull(row.daysBehind) }, row.daysBehind) }}
            </p>
            <p v-if="row.missingBusinessDates.length" class="flex items-center gap-1 text-xs text-[var(--c-warning-text)]">
              <span>{{ t('screens.imports.missingDays', { n: formatFull(row.missingBusinessDates.length) }, row.missingBusinessDates.length) }}</span>
              <HelpTip article="imports"
                :label="t('screens.imports.missingDays', { n: formatFull(row.missingBusinessDates.length) }, row.missingBusinessDates.length)"
                :text="row.missingBusinessDates.slice(0, 20).map(plainDay).join(', ')"
              />
            </p>
            <p v-if="row.failedLast7Days" class="text-xs text-[var(--c-danger-text)]">
              {{ t('screens.imports.weekFailures', { n: formatFull(row.failedLast7Days) }) }}
            </p>
          </div>
        </div>
      </Card>
    </div>

    <div class="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div class="min-w-0 space-y-4">
        <FilterBar :chips="chips">
          <Field v-slot="{ control }" :label="t('screens.help.fileName')">
            <Search v-bind="control" v-model="draft" :placeholder="t('dashboard.widget.options.any')" @keydown.enter="apply" @blur="apply" @clear="apply" />
          </Field>
          <Field v-slot="{ control }" :label="t('screens.imports.dataSource')">
            <Select v-bind="control" v-model="source">
              <option value="">{{ t('screens.devices.allSources') }}</option>
              <option value="SQM">{{ t('screens.imports.sqm') }}</option>
              <option value="TAC">{{ t('risk.columns.tac') }}</option>
            </Select>
          </Field>
          <Field v-slot="{ control }" :label="t('dashboard.cards.risk.list.column.status')">
            <Select v-bind="control" v-model="statusFilter" :options="STATUS_PRESETS" />
          </Field>
        </FilterBar>
        <Card :title="t('screens.imports.importHistory')" flush>
          <FilterResults :count="history.data.value?.total" :pending="history.isPlaceholderData?.value" :failed="history.isError.value" :revision="history.dataUpdatedAt?.value">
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
          </FilterResults>
        </Card>
      </div>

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
