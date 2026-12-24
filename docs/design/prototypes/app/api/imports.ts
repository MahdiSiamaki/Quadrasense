/** The import history, and the file the gate holds (NF-20). */
import type { HoldMeasure, ImportHold, ImportJobDetail, ImportJobSummary, ImportStatus } from '@/api/imports'
import { ago, around, DELIVERED, HELD, MISSING, NEWEST, shift, today } from './days'
import { rowsOn } from './network'
import { chosen, ME, on, page, wrote } from './server'

const file = (day: string) => `daily_subs_device_sim_info_${day}.csv`
const job = (jobId: number, day: string, more: Partial<ImportJobSummary> = {}): ImportJobSummary => {
  const rows = rowsOn(day)
  return {
    jobId, sourceCode: 'SQM', originalFileName: file(day), fileBytes: rows * 61, status: 'Completed', businessDate: day, revision: 1, isEffective: true,
    attempt: 1, rowsInput: rows, rowsInserted: rows - 140, rowsInvalid: 140, warningCount: 1, errorCount: 0,
    createdAt: ago(60 * 24 * (DELIVERED.length - 1 - DELIVERED.indexOf(day)) + 170), startedAt: ago(60 * 24 * (DELIVERED.length - 1 - DELIVERED.indexOf(day)) + 168),
    finishedAt: ago(60 * 24 * (DELIVERED.length - 1 - DELIVERED.indexOf(day)) + 151), durationMs: around(`ms${day}`, 990_000, 0.1), createdBy: 'sara',
    errorSummary: null, cancellable: false, cancelRequested: false, currentStage: null, stageStartedAt: null, ...more,
  }
}
const waiting = { startedAt: null, finishedAt: null, durationMs: null, rowsInserted: 0, rowsInvalid: 0, warningCount: 0, isEffective: false }
const SHORT = 3_402_118

/** Today the short file goes in without a word; it is shown there only where the gate is the subject. */
const letIn = today && chosen.item === 'NF-20'
const latest: ImportJobSummary[] = today
  ? letIn
    ? [
        job(9414, shift(HELD, 2), { rowsInput: 7_190_402, createdAt: ago(20), startedAt: ago(19), finishedAt: ago(3) }),
        job(9413, shift(HELD, 1), { rowsInput: 7_061_377, createdAt: ago(31), startedAt: ago(30), finishedAt: ago(19) }),
        job(9412, HELD, { rowsInput: SHORT, rowsInserted: SHORT, fileBytes: SHORT * 61, createdAt: ago(46), startedAt: ago(44), finishedAt: ago(36), durationMs: 480_000 }),
      ]
    : []
  : [
      job(9414, shift(HELD, 2), { ...waiting, status: 'Queued', rowsInput: 0, fileBytes: 438_600_000, createdAt: ago(20), cancellable: true }),
      job(9413, shift(HELD, 1), { ...waiting, status: 'Queued', rowsInput: 0, fileBytes: 430_700_000, createdAt: ago(31), cancellable: true }),
      job(9412, HELD, { ...waiting, status: 'Held', rowsInput: SHORT, fileBytes: SHORT * 61, createdAt: ago(46), startedAt: ago(44), cancellable: true }),
    ]
const jobs: ImportJobSummary[] = [
  ...latest,
  ...[...DELIVERED].reverse().map((day, i) => job(9411 - i, day)),
]
jobs.splice(latest.length + 6, 0, {
  ...job(9100, NEWEST), jobId: 9399, sourceCode: 'TAC', originalFileName: 'DeviceDatabase.csv', status: 'Completed', businessDate: '2026-11-24',
  rowsInput: 274_000, rowsInserted: 274_000, rowsInvalid: 0, warningCount: 0, fileBytes: 214_000_000, durationMs: 17_000, createdAt: ago(60 * 24 * 6),
})

on('GET /imports', ({ query, empty }) => {
  const kept = empty ? [] : jobs.filter((j) =>
    (!query.get('source') || j.sourceCode === query.get('source'))
    && (!query.get('status') || j.status === query.get('status'))
    && (!query.get('fileName') || j.originalFileName.includes(query.get('fileName')!))
    && (!query.get('from') || (j.businessDate ?? '') >= query.get('from')!)
    && (!query.get('to') || (j.businessDate ?? '') <= query.get('to')!)
    && (query.get('effectiveOnly') !== 'true' || j.isEffective))
  const { rows, ...rest } = page(kept, { page: query.get('page'), pageSize: query.get('pageSize') })
  return { items: rows, ...rest }
})
on('GET /imports/freshness', () => [
  {
    sourceCode: 'SQM', latestBusinessDate: letIn ? shift(HELD, 2) : NEWEST, latestImportedAt: ago(letIn ? 3 : 151), daysBehind: letIn ? 19 : 22, missingBusinessDates: MISSING,
    failedLast7Days: 0, dashboardPendingSince: null, isSnapshot: false,
  },
  { sourceCode: 'TAC', latestBusinessDate: '2026-11-24', latestImportedAt: ago(60 * 24 * 6), daysBehind: 28, missingBusinessDates: [], failedLast7Days: 0, dashboardPendingSince: null, isSnapshot: true },
])
on('GET /imports/worker-health', () => ({
  queued: jobs.filter((j) => j.status === 'Queued').length, running: 0, retrying: 0, failedLast24Hours: 0, oldestQueuedAt: null, activeWorkers: 1,
  workerHostedInApi: false, stalled: false, staleLeases: 0, storeReachable: true,
}))
on('GET /imports/blockages', () => [])
on('GET /imports/unqueued-files', () => [])
on('GET /imports/stage-durations', () => [
  { stage: 'Validating', typicalMs: 64_000, jobs: 20 }, { stage: 'Importing', typicalMs: 310_000, jobs: 20 }, { stage: 'Aggregating', typicalMs: 540_000, jobs: 20 },
])

