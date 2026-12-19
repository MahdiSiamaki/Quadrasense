<script setup lang="ts">
import { I18nT, useI18n } from 'vue-i18n'
import { onBeforeUnmount, ref } from 'vue'
import { RouterLink } from 'vue-router'
import UploadOutcome from './UploadOutcome.vue'
import Button from '@/design-system/Button.vue'
import ProgressBar from '@/design-system/ProgressBar.vue'
import { formatFull, formatBytes, formatRate, formatTimeLeft } from '@/lib/format'
import { timeLeftMs } from '@/lib/transfer-rate'
import {
  cancel,
  cancelAll,
  clearFinished,
  enqueue,
  onUploadFinished,
  useUploadQueue,
  type UploadItem,
  type UploadStatus,
} from './uploadQueue'

const { t } = useI18n()

/**
 * Upload area for daily and TAC files.
 *
 * Three things make this more than a styled file input.
 *
 * First, it uploads several files as a queue rather than in parallel. A month of daily files is
 * thirty gigabytes; starting thirty simultaneous uploads divides one connection thirty ways,
 * makes every progress bar crawl, and finishes the whole set no sooner. One at a time gives a
 * bar that moves and an obvious place to stop.
 *
 * Second, a duplicate is shown as an outcome, not an error. Sending the same file twice is a
 * normal thing for an operator to do — a retry after a dropped connection, or simply not
 * remembering — and the platform already knows the answer from the content hash.
 *
 * Third, the queue is not this component's (uploadQueue.ts): it keeps going when the page is
 * left, says how fast it is going and how long is left, and every file in it can be stopped.
 *
 * Fourth, a file may arrive packed - GZ, ZIP or RAR - and is unpacked on the server (ADR-025). An
 * archive can hold several files, each with an outcome of its own, so its entry lists them. And a
 * file whose name does not say its date is stored and waits: that is an outcome too, said in the
 * warning colour because something is still owed, not in the danger colour because nothing failed.
 */
const props = defineProps<{ sourceCode: string; accept?: string; hint?: string }>()
const emit = defineEmits<{ uploaded: [] }>()

const { items, totals, active } = useUploadQueue(props.sourceCode)
const dragging = ref(false)
const input = ref<HTMLInputElement | null>(null)

const stopListening = onUploadFinished((source) => {
  if (source === props.sourceCode) emit('uploaded')
})
onBeforeUnmount(stopListening)

function onDrop(event: DragEvent) {
  dragging.value = false
  const files = event.dataTransfer?.files
  if (files?.length) enqueue(props.sourceCode, Array.from(files))
}

function onPick(event: Event) {
  const target = event.target as HTMLInputElement
  if (target.files?.length) enqueue(props.sourceCode, Array.from(target.files))
  // Reset so picking the same file again still fires a change event.
  target.value = ''
}

/** "4.2 MB/s · about 3 min left", or what is known so far. */
function pace(rate: number | null, bytesLeft: number): string {
  if (rate === null) return t('screens.imports.measuringSpeed')
  if (rate === 0) return t('screens.imports.stalledWaitingForTheConnection')
  const left = formatTimeLeft(timeLeftMs(bytesLeft, rate))
  return left ? `${formatRate(rate)} · ${left}` : formatRate(rate)
}

const tone: Record<UploadStatus, string> = {
  waiting: 'var(--c-text-muted)',
  uploading: 'var(--c-accent)',
  queued: 'var(--c-success-text)',
  duplicate: 'var(--c-warning-text)',
  needsDate: 'var(--c-warning-text)',
  unpacked: 'var(--c-text-secondary)',
  failed: 'var(--c-danger-text)',
  cancelled: 'var(--c-text-muted)',
}

const lineTone = {
  success: 'var(--c-success-text)',
  warning: 'var(--c-warning-text)',
  muted: 'var(--c-text-muted)',
} as const

/**
 * What the picker offers. By extension and by type, because a browser lists a .rar under whichever
 * of the two its system knows. It only narrows the picker: what a file is, the server tells from
 * its first bytes.
 */
const ACCEPTED =
  '.csv,.gz,.zip,.rar,text/csv,application/gzip,application/zip,application/vnd.rar,application/x-rar-compressed'

/** Where a file's date is asked for: the list at the top of the Import Center, which takes the focus. */
function showDates() {
  const list = document.getElementById('files-waiting-for-a-date')
  list?.scrollIntoView({ block: 'start' })
  list?.focus({ preventScroll: true })
}

const stoppable = (item: UploadItem) => item.status === 'waiting' || item.status === 'uploading'
</script>

