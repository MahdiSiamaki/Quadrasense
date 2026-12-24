/**
 * Import Center API.
 *
 * Kept separate from the dashboard client because the two have different shapes: the dashboard
 * is all reads with cacheable responses, this one has uploads with progress and actions with
 * side effects.
 */

import type { DetailedError } from 'tus-js-client'
import { i18n } from '@/i18n'
import { api, ApiError, csrfHeader, notifyUnauthenticated } from './client'

const BASE = import.meta.env.VITE_API_BASE_URL ?? ''

/**
 * Where a job is. The strings match the API, which matches the database enum, so the same
 * vocabulary appears in the UI, the logs and the schema.
 */
export type ImportStatus =
  | 'Uploaded'
  | 'Queued'
  /** Stopped at the gate, before a row was written: a person decides. */
  | 'Held'
  | 'Validating'
  | 'Parsing'
  | 'Normalizing'
  | 'Deduplicating'
  | 'Enriching'
  | 'Importing'
  | 'Aggregating'
  | 'Finalizing'
  | 'Completed'
  | 'PartiallyCompleted'
  | 'Duplicate'
  | 'Failed'
  | 'Quarantined'
  | 'Cancelled'
  | 'Retrying'

/** Statuses where a worker is actively holding the job. */
const RUNNING: ReadonlySet<ImportStatus> = new Set<ImportStatus>([
  'Validating',
  'Parsing',
  'Normalizing',
  'Deduplicating',
  'Enriching',
  'Importing',
  'Aggregating',
  'Finalizing',
])

/** Statuses where nothing further will happen without someone asking. */
const TERMINAL: ReadonlySet<ImportStatus> = new Set<ImportStatus>([
  'Completed',
  'PartiallyCompleted',
  'Duplicate',
  'Failed',
  'Quarantined',
  'Cancelled',
])

export const isRunning = (status: ImportStatus): boolean => RUNNING.has(status)
export const isTerminal = (status: ImportStatus): boolean => TERMINAL.has(status)

/** How a status should read and colour. */
export type StatusTone = 'success' | 'warning' | 'danger' | 'running' | 'neutral'

export function statusTone(status: ImportStatus): StatusTone {
  if (status === 'Completed') return 'success'
  if (status === 'PartiallyCompleted' || status === 'Duplicate' || status === 'Retrying' || status === 'Held') return 'warning'
  if (status === 'Failed' || status === 'Quarantined') return 'danger'
  if (RUNNING.has(status)) return 'running'
  return 'neutral'
}

/**
 * Human label, in the person's language. The API's PascalCase is a wire format, not a thing to show people. A status
 * this build does not know, from a newer server, shows as it came.
 */
export function statusLabel(status: ImportStatus): string {
  const key = `imports.status.${status}`
  return i18n.global.te(key, 'en') ? i18n.global.t(key) : status
}

/** A completed TAC snapshot can be waiting for approval. Its activation lives on the version. */
export function isSupersededImport(row: ImportJobSummary): boolean {
  return row.sourceCode !== 'TAC' && !row.isEffective && row.status === 'Completed'
}

export interface ImportJobSummary {
  jobId: number
  sourceCode: string
  originalFileName: string
  fileBytes: number
  status: ImportStatus
  businessDate: string | null
  revision: number
  isEffective: boolean
  attempt: number
  rowsInput: number
  rowsInserted: number
  rowsInvalid: number
  warningCount: number
  errorCount: number
  createdAt: string
  startedAt: string | null
  finishedAt: string | null
  durationMs: number | null
  createdBy: string
  errorSummary: string | null
  /**
   * Whether a cancel would be taken now. False once finished, and false once a running import is
   * past the point where stopping would leave work half-done - folding a daily file into the
   * history and the dashboards.
   */
  cancellable: boolean
  /** A cancel was asked for; a running import is stopping. */
  cancelRequested: boolean
  /** The stage a running import is in, in the database's spelling ("AGGREGATING"). */
  currentStage: string | null
  stageStartedAt: string | null
}

export interface ImportEvent {
  occurredAt: string
  severity: 'info' | 'warning' | 'error'
  stage: string | null
  message: string
  detailJson: string | null
}

export interface QuarantineGroup {
  summaryId: number
  ruleCode: string
  columnName: string | null
  severity: string
  occurrenceCount: number
  firstRowNumber: number | null
  message: string
}