// --- the gate --------------------------------------------------------------------------------------------------------

const measures: HoldMeasure[] = [
  { measure: 'rows', value: SHORT, usual: 7_214_600, low: 3_607_300, high: null, out: true },
  { measure: 'addedShare', value: 0.312, usual: 0.514, low: 0.402, high: 0.626, out: true },
  { measure: 'noHandsetShare', value: 0.00004, usual: 0.00003, low: null, high: 0.0024, out: false },
  { measure: 'malformedShare', value: 0.0004, usual: 0.0005, low: null, high: 0.0021, out: false },
]
const hold: ImportHold = { heldAt: ago(42), files: 28, waitingBehind: 2, measures, decision: null, decidedBy: null, decidedAt: null, reason: null }
const isHeld = () => !today && hold.decision === null
on('GET /imports/held', ({ empty }) => (isHeld() && !empty
  ? [{ jobId: 9412, sourceCode: 'SQM', originalFileName: file(HELD), businessDate: HELD, heldAt: hold.heldAt, waitingBehind: hold.waitingBehind, measures }]
  : []))
for (const decision of ['release', 'refuse'] as const) {
  on(`POST /imports/:id/${decision}`, ({ body }) => {
    Object.assign(hold, { decision: decision === 'release' ? 'released' : 'refused', decidedBy: ME, decidedAt: ago(0), reason: body.reason })
    const held = jobs.find((j) => j.jobId === 9412)!
    held.status = (decision === 'release' ? 'Queued' : 'Cancelled') as ImportStatus
    held.cancellable = decision === 'release'
    if (decision === 'refuse') held.finishedAt = ago(0)
  })
}

on('GET /imports/:id', ({ at }): ImportJobDetail => {
  const summary = jobs.find((j) => j.jobId === Number(at[0])) ?? jobs[0]!
  const held = summary.jobId === 9412 && !today
  const said = (minutes: number, stage: string | null, message: string, severity: 'info' | 'warning' = 'info') => ({ occurredAt: ago(minutes), severity, stage, message, detailJson: null })
  return {
    summary, hasEffectiveDay: summary.isEffective, fileId: summary.jobId + 40, sha256: '9f2c'.repeat(16), storedPath: `sqm/2026/${summary.originalFileName}`, isBlobPresent: true,
    schemaVersion: '1', progress: null, quarantine: [], supersededByJobId: null, supersedesJobId: null, reprocessOfJobId: null, archiveName: null,
    events: [
      said(46, null, 'Uploaded.'), said(44, 'Validating', 'Validation started.'),
      ...(held ? [said(42, 'Validating', 'Held: the file does not look like the files before it.', 'warning')] : [said(36, 'Finalizing', 'Import completed.')]),
    ],
    ...(held ? { hold: { ...hold } } : {}),
  }
})

on('GET /tac-versions/:id/effect', () => ({
  bindings: 110_500_000, moved: 121_217,
  kinds: [
    { kind: 'new', tacs: 605, seen: 9, bindings: 1_310 }, { kind: 'name', tacs: 128, seen: 14, bindings: 1_640 }, { kind: 'maker', tacs: 30, seen: 2, bindings: 45 },
    { kind: 'type', tacs: 1, seen: 1, bindings: 22 }, { kind: 'abilities', tacs: 8, seen: 3, bindings: 118_200 }, { kind: 'removed', tacs: 0, seen: 0, bindings: 0 },
  ],
  figures: [{ key: 'esim', before: 6.31, after: 6.42 }],
  models: [
    { tac: '35411277', field: 'esim', before: wrote('Not stated', 'اعلام نشده'), after: wrote('Yes', 'دارد'), bindings: 117_300 },
    { tac: '35918031', field: 'model', before: 'TA-1567', after: 'Nokia 110 4G', bindings: 1_420 },
    { tac: '86410907', field: 'model', before: null, after: 'Honor 400', bindings: 1_120 },
    { tac: '35240119', field: 'esim', before: wrote('Not stated', 'اعلام نشده'), after: wrote('Yes', 'دارد'), bindings: 900 },
    { tac: '86213404', field: 'maker', before: 'Beijing Xiaomi Electronics Co Ltd', after: 'Xiaomi Communications Co Ltd', bindings: 45 },
    { tac: '35330118', field: 'type', before: 'Handheld', after: 'Smartphone', bindings: 22 },
  ],
  rebuild: { marts: 31, planning: 190 },
}))
on('GET /tac-versions', () => [
  { id: 12, jobId: 9399, versionLabel: 'v2026.11.24', datasetDate: '2026-11-24', status: 'Ready', rowCount: 274_000, diffAgainstId: 11, tacsAdded: 605, tacsUpdated: 167, tacsRemoved: 0, tacsUnchanged: 273_228, createdAt: ago(60 * 24 * 6), activatedAt: null, activatedBy: null, supersededAt: null },
  { id: 11, jobId: 9350, versionLabel: 'v2026.11.09', datasetDate: '2026-11-09', status: 'Active', rowCount: 273_395, diffAgainstId: 10, tacsAdded: 588, tacsUpdated: 204, tacsRemoved: 0, tacsUnchanged: 272_603, createdAt: ago(60 * 24 * 42), activatedAt: ago(60 * 24 * 42), activatedBy: 'sara', supersededAt: null },
])
