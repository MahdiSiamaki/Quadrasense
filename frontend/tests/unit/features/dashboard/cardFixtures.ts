/*
  What each card draws, in data: one snapshot per widget type, as the export endpoint returns it (types/snapshot.ts),
  and the same figures as the API answers them to a card on a live dashboard (`answer`). A test sees every word a card
  shows, in an export and on the page, without a network. Figures are real ones where the repository records them
  (delivery 247's KPIs, Samsung's 49,752,774 bindings); the rest are plausible and small.
*/
import type { CapabilitySupport, DailyChange, DimensionCount, KpiSummary } from '@/api/dashboard'
import type { FeedQualityResponse } from '@/api/quality'
import type { SourceFreshness } from '@/api/imports'
import type { ModelArrivals, ModelArrivalStatus, NewModelsResponse } from '@/api/modelArrivals'
import type { TacVersion } from '@/features/imports/useTacVersions'
import type { SnapshotShapes } from '@/features/dashboard/types/snapshot'

export const KPI: KpiSummary = {
  activeBindings: 110_684_109,
  distinctSubscribers: 74_984_884,
  distinctSims: 76_314_146,
  distinctDevices: 82_066_166,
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

/** One snapshot for each type this file covers so far: the overview and the device cards. */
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
  return undefined
}
