/**
 * The figures a KPI widget can show, each with the words that make it readable.
 *
 * The first six are the dashboard page's KPI row, and their identifier, qualifier and definition are
 * the page's own text, unchanged: each one was written after a measurement showed the figure being
 * misread. The other three are the page's Enrichment breakdown, as cards.
 */
import type { KpiSummary } from '@/api/dashboard'
import { formatDecimal, formatPercent } from '@/lib/format'
import type { OptionId } from '@/features/dashboard/types/widget'
import { presetDescription } from '@/features/dashboard/registry/words'
import { i18n } from '@/i18n'

/** A KPI card's words, in the person's language. */
function word(key: string, values: Record<string, string> = {}): string {
  return i18n.global.t(`dashboard.cards.kpi.${key}`, values)
}

export const KPI_METRICS = [
  'activeBindings',
  'distinctSubscribers',
  'distinctSims',
  'distinctDevices',
  'physicalPhones',
  'unknownDeviceBindings',
  'malformedImeiBindings',
  'tacMatchedBindings',
  'unregisteredTacBindings',
  'tacCoveragePercent',
] as const

export type KpiMetric = (typeof KPI_METRICS)[number]

export type KpiNumberFormat = 'compact' | 'full'

export interface KpiMetricSpec {
  /** The card's label. */
  label: string
  /** The metric in the configure form and the catalogue: unit named, estimates said. */
  option: OptionId
  /** What it counts, in monospace under the figure. */
  identifier: string
  /** A fixed qualifier, or one computed from the summary ("7.6% of bindings"). */
  qualifier: string | ((kpi: KpiSummary, precision: number) => string | undefined) | undefined
  definition: string
  percent: boolean
  tone: 'default' | 'warning'
  /** Undefined where the API does not have it yet: the card then shows a dash, never a zero. */
  value: (kpi: KpiSummary) => number | undefined
}

/**
 * Every active row: the bindings counted and the rows with no handset that they leave out.
 */
export function activeRows(kpi: KpiSummary): number {
  return kpi.activeBindings + (kpi.setAsideBindings ?? 0)
}

/**
 * Bindings with a well-formed IMEI whose TAC is absent from the GSMA database.
 *
 * Computed from exact counts the API returns, never from the coverage percentage.
 * Deriving it from a figure rounded to three decimals put this ~30,000 rows off
 * the true 255,676 - a rounding artifact presented as a count, on the screen
 * whose whole job is to report data quality accurately.
 */
export function unregisteredTacBindings(kpi: KpiSummary): number {
  return (
    activeRows(kpi) -
    kpi.tacMatchedBindings -
    kpi.unknownDeviceBindings -
    kpi.malformedImeiBindings -
    (kpi.invalidImeiBindings ?? 0)
  )
}

/** "7.6% of bindings", from exact counts; nothing when there are no bindings to be a share of. */
export function shareOfBindings(count: number, kpi: KpiSummary, precision: number): string | undefined {
  if (!kpi.activeBindings) return undefined
  return word('shareOfBindings', { share: formatPercent((count / kpi.activeBindings) * 100, precision) })
}

/** "4.6% of active rows": for the rows with no handset, which are not a share of what is counted. */
export function shareOfRows(count: number, kpi: KpiSummary, precision: number): string | undefined {
  const rows = activeRows(kpi)
  if (!rows) return undefined
  return word('shareOfRows', { share: formatPercent((count / rows) * 100, precision) })
}