export interface QuarantineSample {
  rowNumber: number
  rawLine: string
  offendingValue: string | null
}

export interface ImportProgress {
  stage: string
  bytesProcessed: number
  bytesExpected: number | null
  percent: number | null
  updatedAt: string
  /** For a stage that reads no file (AGGREGATING): the step now running, and where it is in the list. */
  step: string | null
  stepIndex: number | null
  stepCount: number | null
  /** Within the running step, for one long enough to count: "12 of 31 statements". */
  stepDone: number | null
  stepTotal: number | null
  stepUnit: string | null
}

/** How long a stage usually takes for a source: the median over its recent first attempts. */
export interface StageDuration {
  /** The database's spelling, as `currentStage` has it: "AGGREGATING". */
  stage: string
  typicalMs: number
  /** How many imports the median is taken over. */
  jobs: number
}

/** What the gate compares, before anything of a file is written. */
export type HoldMeasureName = 'rows' | 'addedShare' | 'noHandsetShare' | 'malformedShare'

export interface HoldMeasure {
  measure: HoldMeasureName
  /** Rows, or a share from 0 to 1. */
  value: number
  /** The middle value of the files before it. */
  usual: number
  /** Outside these the file is held. Null where that side has no limit. */
  low: number | null
  high: number | null
  out: boolean
}

/** Why a file waits at the gate, and what was decided. */
export interface ImportHold {
  heldAt: string
  /** How many files it was compared with. */
  files: number
  /** Later files of the same source that wait for it. */
  waitingBehind: number
  measures: HoldMeasure[]
  decision: 'released' | 'refused' | null
  decidedBy: string | null
  decidedAt: string | null
  reason: string | null
}

export interface HeldImport {
  jobId: number
  sourceCode: string
  originalFileName: string
  businessDate: string | null
  heldAt: string
  waitingBehind: number
  measures: HoldMeasure[]
}

export interface ImportJobDetail {
  summary: ImportJobSummary
  /** Includes a replacement for this job on the same day. */
  hasEffectiveDay: boolean
  fileId: number
  sha256: string
  storedPath: string
  isBlobPresent: boolean
  schemaVersion: string | null
  progress: ImportProgress | null
  events: ImportEvent[]
  quarantine: QuarantineGroup[]
  supersededByJobId: number | null
  supersedesJobId: number | null
  reprocessOfJobId: number | null
  /** The archive the file was unpacked from, if it arrived in one. The archive itself is not kept. */
  archiveName: string | null
  /** Set when the gate stopped it, whatever was decided since. */
  hold?: ImportHold | null
}

export interface ImportPage {
  items: ImportJobSummary[]
  total: number
  page: number
  pageSize: number
}

export interface SourceFreshness {
  sourceCode: string
  latestBusinessDate: string | null
  latestImportedAt: string | null
  daysBehind: number | null
  missingBusinessDates: string[]
  failedLast7Days: number
  /**
   * Set while a run of queued files lands before the dashboard's figures are rebuilt once, at the
   * end of it. The data is current throughout; only the figures wait.
   */
  dashboardPendingSince: string | null
  /**
   * Each file is a whole dataset (the GSMA TAC database), not a day: `latestBusinessDate` is then
   * the newest imported dataset's own date, read from its file name, and no day can be missing.
   */
  isSnapshot: boolean
}

export interface WorkerHealth {
  queued: number
  running: number
  retrying: number
  failedLast24Hours: number
  oldestQueuedAt: string | null
  /** Workers that have polled recently, whether or not they are holding a job. */
  activeWorkers: number
  /** True when a live worker shares a process with the API, so restarting it stops the import. */
  workerHostedInApi: boolean
  /** Work is waiting and nothing is alive to take it. */
  stalled: boolean
  staleLeases: number
  /** False while the file store cannot be reached: the worker claims nothing until it returns. */
  storeReachable: boolean
}

/** A day that did not land and holds the later days of its source back. */
export interface QueueBlockage {
  sourceCode: string
  businessDate: string
  /** The latest job for that day: the one to import again. */
  jobId: number
  status: 'FAILED' | 'CANCELLED'
  /** Later days of the same source queued behind it. */
  waiting: number
}

/**
 * What is known of a file's date. `settled`: one date, known. Otherwise why a person is asked:
 * the name can be read two ways, holds several dates, holds none, or names a day not yet come.
 */
export type DateState = 'settled' | 'ambiguous' | 'several' | 'missing' | 'future'

