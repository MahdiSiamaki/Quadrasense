/*
  What each card draws, in data: one snapshot per widget type, as the export endpoint returns it (types/snapshot.ts),
  and the same figures as the API answers them to a card on a live dashboard (`answer`). A test sees every word a card
  shows, in an export and on the page, without a network. Figures are real ones where the repository records them
  (delivery 247's KPIs, Samsung's 49,752,774 bindings); the rest are plausible and small.
*/
import type { CapabilitySupport, DailyChange, DailyChurn, DimensionCount, KpiSummary, VendorMovementResponse } from '@/api/dashboard'
import type { DeviceDetail } from '@/api/devices'
import type { ExplorerCatalogue, ExplorerQueryRequest, ExplorerResult } from '@/api/explorer'
import type { FeedQualityResponse, QualitySignalsResponse } from '@/api/quality'
import type { ImportJobSummary, ImportPage, QueueBlockage, SourceFreshness, WorkerHealth } from '@/api/imports'
import type { ModelArrivals, ModelArrivalStatus, ModelNetworkAge, NewModelsResponse } from '@/api/modelArrivals'
import type { BrandsView, EsimView, IotView, LifecycleView, PlanningClass, PlanningRun, PlanningTrendPoint, SlotsView, SunsetView } from '@/api/planning'
import type { RiskChangeDay, RiskDeviceTypes, RiskDistribution, RiskListResult, RiskOverview, RiskRule, RiskStatus } from '@/api/risk'
import type { TacVersion } from '@/features/imports/useTacVersions'
import type { SnapshotShapes } from '@/features/dashboard/types/snapshot'

export const KPI: KpiSummary = {
  activeBindings: 110_684_109,
  distinctSubscribers: 74_984_884,
  distinctSims: 76_314_146,
  distinctDevices: 82_066_166,
  // Of a planning run, which may be a few days older than the figures beside it.
  physicalPhones: 70_746_694,
  imeisPerPhone: 1.16,
  unknownDeviceBindings: 5_398_819,
  malformedImeiBindings: 41_088,
  setAsideBindings: 5_439_907,
  tacMatchedBindings: 110_335_702,
  tacCoveragePercent: 99.685,
  deliverySequence: 247,
  deliveryDate: '2026-10-06',
}