export const KPI_METRIC_SPECS: Record<KpiMetric, KpiMetricSpec> = {
  activeBindings: {
    get label() {
      return word('labels.activeBindings')
    },
    option: 'activeBindings',
    identifier: 'MSISDN + IMSI + IMEI',
    qualifier: undefined,
    get definition() {
      return presetDescription('metric.kpi', 'activeBindings')
    },
    percent: false,
    tone: 'default',
    value: (k) => k.activeBindings,
  },
  /*
    Same accumulation as Handsets, smaller but not small: a number stays counted until the
    source removes it. Measured by how recently the feed last said anything about each
    number - 27.7% have NEVER appeared in a daily file, and only 36.1% were confirmed in the
    last 30 days. "still counted" is the honest short form.
  */
  distinctSubscribers: {
    get label() {
      return word('labels.distinctSubscribers')
    },
    option: 'subscribersEstimated',
    identifier: 'MSISDN',
    get qualifier() {
      return word('dormant')
    },
    get definition() {
      return presetDescription('metric.kpi', 'distinctSubscribers')
    },
    percent: false,
    tone: 'default',
    value: (k) => k.distinctSubscribers,
  },
  distinctSims: {
    get label() {
      return word('labels.distinctSims')
    },
    option: 'simCardsEstimated',
    identifier: 'IMSI',
    get qualifier() {
      return word('dormant')
    },
    get definition() {
      return presetDescription('metric.kpi', 'distinctSims')
    },
    percent: false,
    tone: 'default',
    value: (k) => k.distinctSims,
  },
  /*
    The qualifier says "includes replaced" because this figure is not what its label
    suggests, and the difference is large enough to change a conclusion.

    It counts IMEIs holding an ACTIVE binding, and a binding stays active until the source
    removes it - so a phone somebody replaced is still in here. Measured: 1.079 handsets per
    SIM across the whole population, against 0.996 for bindings the feed confirmed within
    the last 30 days, where the ratio is the 1:1 it should be. The gap is accumulated
    history, not devices.

    Stated on the face of the card rather than only in the tooltip: a reader who never
    hovers would otherwise read it as "phones on the network today", which is the exact
    misreading that prompted this.
  */
  distinctDevices: {
    get label() {
      return word('labels.distinctDevices')
    },
    option: 'handsetsEstimated',
    identifier: 'IMEI',
    get qualifier() {
      return word('replaced')
    },
    get definition() {
      return presetDescription('metric.kpi', 'distinctDevices')
    },
    percent: false,
    tone: 'default',
    value: (k) => k.distinctDevices,
  },
  /*
    The same IMEIs with a phone's two counted once, where the pair is known (ADR-037). Its qualifier is the ratio,
    because that is what separates it from the card before it: about 1.2 IMEIs a phone.
  */
  physicalPhones: {
    get label() {
      return word('labels.physicalPhones')
    },
    option: 'physicalPhonesEstimated',
    get identifier() {
      return word('imeiPairs')
    },
    qualifier: (k) => k.physicalPhones == null ? word('notCountedYet')
      : k.imeisPerPhone ? word('imeisEach', { n: formatDecimal(k.imeisPerPhone, 2) }) : word('replaced'),
    get definition() {
      return presetDescription('metric.kpi', 'physicalPhones')
    },
    percent: false,
    tone: 'default',
    value: (k) => k.physicalPhones ?? undefined,
  },
  unknownDeviceBindings: {
    get label() {
      return word('labels.unknownDeviceBindings')
    },
    option: 'unknownDeviceBindings',
    identifier: 'IMEI = 000000',
    qualifier: (k, precision) => shareOfRows(k.unknownDeviceBindings, k, precision),
    get definition() {
      return presetDescription('metric.kpi', 'unknownDeviceBindings')
    },
    percent: false,
    tone: 'warning',
    value: (k) => k.unknownDeviceBindings,
  },
  malformedImeiBindings: {
    get label() {
      return word('labels.malformedImeiBindings')
    },
    option: 'malformedImeiBindings',
    get identifier() {
      return word('malformedImei')
    },
    qualifier: (k, precision) => shareOfRows(k.malformedImeiBindings, k, precision),
    get definition() {
      return presetDescription('metric.kpi', 'malformedImeiBindings')
    },
    percent: false,
    tone: 'warning',
    value: (k) => k.malformedImeiBindings,
  },
  tacMatchedBindings: {
    get label() {
      return word('labels.tacMatchedBindings')
    },
    option: 'enrichedFromGsmaBindings',
    identifier: 'TAC',
    qualifier: (k, precision) => shareOfBindings(k.tacMatchedBindings, k, precision),
    get definition() {
      return presetDescription('metric.kpi', 'tacMatchedBindings')
    },
    percent: false,
    tone: 'default',
    value: (k) => k.tacMatchedBindings,
  },
  unregisteredTacBindings: {
    get label() {
      return word('labels.unregisteredTacBindings')
    },
    option: 'unregisteredTacBindings',
    identifier: 'TAC',
    qualifier: (k, precision) => shareOfBindings(unregisteredTacBindings(k), k, precision),
    get definition() {
      return presetDescription('metric.kpi', 'unregisteredTacBindings')
    },
    percent: false,
    tone: 'default',
    value: unregisteredTacBindings,
  },
  tacCoveragePercent: {
    get label() {
      return word('labels.tacCoveragePercent')
    },
    option: 'tacCoverageOfBindings',
    identifier: 'TAC',
    get qualifier() {
      return word('ofBindings')
    },
    get definition() {
      return presetDescription('metric.kpi', 'tacCoveragePercent')
    },
    percent: true,
    tone: 'default',
    value: (k) => k.tacCoveragePercent,
  },
}

/** A metric's spec; an unknown value falls back to active bindings rather than drawing nothing. */
export function metricSpec(metric: string): KpiMetricSpec {
  return (KPI_METRIC_SPECS as Record<string, KpiMetricSpec | undefined>)[metric] ?? KPI_METRIC_SPECS.activeBindings
}

export function metricQualifier(spec: KpiMetricSpec, kpi: KpiSummary | undefined, precision: number): string | undefined {
  if (typeof spec.qualifier === 'function') return kpi ? spec.qualifier(kpi, precision) : undefined
  return spec.qualifier
}

/** The configure form's option labels for the metric enum, in contract order. */
export const KPI_METRIC_OPTIONS: Record<string, OptionId> = Object.fromEntries(
  KPI_METRICS.map((m) => [m, KPI_METRIC_SPECS[m].option]),
)