/** Who settled a file's date: its own name, its archive's, a person, or the record of an earlier arrival. */
export type DateFrom = 'name' | 'archive' | 'person' | 'recorded'

/**
 * A stored file with no job. Either it waits for a person to give its date - its name does not
 * settle one - or its upload ended before it reached the queue and it only needs queueing.
 */
export interface UnqueuedFile {
  fileId: number
  sourceCode: string
  originalFileName: string
  /** The archive it was unpacked from, if it was. */
  archiveName: string | null
  sizeBytes: number
  uploadedBy: string
  uploadedAt: string
  dateState: DateState
  /** Its date, YYYY-MM-DD, when settled. */
  date: string | null
  /** What may be chosen. Empty when any day that has happened may be given. */
  dateCandidates: string[]
  /** The same, in words. */
  message: string
}

export interface ImportHistoryQuery {
  source?: string
  status?: string
  from?: string
  to?: string
  fileName?: string
  effectiveOnly?: boolean
  page?: number
  pageSize?: number
}

export const importsApi = {
  list: (query: ImportHistoryQuery, signal?: AbortSignal) =>
    api.get<ImportPage>('/api/v1/imports', { ...query }, signal),

  get: (jobId: number, signal?: AbortSignal) =>
    api.get<ImportJobDetail>(`/api/v1/imports/${jobId}`, undefined, signal),

  quarantineSamples: (jobId: number, summaryId: number, signal?: AbortSignal) =>
    api.get<QuarantineSample[]>(
      `/api/v1/imports/${jobId}/quarantine/${summaryId}`,
      undefined,
      signal,
    ),

  freshness: (signal?: AbortSignal) =>
    api.get<SourceFreshness[]>('/api/v1/imports/freshness', undefined, signal),

  workerHealth: (signal?: AbortSignal) =>
    api.get<WorkerHealth>('/api/v1/imports/worker-health', undefined, signal),

  blockages: (signal?: AbortSignal) =>
    api.get<QueueBlockage[]>('/api/v1/imports/blockages', undefined, signal),

  held: (signal?: AbortSignal) => api.get<HeldImport[]>('/api/v1/imports/held', undefined, signal),

  /** A person's answer at the gate. The reason goes into the audit trail and the import's own events. */
  decide: (jobId: number, decision: 'release' | 'refuse', reason: string) =>
    api.post<void>(`/api/v1/imports/${jobId}/${decision}`, { reason }),

  unqueuedFiles: (signal?: AbortSignal) =>
    api.get<UnqueuedFile[]>('/api/v1/imports/unqueued-files', undefined, signal),

  /** Queues a stored file. `date` (YYYY-MM-DD) is the person's answer, where the name does not settle one. */
  queueFile: (file: Pick<UnqueuedFile, 'sourceCode' | 'fileId'>, date?: string) =>
    api.post<{ jobId: number; fileId: number }>(
      `/api/v1/imports/${file.sourceCode}/unqueued-files/${file.fileId}/queue`,
      date ? { date } : {},
    ),

  stageDurations: (source: string, signal?: AbortSignal) =>
    api.get<StageDuration[]>('/api/v1/imports/stage-durations', { source }, signal),

  cancel: (jobId: number) => api.post<void>(`/api/v1/imports/${jobId}/cancel`, {}),

  reprocess: (jobId: number) =>
    api.post<{ jobId: number; reprocessOfJobId: number }>(
      `/api/v1/imports/${jobId}/reprocess`,
      {},
    ),
}

/** One file taken from an archive, and what became of it. */
export interface ArchivedFile {
  fileName: string
  fileId: number
  sizeBytes: number
  sha256: string
  outcome: 'queued' | 'duplicate' | 'waiting'
  jobId: number | null
  existingJobId: number | null
  date: string | null
  dateFrom: DateFrom | null
  dateState: DateState
  dateCandidates: string[]
  message: string
}

/** Something an archive held that was not taken, and why. */
export interface SkippedEntry {
  name: string
  reason: string
  reasonCode?: string
  format?: string | null
}

/**
 * What an upload reports back.
 *
 * One file - a CSV, or a gzip of one - is queued, turns out to be imported already, or is stored
 * and waits for its date. An archive answers for each file in it, because several of those can be
 * true at once.
 */
