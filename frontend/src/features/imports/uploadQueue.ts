import { formatFull } from '@/lib/format'
import { i18n } from '@/i18n'
import { computed, reactive } from 'vue'
import { uploadImportFile, type ArchivedFile, type SkippedEntry, type UploadPreflight, type UploadResult } from '@/api/imports'
import { ApiError } from '@/api/client'
import { formatDateBoth } from '@/lib/format'
import { createRateMeter, timeLeftMs, type RateMeter } from '@/lib/transfer-rate'

/**
 * The files being uploaded, held outside any page.
 *
 * It lived in the drop zone until 2026-10-26, so it lived as long as the Import Center did:
 * open an import's details while a month of files was going up and the list vanished. The
 * request itself carried on - nothing aborted it - but nothing showed it any more, nothing
 * started the next file, and the only way to stop it was to close the tab. Here the queue
 * outlives the page, the header shows it from anywhere, and it can be cancelled.
 *
 * One queue per source, as before: a TAC file does not wait behind thirty daily ones.
 *
 * `waiting` is a file waiting its turn to be sent. A file that arrived and waits for its *date* is
 * `needsDate`: stored, nothing to send again, and a person's answer away from being imported.
 * `unpacked` is an archive, whose files each have an outcome of their own (`lines`).
 */
export type UploadStatus =
  | 'waiting'
  | 'uploading'
  | 'queued'
  | 'duplicate'
  | 'needsDate'
  | 'unpacked'
  | 'failed'
  | 'cancelled'

/** One file that came out of an archive: what it is called and what became of it. */
export interface UploadLine {
  name: string
  tone: 'success' | 'warning' | 'muted'
  text: string
  jobId?: number
}

export interface UploadItem {
  readonly id: number
  readonly sourceCode: string
  readonly file: File
  status: UploadStatus
  /** Bytes sent so far. */
  sent: number
  /** Bytes per second over the last few seconds; null until there is enough to say. */
  rate: number | null
  /**
   * The connection broke and the upload is trying again - which attempt - or 0 while it flows. It
   * continues from the last byte the server has (ADR-018), so nothing already sent is sent twice.
   */
  reconnecting: number
  result?: UploadResult
  message?: string
  jobId?: number
  /** Said before and while the file is sent: what its name tells of its date, when that is not settled. */
  note?: string
  /** For an archive: each file it held. */
  lines?: UploadLine[]
}

const items = reactive<UploadItem[]>([])
const controllers = new Map<number, AbortController>()
const meters = new Map<number, RateMeter>()
const draining = new Set<string>()
const finishedListeners = new Set<(sourceCode: string) => void>()
let nextId = 1
/** Bumped by a reset, so a drain loop from before it stops rather than sending new files. */
let generation = 0

const unfinished = (item: UploadItem) => item.status === 'waiting' || item.status === 'uploading'

export function enqueue(sourceCode: string, files: File[]): void {
  for (const file of files) {
    items.push({ id: nextId++, sourceCode, file, status: 'waiting', sent: 0, rate: null, reconnecting: 0 })
  }
  void drain(sourceCode)
}

/** Stops one file: aborts it mid-upload, or takes it out of the line before it starts. */
export function cancel(id: number): void {
  const item = items.find((i) => i.id === id)
  if (!item || !unfinished(item)) return

  if (item.status === 'waiting') {
    item.status = 'cancelled'
    item.message = i18n.global.t('screens.imports.cancelledBeforeItStarted')
    return
  }
  // The upload's promise rejects with an AbortError and drain() records the outcome; the server
  // deletes the part it had written when the request breaks off.
  controllers.get(id)?.abort()
}

/** Stops every file of a source still waiting or uploading. */
export function cancelAll(sourceCode: string): void {
  // Waiting ones first, so the abort of the current one does not let drain() start the next.
  for (const item of items) {
    if (item.sourceCode === sourceCode && item.status === 'waiting') cancel(item.id)
  }
  for (const item of items) {
    if (item.sourceCode === sourceCode && item.status === 'uploading') cancel(item.id)
  }
}

/** Removes the source's finished entries from the list. */
export function clearFinished(sourceCode: string): void {
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i]!
    if (item.sourceCode === sourceCode && !unfinished(item)) items.splice(i, 1)
  }
}

/** Called whenever a file of a source reaches an outcome - to refresh what lists the imports. */
export function onUploadFinished(listener: (sourceCode: string) => void): () => void {
  finishedListeners.add(listener)
  return () => finishedListeners.delete(listener)
}