const days = (from: string, n: number) =>
  Array.from({ length: n }, (_, i) => new Date(Date.parse(`${from}T00:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10))

const CHANGE_DAYS = days('2026-09-07', 30)

/** Two days the source never sent: gaps in a series, and named under it. */
export const MISSING_DAYS = ['2026-09-21', '2026-10-01']
/** Two days whose file looked wrong, in different weeks and months: shaded, and named in a tooltip. */
export const FLAGGED_DAYS = ['2026-09-15', '2026-10-03']

export const CHANGES: DailyChange[] = CHANGE_DAYS.filter((date) => !MISSING_DAYS.includes(date)).map((date, i) => ({
  date,
  added: 210_000 + (i % 7) * 9_000,
  removed: 190_000 + (i % 5) * 11_000,
  net: 20_000 + (i % 7) * 9_000 - (i % 5) * 11_000,
  cumulative: 110_000_000 + i * 22_000,
  activeBindings: 110_000_000 + i * 22_000,
  ineffective: 3, redundantAdds: 2, orphanRemoves: 1,
  unknownDeviceRows: 5_398_819,
}))

export const FEED_QUALITY: FeedQualityResponse = {
  reference: { from: '2026-08-01', to: '2026-08-31', days: 31, multiplier: 3, minimumRate: 0.001 },
  days: CHANGE_DAYS.map((date) => ({
    date,
    rows: 400_000,
    sims: 380_000,
    unknownDeviceRows: 120,
    malformedImeiRows: 40,
    unknownTacRows: 900,
    shiftedImeiRows: FLAGGED_DAYS.includes(date) ? 52_000 : 10,
    multiNumberSims: 20,
    multiNumberSimRows: 40,
    flagged: FLAGGED_DAYS.includes(date),
    findings: FLAGGED_DAYS.includes(date)
      ? [{ check: 'ShiftedImei' as const, rate: 0.13, threshold: 0.0006, referenceMedian: 0.0002, flagged: true }]
      : [],
    unusual: [],
  })),
}

export const FRESHNESS: SourceFreshness[] = [
  {
    sourceCode: 'SQM',
    latestBusinessDate: '2026-10-06',
    latestImportedAt: '2026-11-03T08:12:00Z',
    daysBehind: 28,
    missingBusinessDates: MISSING_DAYS,
    failedLast7Days: 0,
    dashboardPendingSince: null,
    isSnapshot: false,
  },
  {
    sourceCode: 'TAC',
    latestBusinessDate: '2026-10-01',
    latestImportedAt: '2026-10-02T10:00:00Z',
    daysBehind: null,
    missingBusinessDates: [],
    failedLast7Days: 0,
    dashboardPendingSince: null,
    isSnapshot: true,
  },
]

export const TAC_VERSIONS: TacVersion[] = [
  {
    id: 4,
    jobId: 230,
    versionLabel: '2026-10-01',
    datasetDate: '2026-10-01',
    status: 'Active',
    rowCount: 191_384,
    diffAgainstId: 3,
    tacsAdded: 1_204,
    tacsUpdated: 87,
    tacsRemoved: 0,
    tacsUnchanged: 190_093,
    createdAt: '2026-10-02T10:00:00Z',
    activatedAt: '2026-10-02T10:20:00Z',
    activatedBy: 'admin',
    supersededAt: null,
  },
]

/** Stored names a card shows as they are: a vendor, a model, a GSMA device type. */
export const VENDORS: DimensionCount[] = [
  { key: 'Samsung', count: 49_752_774, percent: 44.95 },
  { key: 'Apple', count: 18_320_114, percent: 16.55 },
  { key: 'Xiaomi', count: 14_870_032, percent: 13.43 },
  { key: 'Huawei', count: 6_204_410, percent: 5.61 },
  { key: 'Nokia', count: 3_011_007, percent: 2.72 },
]

export const DEVICE_TYPES: DimensionCount[] = [
  { key: 'Smartphone', count: 98_120_400, percent: 88.65 },
  { key: 'Mobile Phone/Feature phone', count: 8_402_133, percent: 7.59 },
  { key: 'Tablet', count: 2_301_440, percent: 2.08 },
  { key: '(not stated)', count: 1_860_136, percent: 1.68 },
]

/** PI's own classes (`DeviceClassOf`): words, not stored data, so a Persian card names them in Persian. */
export const DEVICE_CLASSES: DimensionCount[] = [
  { key: 'Smartphone', count: 98_120_400, percent: 88.55 },
  { key: 'Feature phone', count: 8_402_133, percent: 7.58 },
  { key: 'Tablet', count: 2_301_440, percent: 2.08 },
  { key: 'IoT / M2M', count: 1_610_136, percent: 1.45 },
  { key: 'Wearable', count: 150_000, percent: 0.14 },
  { key: 'Other', count: 200_000, percent: 0.18 },
]

export const CAPABILITIES: CapabilitySupport[] = [
  { capability: 'LTE', supported: 91_000_000, unsupported: 12_000_000, unknown: 7_684_109, percentOfAssessable: 88.35, percentOfAll: 82.22, coveragePercent: 93.06 },
  { capability: '5G', supported: 23_500_000, unsupported: 79_500_000, unknown: 7_684_109, percentOfAssessable: 22.82, percentOfAll: 21.23, coveragePercent: 93.06 },
  { capability: 'eSIM', supported: 14_200_000, unsupported: 88_800_000, unknown: 7_684_109, percentOfAssessable: 13.79, percentOfAll: 12.83, coveragePercent: 93.06 },
  { capability: 'IMS emergency calling', supported: 60_100_000, unsupported: 42_900_000, unknown: 7_684_109, percentOfAssessable: 58.35, percentOfAll: 54.3, coveragePercent: 61.2 },
]

export const ARRIVALS_READY: ModelArrivalStatus = { ready: true, notReady: null, dataThrough: '2026-10-06', dataStart: '2026-01-26' }

export const NEW_MODELS: NewModelsResponse = {
  rows: [
    { tac: '35672854', brand: 'Samsung', model: 'Galaxy A26', deviceType: 'Smartphone', firstSeen: '2026-09-30', networkAgeDays: 6, daysSeen: 7, firstDayImeis: 41, handsets: 1_220, sims: 1_180 },
    { tac: '35882761', brand: 'Xiaomi', model: 'Redmi 15C', deviceType: 'Smartphone', firstSeen: '2026-09-24', networkAgeDays: 1, daysSeen: 2, firstDayImeis: 18, handsets: 640, sims: 655 },
    { tac: '86019503', brand: null, model: null, deviceType: null, firstSeen: '2026-09-20', networkAgeDays: null, daysSeen: 4, firstDayImeis: 2, handsets: null, sims: null },
  ],
  total: 12,
  page: 1,
  pageSize: 10,
  from: '2026-09-07',
  to: '2026-10-06',
  dataThrough: '2026-10-06',
  fewSimsLeftOut: 0,
}

export const ARRIVALS: ModelArrivals = {
  grain: 'month',
  periods: [
    { periodStart: '2026-07-01', models: 412, knownModels: 398 },
    { periodStart: '2026-08-01', models: 365, knownModels: 351 },
    { periodStart: '2026-09-01', models: 340, knownModels: 329 },
  ],
  dataStart: '2026-01-26',
}

const DELIVERED = CHANGE_DAYS.filter((date) => !MISSING_DAYS.includes(date))

export const CHURN: DailyChurn[] = DELIVERED.map((date, i) => ({ date, simChanges: 31_000 + (i % 6) * 1_200, deviceChanges: 880_000 + (i % 4) * 9_500 }))

/** Movement from the initial dump, so the card says so; one vendor started at nothing and has no percentage. */
export const VENDOR_MOVEMENT: VendorMovementResponse = {
  from: null,
  to: null,
  earliestAvailable: '2026-01-26',
  latestAvailable: '2026-10-06',
  networkPopulation: 110_684_109,
  networkPopulationAtStart: 122_020_400,
  networkChangePercent: -9.29,
  startIsInitialDump: true,
  rows: [
    { vendor: 'Samsung', added: 2_410_220, removed: 2_120_004, net: 290_216, population: 49_752_774, sharePercent: 44.95, populationAtStart: 53_010_000, populationChange: -3_257_226, populationChangePercent: -6.14, vsNetworkPoints: 3.15, netPercentOfPopulation: 0.58 },
    { vendor: 'Apple', added: 610_400, removed: 702_900, net: -92_500, population: 18_320_114, sharePercent: 16.55, populationAtStart: 19_800_000, populationChange: -1_479_886, populationChangePercent: -7.47, vsNetworkPoints: 1.82, netPercentOfPopulation: -0.5 },
    { vendor: 'Xiaomi', added: 1_204_000, removed: 1_388_000, net: -184_000, population: 14_870_032, sharePercent: 13.43, populationAtStart: 17_400_000, populationChange: -2_529_968, populationChangePercent: -14.54, vsNetworkPoints: -5.25, netPercentOfPopulation: -1.24 },
    { vendor: 'Nokia', added: 3_100, removed: 0, net: 3_100, population: 3_100, sharePercent: 0, populationAtStart: 0, populationChange: 3_100, populationChangePercent: null, vsNetworkPoints: null, netPercentOfPopulation: null },
  ],
}

/** Categories the page knows by code, in each group, current and historical - worded as the API words them. */
export const QUALITY_SIGNALS: QualitySignalsResponse = {
  available: true,
  reason: null,
  runId: 41,
  asOf: '2026-10-06',
  publishedAt: '2026-11-03T09:00:00Z',
  bases: [
    { code: 'active', label: 'Active bindings', bindings: 110_684_109, numbers: 74_984_884, sims: 76_314_146, imeis: 82_066_166 },
    { code: 'history_all', label: 'Every binding ever', bindings: 402_118_300, numbers: 120_400_000, sims: 131_800_000, imeis: 190_200_000 },
  ],
  categories: [
    { code: 'missing_imei', group: 'identifiers', label: "Missing IMEI", meaning: "The handset's identity is the feed's '000000': the network did not know the device. Stored, and left out of every count.", base: 'active', bindings: 5_398_819, numbers: 5_100_000, sims: 5_200_000, imeis: 0, periods: 0, share: 0.0488 },
    { code: 'shifted_imei', group: 'identifiers', label: "Shifted IMEI", meaning: "The 15 September shape: the first digit dropped and a 0 added, so the TAC is not a real one.", base: 'active', bindings: 41_088, numbers: 40_100, sims: 40_900, imeis: 39_000, periods: 0, share: 0.0004 },
    { code: 'redundant_add', group: 'sequences', label: "Added while already held", meaning: "The feed added the binding when it already held it: an add with no remove since the last add.", base: 'history_all', bindings: 1_204_330, numbers: 1_100_000, sims: 1_150_000, imeis: 1_180_000, periods: 1_390_220, share: 0.003 },
    { code: 'period_same_day', group: 'lifetimes', label: "Period: removed the day it was added", meaning: "An add and a remove on the same day.", base: 'history_all', bindings: 3_880_100, numbers: 3_100_000, sims: 3_300_000, imeis: 3_700_000, periods: 4_010_000, share: 0.0096 },
  ],
}

const RULE = (rule: string, family: RiskRule['family'], list: RiskRule['list'], unit: string, windowDays: number | null, more: Partial<RiskRule> = {}): RiskRule => ({
  rule,
  family,
  list,
  unit,
  what: 'As the API words it.',
  windowDays,
  windowFrom: windowDays === null ? null : DELIVERED[DELIVERED.length - windowDays] ?? DELIVERED[0]!,
  windowTo: windowDays === null ? null : '2026-10-06',
  daysWithData: windowDays === null ? null : Math.min(windowDays, 28),
  threshold: 5,
  tacsThreshold: null,
  floor: 3,
  ceiling: 'RiskSignal',
  cappingChecks: [],
  flaggedDays: [],
  hasDataQualityView: windowDays !== null,
  ...more,
})

/** Every rule as the server configures it; one waits for calibration, and two are held by feed checks. */
export const RISK_RULES: RiskRule[] = [
  RULE('SharedImeiSims30', 'Imei', 'ImeiWindow', 'SIMs (IMSIs)', 30, { cappingChecks: ['ShiftedImei'], flaggedDays: [FLAGGED_DAYS[0]!] }),
  RULE('SharedImeiNumbers30', 'Imei', 'ImeiWindow', 'numbers', 30),
  RULE('SharedImeiSimsEver', 'Imei', 'ImeiLifetime', 'SIMs (IMSIs)', null, { threshold: 20 }),
  RULE('SharedImeiSimsNotRemoved', 'Imei', 'ImeiLifetime', 'SIMs (IMSIs)', null, { threshold: 10 }),
  RULE('HighDeviceCount30', 'Sim', 'Sims', 'IMEIs', 30, { cappingChecks: ['MultiNumberSim', 'ShiftedImei'], flaggedDays: FLAGGED_DAYS }),
  RULE('RapidDeviceChange7', 'Sim', 'Sims', 'IMEIs', 7, { ceiling: 'SuspiciousPattern' }),
  RULE('Randomisation20', 'Sim', 'Sims', 'IMEIs', 20, { threshold: 8, tacsThreshold: 3 }),
  RULE('RepeatedSimChange7', 'Number', 'Numbers', 'SIM changes', 7, { threshold: null, ceiling: 'Anomaly', cappingChecks: ['MultiNumberSim'] }),
]

export const RISK_STATUS: RiskStatus = {
  ready: true,
  notReady: null,
  calibrated: true,
  ruleSetVersion: 'v3.2',
  maxDefectShare: 0.5,
  dataThrough: '2026-10-06',
  run: { asOf: '2026-10-06', publishedAt: '2026-11-03T09:00:00Z', stale: null },
  rules: RISK_RULES,
  deviceTypes: ['Smartphone', 'Mobile Phone/Feature phone', 'Tablet'],
}

export const RISK_OVERVIEW: RiskOverview = {
  ruleSetVersion: 'v3.2',
  asOf: '2026-10-06',
  comparedWith: '2026-10-05',
  // Two lists far longer than in the clean month are held as a whole; on the others each entry has its own level.
  rules: [
    { rule: 'SharedImeiSims30', level: 'Anomaly', capped: true, listed: 1_204, signals: 0, anomalies: 1_204, dataQuality: 2_390, newEntries: 12, reference: 500 },
    { rule: 'SharedImeiNumbers30', level: 'RiskSignal', capped: false, listed: 812, signals: 790, anomalies: 22, dataQuality: 41, newEntries: 1, reference: 790 },
    { rule: 'SharedImeiSimsEver', level: 'Anomaly', capped: false, listed: 30_118, signals: 0, anomalies: 30_118, dataQuality: 0, newEntries: null, reference: null },
    { rule: 'SharedImeiSimsNotRemoved', level: 'Anomaly', capped: false, listed: 9_877, signals: 0, anomalies: 9_877, dataQuality: 0, newEntries: null, reference: null },
    { rule: 'HighDeviceCount30', level: 'Anomaly', capped: true, listed: 688, signals: 0, anomalies: 688, dataQuality: 1_310, newEntries: 31, reference: 493 },
    { rule: 'RapidDeviceChange7', level: 'SuspiciousPattern', capped: false, listed: 96, signals: 90, anomalies: 6, dataQuality: 12, newEntries: 8, reference: 488 },
    { rule: 'Randomisation20', level: 'RiskSignal', capped: false, listed: 57, signals: 57, anomalies: 0, dataQuality: 3, newEntries: 0, reference: 486 },
    { rule: 'RepeatedSimChange7', level: 'Anomaly', capped: false, listed: 0, signals: 0, anomalies: 0, dataQuality: 0, newEntries: 0, reference: 49 },
  ],
}

export const RISK_DISTRIBUTION: RiskDistribution = {
  rule: 'SharedImeiSims30',
  unit: 'SIMs (IMSIs)',
  threshold: 5,
  floor: 3,
  buckets: [
    { from: 3, to: 4, clean: 41_200, raw: 44_010 },
    { from: 4, to: 5, clean: 9_310, raw: 10_220 },
    { from: 5, to: 6, clean: 1_020, raw: 1_870 },
    { from: 6, to: 11, clean: 160, raw: 420 },
    { from: 11, to: null, clean: 24, raw: 96 },
  ],
  asOf: '2026-10-06',
}

export const RISK_DEVICE_TYPES: RiskDeviceTypes = {
  rule: 'HighDeviceCount30',
  basis: 'most frequent TAC in 20 days',
  rows: [
    { deviceType: 'Smartphone', entities: 402 },
    { deviceType: 'Mobile Phone/Feature phone', entities: 71 },
    { deviceType: 'Tablet', entities: 15 },
  ],
}

export const RISK_DAILY: { days: RiskChangeDay[] } = {
  days: DELIVERED.map((date, i) => ({
    date,
    changes: 3_100 + (i % 5) * 140,
    setAside: FLAGGED_DAYS.includes(date) ? 1_250 : 40,
    flagged: FLAGGED_DAYS.includes(date) ? ['MultiNumberSim'] : [],
  })),
}

/** A reason is the API's own sentence, English until the API's words are translated (doc 22, step 5). */
export const RISK_REASON = 'Added to 9 IMEIs in 30 days, more than 5 (rules v3.2).'

export const RISK_LIST: RiskListResult = {
  rule: 'HighDeviceCount30',
  view: 'risk',
  kind: 'imsi',
  threshold: 5,
  tacsThreshold: null,
  overridden: false,
  columns: [
    { name: 'imeis30', label: 'IMEIs added, 30 days', type: 'Number' },
    { name: 'maxDay30', label: 'On', type: 'Date' },
    { name: 'topTacs20', label: 'Top TACs, 20 days', type: 'Tags' },
    { name: 'brand', label: 'Brand', type: 'Text' },
  ],
  rows: [
    {
      key: '432110000000001',
      drillable: true,
      level: 'RiskSignal',
      assessable: true,
      isNew: true,
      reasons: [{ rule: 'HighDeviceCount30', level: 'RiskSignal', value: 9, threshold: 5, capped: false, text: RISK_REASON }],
      values: { imeis30: 9, maxDay30: '2026-10-02', topTacs20: ['35672854', '86019503'], brand: 'Samsung' },
    },
    {
      key: '4321100******02',
      drillable: false,
      level: 'Anomaly',
      assessable: false,
      isNew: false,
      reasons: [{ rule: 'HighDeviceCount30', level: 'Anomaly', value: 7, threshold: 5, capped: true, text: RISK_REASON }],
      values: { imeis30: 7, maxDay30: null, topTacs20: [], brand: null },
    },
  ],
  total: 120,
  reachable: 100,
  page: 1,
  pageSize: 25,
  masked: true,
  ruleSetVersion: 'v3.2',
  asOf: '2026-10-06',
  comparedWith: '2026-10-05',
  newEntries: 1,
  elapsedMs: 210,
}

/** The pipeline in trouble, so every line the cards can say is said. */
export const WORKER_HEALTH: WorkerHealth = {
  queued: 3,
  running: 1,
  retrying: 1,
  failedLast24Hours: 2,
  oldestQueuedAt: '2026-11-03T07:00:00Z',
  activeWorkers: 1,
  workerHostedInApi: true,
  stalled: true,
  staleLeases: 1,
  storeReachable: false,
}

/** The marts a day behind the import history, figures waiting for queued files, and more missing runs than are shown. */
export const OPS_FRESHNESS: SourceFreshness[] = [
  {
    ...FRESHNESS[0]!,
    failedLast7Days: 1,
    dashboardPendingSince: '2026-11-03T06:00:00Z',
    missingBusinessDates: ['2026-08-02', '2026-08-09', '2026-08-16', '2026-08-23', '2026-08-30', ...MISSING_DAYS],
  },
  FRESHNESS[1]!,
]

export const TAC_VERSIONS_PENDING: TacVersion[] = [
  ...TAC_VERSIONS,
  { ...TAC_VERSIONS[0]!, id: 5, jobId: 251, versionLabel: '2026-11-01', datasetDate: '2026-11-01', status: 'Ready', activatedAt: null, activatedBy: null },
]

export const BLOCKAGES: QueueBlockage[] = [
  { sourceCode: 'SQM', businessDate: '2026-09-21', jobId: 231, status: 'FAILED', waiting: 1 },
  { sourceCode: 'SQM', businessDate: '2026-10-01', jobId: 240, status: 'CANCELLED', waiting: 4 },
]

const JOB = (jobId: number, more: Partial<ImportJobSummary>): ImportJobSummary => ({
  jobId,
  sourceCode: 'SQM',
  originalFileName: `SQM_${jobId}.csv.gz`,
  fileBytes: 41_200_000,
  status: 'Completed',
  businessDate: '2026-10-06',
  revision: 1,
  isEffective: true,
  attempt: 1,
  rowsInput: 401_220,
  rowsInserted: 401_100,
  rowsInvalid: 120,
  warningCount: 0,
  errorCount: 0,
  createdAt: '2026-11-03T08:00:00Z',
  startedAt: '2026-11-03T08:01:00Z',
  finishedAt: '2026-11-03T08:12:00Z',
  durationMs: 660_000,
  createdBy: 'admin',
  errorSummary: null,
  cancellable: false,
  cancelRequested: false,
  currentStage: null,
  stageStartedAt: null,
  ...more,
})

/** A landed file, one superseded by a later revision, one that failed, one partly done and one still running. */
export const IMPORT_PAGE: ImportPage = {
  items: [
    JOB(252, {}),
    JOB(249, { isEffective: false }),
    JOB(248, { status: 'Failed', rowsInput: 0, errorSummary: 'As the API words it.' }),
    JOB(247, { status: 'PartiallyCompleted' }),
    JOB(253, { status: 'Importing', finishedAt: null, cancellable: true, currentStage: 'IMPORTING' }),
  ],
  total: 312,
  page: 1,
  pageSize: 10,
}

export const NETWORK_AGE: ModelNetworkAge = {
  tac: '35672854',
  inDump: true,
  firstSeen: '2026-01-26',
  networkAgeDays: 253,
  atLeast: true,
  daysSeen: 240,
  dataThrough: '2026-10-06',
}

/** A model as the device page has it; the card reads only its names. */
export const DEVICE = { tac: '35672854', manufacturer: 'Samsung Korea', brand: 'Samsung', model: 'SM-A266B', marketingName: 'Galaxy A26' } as unknown as DeviceDetail

export const EXPLORER_CATALOGUE: ExplorerCatalogue = {
  datasets: [
    { dataset: 'Bindings', label: 'Current bindings', description: 'As the API words it.', fields: [], defaultColumns: [] },
    { dataset: 'Events', label: 'The event log', description: 'As the API words it.', fields: [], defaultColumns: [] },
  ],
  maxPageSize: 50,
  maxReachableRows: 10_000,
  budgetRows: 200_000_000,
  dataThrough: '2026-10-06',
}

/** A saved question: counts of the event log by vendor over its last 30 days. */
export const EXPLORER_QUERY: ExplorerQueryRequest = {
  dataset: 'Events',
  where: null,
  groupBy: ['vendor'],
  measures: [{ name: 'count', aggregate: 'Count', field: null, activeOnly: false }],
}

/** A group column the catalogue names and a measure a person named: both shown as they are. */
export const EXPLORER_RESULT: ExplorerResult = {
  columns: [
    { name: 'vendor', label: 'Vendor', type: 'Text', masked: false },
    { name: 'count', label: 'count', type: 'Number', masked: false },
  ],
  rows: [
    ['Samsung', 1_204_330],
    ['Apple', 410_220],
  ],
  total: 12,
  reachable: 12,
  page: 1,
  pageSize: 20,
  plan: { source: 'events', access: 'RangeRead', estimatedRows: 12_400_000, verdict: 'Moderate', budgetRows: 200_000_000, notes: [] },
  elapsedMs: 1_840,
  rowsRead: 12_400_000,
}

const RUN: PlanningRun = {
  runId: 1791000000000, asOfSequence: 247, asOfDate: '2026-10-06', publishedAt: '2026-10-07T05:00:00Z', hasNumbers: true, hasModelIndex: true, method: 2,
}
const CLASS = (key: string, label: string, numbers: number, sharePercent: number): PlanningClass =>
  ({ class: key, label, numbers, bindings: numbers, handsets: numbers, sharePercent })
/** Two deliveries of each class, the older by the method before. */
const TREND = (classes: PlanningClass[]): PlanningTrendPoint[] => classes.flatMap((c) => [
  { method: 1, asOfSequence: 240, asOfDate: '2026-09-29', class: c.class, numbers: c.numbers - 1_000, bindings: c.numbers },
  { method: 2, asOfSequence: 247, asOfDate: '2026-10-06', class: c.class, numbers: c.numbers, bindings: c.numbers },
])
const SUNSET_CLASSES = [
  CLASS('ready-lte', 'Ready: LTE or 5G', 58_000_000, 77.35), CLASS('ready-lpwan', 'Ready: LTE-M / NB-IoT only', 12_000, 0.02),
  CLASS('exposed', 'Exposed: 2G/3G only', 14_600_000, 19.47), CLASS('not-assessable', 'Not assessable', 2_372_884, 3.16),
]
const ESIM_CLASSES = [
  CLASS('capable', 'An eSIM-capable handset', 11_200_000, 14.94), CLASS('not-capable', 'No eSIM-capable handset, every one known', 61_000_000, 81.35),
  CLASS('not-stated', 'Not stated for at least one handset', 2_784_884, 3.71),
]
/** This view sends codes and the page words them, so its labels are never shown. */
const SLOT_CLASSES = [
  CLASS('one-slot', 'one-slot', 45_000_000, 60.01), CLASS('both-slots', 'both-slots', 9_000_000, 12), CLASS('single-sim', 'single-sim', 15_000_000, 20),
  CLASS('not-known', 'not-known', 5_984_884, 7.98),
]
const PART = (key: string, label: string, numbers: number, handsets: number) => ({ key, label, tac: null, numbers, bindings: numbers, handsets })

export const SUNSET: SunsetView = {
  run: RUN, filtered: false, totalNumbers: 74_984_884, classes: SUNSET_CLASSES, notAssessable: [], exposedGsmOnly: 0, exposedIot: 0, paired: 0,
  trend: TREND(SUNSET_CLASSES), modelTrend: [], noData: [],
}
export const ESIM: EsimView = { run: RUN, filtered: false, totalNumbers: 74_984_884, classes: ESIM_CLASSES, trend: TREND(ESIM_CLASSES), modelTrend: [], noData: [] }
export const SLOTS: SlotsView = {
  run: RUN, filtered: false, built: true, totalNumbers: 74_984_884, classes: SLOT_CLASSES, trend: TREND(SLOT_CLASSES).filter((p) => p.method === 2),
  phones: { handsets: 82_066_166, phones: 70_746_694 }, noData: [],
}
export const IOT: IotView = {
  run: RUN, devices: { ...CLASS('iot', 'IoT / M2M devices', 1_500_000, 2), handsets: 1_610_000 },
  byDeviceType: [PART('Modem', 'Modem', 900_000, 950_000), PART('Module', 'Module', 600_000, 660_000)],
  exposure: [
    PART('2g-only', 'GSM (2G) only', 700_000, 730_000), PART('2g-3g', '2G and 3G, no LTE', 300_000, 320_000), PART('lpwan', 'LTE-M / NB-IoT only', 10_000, 10_000),
    PART('lte', 'LTE or 5G', 480_000, 540_000), PART('unknown', 'Not stated: no band listed', 10_000, 10_000),
  ],
  simRotation: ['1 SIM', '2 SIMs', '3-5 SIMs', '6-10 SIMs', '11-50 SIMs', 'more than 50 SIMs'].map((key, i) => PART(key, key, 1_000_000 / (i + 1), 0)),
  notClassified: CLASS('none', 'Not classified', 1_000, 0), noData: [],
}
export const LIFECYCLE: LifecycleView = {
  run: RUN, filtered: false, built: true, firstMonth: '2026-01', lastMonth: '2026-10', changes: 14_600_000,
  kinds: [
    { kind: 'newer', label: 'To a newer model (an upgrade)', changes: 8_030_000, sharePercent: 55 },
    { kind: 'older', label: 'To an older model', changes: 5_840_000, sharePercent: 40 },
    { kind: 'not-stated', label: 'Neither: same allocation date, or one not stated', changes: 584_000, sharePercent: 4 },
    { kind: 'same-model', label: 'The same model again', changes: 146_000, sharePercent: 1 },
  ],
  vendorMoves: [{ from: 'Samsung', to: 'Xiaomi', changes: 1_300_000, upgrades: 900_000 }, { from: 'Xiaomi', to: 'Samsung', changes: 1_000_000, upgrades: 400_000 }],
  modelMoves: [{ from: 'Galaxy A12', to: 'Redmi 15C', changes: 9_100, upgrades: 9_100 }],
  cohorts: [], dump: null, notAssessedNumbers: 0, pairedModels: 4_012, deviceAge: [], modelAge: [], noData: [],
}
const BRAND = (brand: string, left: number, stayed: number, gained: number) => ({
  brand, left, stayed, gained, lost: left - stayed, net: gained - (left - stayed),
  to: [{ brand: 'Apple', changes: 40_000 }], from: [{ brand: 'Nokia', changes: 30_000 }], months: [{ month: '2026-09', stayedPercent: 41.8, net: -4_000 }],
})
export const BRANDS: BrandsView = {
  run: RUN, built: true, months: ['2026-01', '2026-09', '2026-10'], month: null, changes: 14_100_000, sameModel: 146_000,
  // A brand nobody left yet has no share.
  rows: [BRAND('Samsung', 5_900_000, 2_513_000, 3_100_000), BRAND('Xiaomi', 3_700_000, 1_202_000, 2_900_000), BRAND('Nokia', 0, 0, 12)],
}
const CLASSES_BY_VIEW = { sunset: SUNSET, esim: ESIM, slots: SLOTS }

/** One snapshot for each type that draws data; `risk.list`, the Explorer question and the quick lookup have none. */
export const SNAPSHOTS: Partial<{ [T in keyof SnapshotShapes]: SnapshotShapes[T] }> = {
  'metric.kpi': { kpi: KPI },
  'metric.kpiSummary': { kpi: KPI },
  'population.trend': { changes: CHANGES, feedQuality: FEED_QUALITY, freshness: FRESHNESS },
  'device.top': { rows: VENDORS },
  'device.distribution': { rows: DEVICE_TYPES },
  'device.classMix': { rows: DEVICE_CLASSES },
  'device.capabilities': { capabilities: CAPABILITIES, tacVersions: TAC_VERSIONS },
  'device.newModels': { status: ARRIVALS_READY, models: NEW_MODELS },
  'device.modelArrivals': { status: ARRIVALS_READY, arrivals: ARRIVALS },
  'change.daily': { changes: CHANGES, feedQuality: FEED_QUALITY, freshness: FRESHNESS },
  'change.simHandset': { churn: CHURN, feedQuality: FEED_QUALITY },
  'change.vendorMovement': { movement: VENDOR_MOVEMENT },
  'change.periodComparison': { changes: CHANGES, churn: CHURN },
  'quality.enrichment': { kpi: KPI },
  'quality.feedTrend': { feedQuality: FEED_QUALITY },
  'quality.flaggedDays': { feedQuality: FEED_QUALITY, freshness: FRESHNESS },
  'quality.signals': { signals: QUALITY_SIGNALS },
  'risk.status': { status: RISK_STATUS },
  'risk.overview': { status: RISK_STATUS, overview: RISK_OVERVIEW },
  'risk.distribution': { status: RISK_STATUS, distribution: RISK_DISTRIBUTION },
  'risk.deviceTypes': { status: RISK_STATUS, deviceTypes: RISK_DEVICE_TYPES },
  'risk.simChangeEvidence': { status: RISK_STATUS, daily: RISK_DAILY },
  'risk.evidenceQuality': { status: RISK_STATUS, overview: RISK_OVERVIEW },
  'ops.freshness': { freshness: OPS_FRESHNESS, workerHealth: WORKER_HEALTH, tacVersions: TAC_VERSIONS_PENDING, kpi: { ...KPI, deliveryDate: '2026-10-05' } },
  'ops.recentImports': { page: IMPORT_PAGE },
  'ops.importStatus': { workerHealth: WORKER_HEALTH, freshness: FRESHNESS },
  'ops.workerHealth': { workerHealth: WORKER_HEALTH, freshness: OPS_FRESHNESS },
  'ops.blockages': { blockages: BLOCKAGES, freshness: FRESHNESS },
  'ops.tacVersion': { tacVersions: TAC_VERSIONS_PENDING },
  'planning.classes': { view: SUNSET },
  'planning.iot': { view: IOT },
  'planning.lifecycle': { view: LIFECYCLE },
  'planning.brands': { view: BRANDS },
  'tools.modelNetworkAge': { age: NETWORK_AGE, device: DEVICE },
}

/** What the server puts into an export for a card set this way: the readiness card holds the view it asks for. */
export function snapshotOf(type: string, config: Record<string, unknown>): unknown {
  if (type === 'planning.classes') return { view: CLASSES_BY_VIEW[config.view as keyof typeof CLASSES_BY_VIEW] }
  if (type === 'planning.brands' && config.period === 'month') return { view: { ...BRANDS, month: '2026-09' } }
  return SNAPSHOTS[type as keyof typeof SNAPSHOTS]
}

/** What the API answers a live card, by path: the snapshots' figures. Undefined for a path no covered card asks. */
export function answer(path: string): unknown {
  const route = path.split('?')[0]!
  if (route === '/api/v1/dashboard/kpi') return KPI
  if (route.startsWith('/api/v1/dashboard/top/')) return VENDORS
  if (route.startsWith('/api/v1/dashboard/distribution/')) return DEVICE_TYPES
  if (route === '/api/v1/dashboard/device-class-mix') return DEVICE_CLASSES
  if (route === '/api/v1/dashboard/capabilities') return CAPABILITIES
  if (route === '/api/v1/dashboard/daily-changes') return CHANGES
  if (route === '/api/v1/quality/days') return FEED_QUALITY
  if (route === '/api/v1/imports/freshness') return FRESHNESS
  if (route === '/api/v1/tac-versions') return TAC_VERSIONS
  if (route === '/api/v1/devices/arrivals/status') return ARRIVALS_READY
  if (route === '/api/v1/devices/new-models') return NEW_MODELS
  if (route === '/api/v1/devices/arrivals') return ARRIVALS
  if (route === '/api/v1/dashboard/daily-churn') return CHURN
  if (route === '/api/v1/dashboard/vendor-movement') return VENDOR_MOVEMENT
  if (route === '/api/v1/quality/signals') return QUALITY_SIGNALS
  if (route === '/api/v1/risk/status') return RISK_STATUS
  if (route === '/api/v1/risk/overview') return RISK_OVERVIEW
  if (route === '/api/v1/risk/distribution') return RISK_DISTRIBUTION
  if (route === '/api/v1/risk/device-types') return RISK_DEVICE_TYPES
  if (route === '/api/v1/risk/daily') return RISK_DAILY
  if (route === '/api/v1/imports') return IMPORT_PAGE
  if (route === '/api/v1/imports/worker-health') return WORKER_HEALTH
  if (route === '/api/v1/imports/blockages') return BLOCKAGES
  if (route === '/api/v1/explorer/catalogue') return EXPLORER_CATALOGUE
  if (route === '/api/v1/planning/sunset') return SUNSET
  if (route === '/api/v1/planning/esim') return ESIM
  if (route === '/api/v1/planning/slots') return SLOTS
  if (route === '/api/v1/planning/iot') return IOT
  if (route === '/api/v1/planning/lifecycle') return LIFECYCLE
  if (route === '/api/v1/planning/brands') return BRANDS
  if (/^\/api\/v1\/devices\/\d{8}\/network-age$/.test(route)) return NETWORK_AGE
  if (/^\/api\/v1\/devices\/\d{8}$/.test(route)) return DEVICE
  return undefined
}

/** What the API answers a card's audited run: a risk list, an Explorer question. */
export function answerRun(path: string): unknown {
  if (path === '/api/v1/risk/list') return RISK_LIST
  if (path === '/api/v1/explorer/query') return EXPLORER_RESULT
  return undefined
}