export type UploadResult =
  | {
      kind: 'queued'
      jobId: number
      /** The name it is stored under: a gzip's, without `.gz`. */
      fileName: string
      sizeBytes: number
      sha256: string
      date?: string | null
      dateFrom?: DateFrom | null
    }
  | {
      kind: 'duplicate'
      fileId: number
      existingJobId: number | null
      originalFileName: string
      sha256: string
      message: string
    }
  | {
      kind: 'needsDate'
      fileId: number
      fileName: string
      sizeBytes: number
      sha256: string
      dateState: DateState
      dateCandidates: string[]
      message: string
    }
  | {
      kind: 'archive'
      archive: string
      archiveKind: 'zip' | 'rar'
      files: ArchivedFile[]
      skipped: SkippedEntry[]
    }

/**
 * The server's answer to "would you take this file".
 *
 * A refusal arrives as a thrown `ApiError` rather than in this shape, so the caller's existing
 * error handling covers it unchanged - and now covers it before any bytes move.
 */
export interface UploadPreflight {
  source: string
  fileName: string
  sizeBytes: number
  /** What is still undecided: the duplicate check needs the content and happens on arrival. */
  message: string
  /**
   * What the name says of the file's date, read before a byte is sent. Null for an archive: what
   * it holds, and so whether its own name dates anything, is not known until it arrives.
   */
  dateState: DateState | null
  date: string | null
  dateCandidates: string[]
}

/**
 * Waits before each new try after a connection breaks, in milliseconds: quickly at first, then a
 * minute apart for about forty minutes. Over the department VPN the tunnel drops every ~15 minutes
 * and can take a while to come back (docs/operations/deployment/02-department-vm.md).
 */
export const UPLOAD_RETRY_DELAYS = [0, 1_000, 3_000, 10_000, 30_000, ...Array<number>(40).fill(60_000)]

/** Whether a failed request is worth sending again: the network, the server, or a conflict tus resolves. */
function worthRetrying(error: DetailedError): boolean {
  const status = error.originalResponse?.getStatus() ?? 0
  return status === 0 || status >= 500 || status === 409 || status === 423
}

/**
 * Uploads one file, reporting progress as it goes, and survives a broken connection.
 *
 * Resumable, with the tus protocol (ADR-018): the file is created as an upload on the server, its
 * bytes sent, and when the connection breaks the browser asks how many arrived and sends the rest -
 * by itself, for about forty minutes (`UPLOAD_RETRY_DELAYS`). It was one request until 2026-10-27,
 * and over the department VPN two of two daily files broke partway and had to start from nothing.
 * The same file dropped again after the page was reloaded continues where it stopped: tus keeps
 * where each upload lives, in this browser, keyed by the file's name, size and date.
 *
 * Once every byte is in, the server is asked to complete it, which is where it becomes an import -
 * or turns out to be one already, or to need its date; an archive is unpacked there, and answers for
 * each file it held.
 *
 * Cancelling terminates the upload on the server, so nothing of it is kept.
 */