async function drain(sourceCode: string): Promise<void> {
  if (draining.has(sourceCode)) return
  draining.add(sourceCode)
  const started = generation

  try {
    let item: UploadItem | undefined
    while ((item = items.find((i) => i.sourceCode === sourceCode && i.status === 'waiting'))) {
      await send(item)
      if (generation !== started) return
      for (const listener of finishedListeners) listener(sourceCode)
    }
  } finally {
    if (generation === started) draining.delete(sourceCode)
  }
}

async function send(item: UploadItem): Promise<void> {
  const controller = new AbortController()
  const meter = createRateMeter()
  controllers.set(item.id, controller)
  meters.set(item.id, meter)
  item.status = 'uploading'
  // No sample of 0 at the start: a resumed upload's first report already counts what the server
  // had, and measured from 0 those bytes read as sent in the first seconds - 2.6 MB/s over a VPN
  // doing 350 KB/s, on the department VM, 2026-10-27.

  try {
    const result = await uploadImportFile(
      item.sourceCode,
      item.file,
      (fraction) => {
        item.sent = Math.round(item.file.size * fraction)
        item.reconnecting = 0
        meter.sample(item.sent)
        item.rate = meter.rate()
      },
      controller.signal,
      (attempt) => (item.reconnecting = attempt),
      (preflight) => (item.note = dateNote(preflight)),
    )
    apply(item, result)
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      item.status = 'cancelled'
      item.message = i18n.global.t('screens.imports.cancelledNothingWasKept')
    } else {
      item.status = 'failed'
      item.message =
        error instanceof ApiError
          ? (error.problem?.detail ?? error.message)
          : i18n.global.t('screens.imports.theUploadDidNotComplete')
    }
  } finally {
    controllers.delete(item.id)
    meters.delete(item.id)
    item.rate = null
    item.reconnecting = 0
  }
}

/**
 * What a name says of its date, for the forty minutes before the server can ask. Nothing for a
 * name that settles it, and nothing for an archive, whose files are not known yet.
 */
function dateNote(preflight: UploadPreflight): string | undefined {
  switch (preflight.dateState) {
    case 'ambiguous':
      return i18n.global.t('screens.imports.theDateInThisNameCanBe')
    case 'several':
      return i18n.global.t('screens.imports.thisNameHoldsMoreThanOneDate')
    case 'missing':
      return i18n.global.t('screens.imports.thereIsNoDateInThisName')
    case 'future':
      return i18n.global.t('screens.imports.theDateInThisNameHasNot')
    default:
      return undefined
  }
}

type FileResult = ArchivedFile | Exclude<UploadResult, { kind: 'archive' }>

/** Keep the values for the page, including when its language changes after the transfer. */
export function fileMessage(file: FileResult) {
  const outcome = 'outcome' in file ? file.outcome : file.kind
  const job = 'jobId' in file ? file.jobId : null
  const existing = 'existingJobId' in file ? file.existingJobId : null
  const day = 'date' in file ? file.date : null
  const dates = 'dateCandidates' in file ? file.dateCandidates : []
  const name = 'fileName' in file ? file.fileName : ''
  const detail = 'message' in file ? file.message : ''
  let key = 'screens.imports.storedNotQueuedYet'
  if (outcome === 'queued') {
    key = !day ? 'screens.imports.jobQueued'
      : 'dateFrom' in file && file.dateFrom === 'archive' ? 'screens.imports.archiveDated' : 'screens.imports.jobDated'
  } else if (outcome === 'duplicate') {
    key = existing ? 'screens.imports.duplicateJob' : 'screens.imports.thisExactFileHasAlreadyBeenUploaded'
  } else if ('dateState' in file && i18n.global.locale.value === 'fa') {
    switch (file.dateState) {
      case 'missing': key = 'screens.imports.storedMissing'; break
      case 'future': key = 'screens.imports.storedFuture'; break
      case 'ambiguous': if (dates.length > 1) key = 'screens.imports.storedAmbiguous'; break
      case 'several': if (dates.length) key = 'screens.imports.storedSeveral'; break
    }
  }
  return { key, job: String(job ?? existing ?? ''), name, day, dates, detail }
}

function plainMessage(file: FileResult) {
  const { key, job, name, day, dates, detail } = fileMessage(file)
  const t = i18n.global.t
  return t(key, {
    job, name, detail,
    day: day ? formatDateBoth(day) : '',
    dates: dates.map(d => formatDateBoth(d)).join(t('lists.separator')),
    first: dates.length ? formatDateBoth(dates[0]!) : '',
    last: dates.length ? formatDateBoth(dates[dates.length - 1]!) : '',
  })
}