<template>
  <div class="space-y-3">
    <!--
      Its text takes no pointer events: crossing a line of it fired dragleave on the panel, the
      highlight went off and came back on, and the drop zone flickered under the file.

      The whole panel is the drop target, and it is also a button. Drag and drop alone would be
      unusable by keyboard; a file input alone would ignore the gesture most people reach for
      when they already have the file in a folder.
    -->
    <button
      type="button"
      class="flex w-full flex-col items-center justify-center gap-1 rounded-[var(--radius-lg)] border-2 border-dashed px-4 py-8 transition-colors [&_*]:pointer-events-none"
      :class="
        dragging
          ? 'border-[var(--c-accent)] bg-[var(--c-accent-subtle)]'
          : 'border-[var(--c-border)] hover:border-[var(--c-border-strong)] hover:bg-[var(--c-surface-hover)]'
      "
      @click="input?.click()"
      @dragover.prevent="dragging = true"
      @dragleave.prevent="dragging = false"
      @drop.prevent="onDrop"
    >
      <span class="text-sm font-medium text-[var(--c-text)]">
        <I18nT keypath="screens.imports.dropFiles" scope="global">
          <template #source><bdi>{{ sourceCode }}</bdi></template>
        </I18nT>
      </span>
      <span class="text-xs text-[var(--c-text-muted)]">
        {{
          hint ??
          t('screens.imports.severalFilesCanBeQueuedAtOnce')
        }}
      </span>
      <span class="text-2xs text-[var(--c-text-muted)]">{{ t('screens.imports.csvOrACSVPackedAsZIP') }}</span>
    </button>

    <!-- Out of the Tab order: the drop zone above opens the same picker, and a stop on an input
         whose focus ring the sr-only clip hides was a stop nobody could see. -->
    <input
      ref="input"
      type="file"
      multiple
      tabindex="-1"
      class="sr-only"
      :accept="accept ?? ACCEPTED"
      @change="onPick"
    />

    <!-- The whole line: what is left of everything queued, and one way to stop all of it. -->
    <div
      v-if="totals"
      class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-2xs text-[var(--c-text-muted)]"
      aria-live="polite"
    >
      <span class="tabular">
        {{ t('screens.imports.filesRemaining', { n: formatFull(totals.files), size: formatBytes(totals.bytesLeft), pace: pace(totals.rate, totals.bytesLeft) }, totals.files) }}
      </span>
      <Button v-if="totals.files > 1" size="sm" variant="ghost" @click="cancelAll(sourceCode)">
        {{ t('screens.imports.cancelAll') }}
      </Button>
    </div>

    <ul v-if="items.length" class="space-y-2">
      <li v-for="item in items" :key="item.id" class="rounded-[var(--radius-md)] border px-3 py-2">
        <div class="flex items-center justify-between gap-3">
          <!-- R29: a queued file's name leads to its job. -->
          <RouterLink v-if="item.status === 'queued' && item.jobId" :to="`/imports/${item.jobId}`" class="min-w-0 text-[var(--c-accent)] hover:underline">
            <bdi class="truncate-name text-xs font-medium" :title="item.file.name">{{ item.file.name }}</bdi>
          </RouterLink>
          <bdi v-else class="min-w-0 truncate-name text-xs font-medium" :title="item.file.name">
            {{ item.file.name }}
          </bdi>
          <span class="flex shrink-0 items-center gap-2">
            <span class="tabular text-2xs text-[var(--c-text-muted)]">
              {{ formatBytes(item.file.size) }}
            </span>
            <Button
              v-if="stoppable(item)"
              size="sm"
              variant="ghost"
              :aria-label="t('screens.imports.cancelTheUploadOf', { v0: item.file.name })"
              @click="cancel(item.id)"
            >
              {{ t('actions.cancel') }}
            </Button>
          </span>
        </div>

        <template v-if="item.status === 'uploading'">
          <ProgressBar
            class="mt-1.5"
            :percent="item.file.size ? (item.sent / item.file.size) * 100 : null"
            :detail="t('screens.imports.of2', { v0: formatBytes(item.sent), v1: formatBytes(item.file.size) })"
          />
          <p
            v-if="item.reconnecting"
            class="mt-1 text-2xs text-[var(--c-warning-text)]"
            aria-live="polite"
          >
            {{ t('screens.imports.resuming', { attempt: formatFull(item.reconnecting) }) }}
          </p>
          <p v-else class="tabular mt-1 text-2xs text-[var(--c-text-muted)]">
            {{ pace(item.rate, item.file.size - item.sent) }}
          </p>
        </template>

        <template v-else-if="item.message">
          <p class="mt-1 text-2xs wrap-anywhere" :style="{ color: tone[item.status] }">
            <UploadOutcome v-if="item.result" :result="item.result" />
            <template v-else>{{ item.message }}</template>
            <!-- Where its date is asked for: the list at the top of the Import Center, which this button shows. -->
            <Button v-if="item.status === 'needsDate'" class="ms-1" variant="link" size="sm" @click="showDates">
              {{ t('screens.imports.giveItsDate') }}
            </Button>
          </p>

          <!-- An archive: what became of each file it held, and what was left out of it. -->
          <ul v-if="item.lines?.length" class="mt-1.5 space-y-1 border-s ps-2">
            <li v-for="(line, index) in item.lines" :key="line.name" class="text-2xs">
              <RouterLink v-if="line.jobId" :to="`/imports/${line.jobId}`" class="font-medium wrap-anywhere text-[var(--c-accent)] hover:underline">{{ line.name }}</RouterLink>
              <span v-else class="font-medium wrap-anywhere">{{ line.name }}</span>
              <span class="wrap-anywhere" :style="{ color: lineTone[line.tone] }">
                · <UploadOutcome v-if="item.result" :result="item.result" :index="index" />
                <template v-else>{{ line.text }}</template>
              </span>
            </li>
          </ul>
        </template>

        <p v-else class="mt-1 text-2xs text-[var(--c-text-muted)]">{{ t('screens.imports.waiting') }}</p>

        <!-- Known from the name before a byte is sent: better said now than after the upload. -->
        <p
          v-if="item.note && (item.status === 'waiting' || item.status === 'uploading')"
          class="mt-1 text-2xs text-[var(--c-warning-text)]"
        >
          {{ item.note }}
        </p>
      </li>
    </ul>

    <div v-if="items.length && !active" class="flex justify-end">
      <Button @click="clearFinished(sourceCode)" variant="link" size="sm" wrap>
        {{ t('screens.imports.clearList') }}
      </Button>
    </div>
  </div>
</template>