export async function uploadImportFile(
  sourceCode: string,
  file: File,
  onProgress: (fraction: number) => void,
  signal?: AbortSignal,
  onRetry?: (attempt: number) => void,
  onPreflight?: (preflight: UploadPreflight) => void,
): Promise<UploadResult> {
  // Ask before sending. This is a ~200-byte JSON POST that gets the same answer the upload would
  // give for everything decidable without the body - is the session alive, is the source real,
  // does this caller hold the upload permission for it.
  //
  // It exists because of what a refusal used to cost. A 319.6 MB daily file was pushed across
  // the wire and refused in 0.4 ms: the server was right to refuse before reading a byte, but the
  // browser had no way to know that and sent the whole thing anyway.
  //
  // Not a security boundary. The upload re-checks everything; skipping this would waste an
  // upload, not gain one.
  const preflight = await api.post<UploadPreflight>(
    `/api/v1/imports/${sourceCode}/upload/preflight`,
    { fileName: file.name, sizeBytes: file.size },
    signal,
  )
  // It also says what the name tells of the date - worth knowing before forty minutes of upload.
  onPreflight?.(preflight)

  // Loaded here, not with the page: it is 15.5 KB gzipped, and every page carried it once the
  // upload queue moved into the header (measured 2026-10-27: 30.3 -> 45.8 KB for the entry chunk).
  const tus = await import('tus-js-client')

  const uploadUrl = await new Promise<string>((resolve, reject) => {
    // A cancel that came while the preflight was answering has already fired its event, so the
    // listener added below would never hear it and the whole file would go anyway.
    if (signal?.aborted) {
      reject(new DOMException('Upload cancelled', 'AbortError'))
      return
    }

    const upload = new tus.Upload(file, {
      endpoint: `${BASE}/api/v1/imports/uploads`,
      metadata: { source: sourceCode, filename: file.name, filetype: file.type },
      retryDelays: UPLOAD_RETRY_DELAYS,
      removeFingerprintOnSuccess: true,
      onBeforeRequest: (request) => {
        // What `request()` in client.ts adds to every other call: the session cookie across
        // origins in development, and the CSRF header on everything that changes state.
        const xhr = request.getUnderlyingObject() as XMLHttpRequest
        xhr.withCredentials = true
        const csrf = csrfHeader()
        if (csrf) request.setHeader(csrf.name, csrf.value)
      },
      onShouldRetry: (error, attempt) => {
        const retry = worthRetrying(error)
        if (retry) onRetry?.(attempt + 1)
        return retry
      },
      onProgress: (sent, total) => onProgress(total ? sent / total : 0),
      onSuccess: () => resolve(upload.url ?? ''),
      onError: (error) => {
        const status =
          error instanceof tus.DetailedError ? (error.originalResponse?.getStatus() ?? 0) : 0
        // A dead session must reach the auth layer, as it does for every other request.
        if (status === 401) notifyUnauthenticated()
        const title =
          i18n.global.t(status === 0 ? 'service.uploadOffline' : 'service.uploadRefused')
        reject(new ApiError(status, { title }, null))
      },
    })

    signal?.addEventListener('abort', () => {
      void upload.abort(true).finally(() => reject(new DOMException('Upload cancelled', 'AbortError')))
    })

    void upload.findPreviousUploads().then((previous) => {
      const earlier = previous[0]
      if (earlier) upload.resumeFromPreviousUpload(earlier)
      upload.start()
    })
  })

  // Every byte is in: now it becomes an import, or turns out to be one already, or to need its date.
  const id = uploadUrl.slice(uploadUrl.lastIndexOf('/') + 1)
  try {
    const answer = await api.post<Record<string, unknown>>(
      `/api/v1/imports/uploads/${id}/complete`,
      {},
      signal,
    )
    return completed(answer)
  } catch (error) {
    // A duplicate is a normal outcome, not a failure: the same file sent twice, or a retry after
    // a dropped connection. It resolves with an explanation rather than rejecting.
    const body = error instanceof ApiError ? (error.problem as Record<string, unknown> | null) : null
    if (error instanceof ApiError && error.status === 409 && body && 'sha256' in body) {
      return {
        kind: 'duplicate',
        fileId: body['fileId'] as number,
        existingJobId: (body['existingJobId'] as number | null) ?? null,
        originalFileName: body['originalFileName'] as string,
        sha256: body['sha256'] as string,
        message: body['message'] as string,
      }
    }
    throw error
  }
}

/**
 * Reads what completing an upload answered. Told from what the answer holds, not from its status:
 * an archive lists its files (200), a queued file names its job (201), and a file with neither is
 * stored and waits for its date (202).
 */
function completed(answer: Record<string, unknown>): UploadResult {
  if (Array.isArray(answer['files'])) {
    return {
      kind: 'archive',
      archive: answer['archive'] as string,
      archiveKind: answer['kind'] as 'zip' | 'rar',
      files: answer['files'] as ArchivedFile[],
      skipped: (answer['skipped'] as SkippedEntry[] | undefined) ?? [],
    }
  }

  if (typeof answer['jobId'] === 'number') {
    return {
      kind: 'queued',
      jobId: answer['jobId'],
      fileName: answer['fileName'] as string,
      sizeBytes: answer['sizeBytes'] as number,
      sha256: answer['sha256'] as string,
      date: (answer['date'] as string | null | undefined) ?? null,
      dateFrom: (answer['dateFrom'] as DateFrom | null | undefined) ?? null,
    }
  }

  return {
    kind: 'needsDate',
    fileId: answer['fileId'] as number,
    fileName: answer['fileName'] as string,
    sizeBytes: answer['sizeBytes'] as number,
    sha256: answer['sha256'] as string,
    dateState: answer['dateState'] as DateState,
    dateCandidates: (answer['dateCandidates'] as string[] | undefined) ?? [],
    message: answer['message'] as string,
  }
}