// Older responses have only the explanation. Keep them and unfamiliar diagnostics verbatim.
export function skippedReason(entry: SkippedEntry): string {
  const t = i18n.global.t
  switch (entry.reasonCode) {
    case 'archive.empty': return t('screens.imports.skippedEmpty')
    case 'archive.metadata': return t('screens.imports.skippedMetadata')
    case 'archive.notCsv': return t('screens.imports.skippedOther')
    case 'archive.nested': {
      if (!entry.format) return t('screens.imports.skippedArchive')
      const formats = new Map([
        ['a 7z archive', 'screens.imports.packed7z'],
        ['an xz file', 'screens.imports.packedXz'],
        ['a Zstandard file', 'screens.imports.packedZstd'],
        ['a bzip2 file', 'screens.imports.packedBzip'],
        ['a tar archive', 'screens.imports.packedTar'],
        ['an older Office document (.xls or .doc)', 'screens.imports.packedOffice'],
      ])
      const key = formats.get(entry.format)
      return key ? t('screens.imports.skippedFormat', { format: t(key) }) : entry.reason
    }
    default: return entry.reason
  }
}

function apply(item: UploadItem, result: UploadResult): void {
  item.sent = item.file.size
  item.note = undefined
  item.result = result
  if (result.kind !== 'archive') {
    item.status = result.kind
    if (result.kind === 'queued') item.jobId = result.jobId
    item.message = plainMessage(result)
    return
  }
  item.status = 'unpacked'
  item.message = archiveMessage(result)
  item.lines = [
    ...result.files.map(
      (f): UploadLine => ({
        name: f.fileName,
        tone: f.outcome === 'queued' ? 'success' : 'warning',
        text: plainMessage(f),
        jobId: f.outcome === 'queued' ? (f.jobId ?? undefined) : undefined,
      }),
    ),
    ...result.skipped.map((s): UploadLine => ({ name: s.name, tone: 'muted', text: i18n.global.t('screens.imports.leftOut2', { v0: skippedReason(s) }) })),
  ]
}

export function archiveMessage(result: Extract<UploadResult, { kind: 'archive' }>) {
  const t = i18n.global.t
  const counts = [
    ['queued', 'screens.imports.queuedFiles'],
    ['waiting', 'screens.imports.waitingFiles'],
    ['duplicate', 'screens.imports.duplicateFiles'],
  ] as const
  const summary = counts.flatMap(([outcome, key]) => {
    const n = result.files.filter(f => f.outcome === outcome).length
    return n ? [t(key, { n: formatFull(n) }, n)] : []
  }).join(t('lists.separator'))
  const n = result.files.length
  return t(result.skipped.length ? 'screens.imports.archiveSkipped' : 'screens.imports.archiveFiles',
    { n: formatFull(n), summary, skipped: formatFull(result.skipped.length) }, n)
}

/** What is left to send, and roughly how long it takes at the speed of the file now uploading. */
export interface UploadTotals {
  files: number
  bytesLeft: number
  rate: number | null
  msLeft: number | null
  /** Of everything waiting or uploading: 0-100. */
  percent: number
}

function totalsOf(list: UploadItem[]): UploadTotals | null {
  const open = list.filter(unfinished)
  if (!open.length) return null

  const size = open.reduce((sum, i) => sum + i.file.size, 0)
  const sent = open.reduce((sum, i) => sum + i.sent, 0)
  const rate = open.find((i) => i.status === 'uploading')?.rate ?? null
  return {
    files: open.length,
    bytesLeft: size - sent,
    rate,
    msLeft: timeLeftMs(size - sent, rate),
    percent: size ? (sent / size) * 100 : 0,
  }
}

export function useUploadQueue(sourceCode?: string) {
  const list = computed(() =>
    sourceCode ? items.filter((i) => i.sourceCode === sourceCode) : [...items],
  )
  return {
    items: list,
    totals: computed(() => totalsOf(list.value)),
    active: computed(() => list.value.some(unfinished)),
  }
}

// Closing or reloading the tab ends every upload in it. The browser's own prompt is the only
// warning a page can give at that moment, and it is given only while something would be lost.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', (event) => {
    if (items.some(unfinished)) event.preventDefault()
  })
}

/** For tests: forget every file. */
export function resetUploadQueue(): void {
  generation++
  for (const controller of controllers.values()) controller.abort()
  items.splice(0)
  controllers.clear()
  meters.clear()
  draining.clear()
  finishedListeners.clear()
}
