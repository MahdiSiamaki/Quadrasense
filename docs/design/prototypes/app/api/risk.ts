/** The risk lists: judged entry by entry (IM-16), and marked when new since the run before (IM-17). */
import type { RiskColumn, RiskListRequest, RiskOverviewRule, RiskRow, RiskRule } from '@/api/risk'
import { ago, chance, DELIVERED, NEWEST, shift, today } from './days'
import { flaggedFor } from './quality'
import { imeiOf, imsiOf, MODELS, numberOf, pick } from './models'
import { simChangesOn } from './network'
import { FileAnswer, hooks, on, page, rowsOf } from './server'
import shapes from './shapes.json'

const VERSION = 'f9a02c5e'
const BEFORE = shift(NEWEST, -1)
const start = (rule: { windowDays: number | null }) => (rule.windowDays ? shift(NEWEST, 1 - rule.windowDays) : null)

export const rules: RiskRule[] = (shapes.risk.rules as unknown as RiskRule[]).map((r) => ({
  ...r, windowFrom: start(r), windowTo: r.windowDays ? NEWEST : null, daysWithData: r.windowDays,
  flaggedDays: r.windowDays ? [...new Set(r.cappingChecks.flatMap((c) => flaggedFor(c as 'ShiftedImei', start(r)!)))].sort() : [],
}))

/** How long each list is, how many of it rest on clean evidence, how many are new, and how long it was in the clean month. */
interface Length { listed: number; anomalies: number; fresh: number; reference: number | null; top: number; quality: number }
export const LENGTH: Record<string, Length> = {
  SharedImeiSims30: { listed: 512, anomalies: 14, fresh: 23, reference: 500, top: 4_180, quality: 0 },
  SharedImeiNumbers30: { listed: 511, anomalies: 13, fresh: 22, reference: 500, top: 4_160, quality: 0 },
  SharedImeiSimsEver: { listed: 634, anomalies: 634, fresh: 6, reference: null, top: 61_400, quality: 0 },
  SharedImeiSimsNotRemoved: { listed: 477, anomalies: 477, fresh: 8, reference: null, top: 2_940, quality: 0 },
  HighDeviceCount30: { listed: 402, anomalies: 29, fresh: 19, reference: 493, top: 1_720, quality: 37 },
  RapidDeviceChange7: { listed: 508, anomalies: 41, fresh: 58, reference: 488, top: 512, quality: 13 },
  Randomisation20: { listed: 264, anomalies: 9, fresh: 11, reference: 486, top: 1_310, quality: 0 },
  RepeatedSimChange7: { listed: 103, anomalies: 103, fresh: 31, reference: 49, top: 7, quality: 2_436 },
}
export const NEW_ENTRIES = Object.values(LENGTH).reduce((sum, l) => sum + l.fresh, 0)
const held = (l: Length) => l.reference !== null && l.listed > l.reference * 1.2

on('GET /risk/status', () => ({
  ready: true, notReady: null, calibrated: true, ruleSetVersion: VERSION, maxDefectShare: 0.5, dataThrough: NEWEST,
  run: { asOf: NEWEST, publishedAt: ago(60 * 20), stale: null, staleCode: null }, rules, deviceTypes: shapes.risk.deviceTypes, notReadyCode: null, settingsProblems: null,
}))
on('GET /risk/overview', ({ empty }) => ({
  ruleSetVersion: VERSION, asOf: NEWEST, ...(today ? {} : { comparedWith: BEFORE }),
  rules: rules.map((r): RiskOverviewRule => {
    const l = empty ? { ...LENGTH[r.rule]!, listed: 0, anomalies: 0, fresh: 0, quality: 0 } : LENGTH[r.rule]!
    const signals = held(l) || !r.windowDays ? 0 : l.listed - l.anomalies
    return {
      rule: r.rule, level: !l.listed ? 'Observation' : signals && !today ? 'RiskSignal' : 'Anomaly', capped: l.listed > 0 && (today ? r.windowDays !== null : held(l)),
      listed: l.listed, signals, anomalies: l.listed - signals, dataQuality: l.quality, newEntries: l.fresh, reference: l.reference,
      ...(today || empty ? {} : { runs: { count: 30, least: Math.round(l.listed * 0.93), most: Math.round(l.listed * 1.04) }, cases: hooks.casesOf(r.rule) }),
    }
  }),
}))
on('GET /risk/daily', () => ({
  days: DELIVERED.map((date) => {
    const changes = simChangesOn(date)
    const many = flaggedFor('MultiNumberSim', '2026-01-26').includes(date)
    return { date, changes, setAside: Math.round(changes * (many ? 0.7 : 0.03)), flagged: many ? ['MultiNumberSim'] : [] }
  }),
}))
on('GET /risk/distribution', ({ query }) => {
  const rule = rules.find((r) => r.rule === query.get('rule')) ?? rules[0]!
  const scale = (rule.threshold ?? 283) / 283
  const at = (n: number | null) => (n === null ? null : Math.max(rule.floor, Math.round(n * scale)))
  const buckets = shapes.riskDistribution.map((b) => ({ ...b, from: at(b.from)!, to: at(b.to) })).filter((b, i, all) => i === all.length - 1 || b.from !== all[i + 1]!.from)
  return { rule: rule.rule, unit: rule.unit, threshold: rule.threshold, floor: rule.floor, buckets, asOf: NEWEST }
})
on('GET /risk/runs', ({ query }) => {
  const rule = rules.find((r) => r.rule === query.get('rule')) ?? rules[0]!
  const threshold = Number(query.get('threshold') ?? rule.threshold)
  const now = listFor({ rule: rule.rule, threshold }).rows.length
  return { rule: rule.rule, threshold, runs: DELIVERED.slice(-30).map((asOf, i) => ({ asOf, listed: asOf === NEWEST ? now : Math.round(now * (0.93 + (i / 30) * 0.04 + chance(rule.rule + asOf) * 0.07)) })) }
})
on('GET /risk/device-types', ({ query }) => ({
  rule: query.get('rule'), basis: rules.find((r) => r.rule === query.get('rule'))?.family === 'Sim' ? 'most frequent TAC in 20 days' : 'handset', rows: shapes.riskDeviceTypes,
}))

// --- one list --------------------------------------------------------------------------------------------------------

const column = (name: string, label: string, type: RiskColumn['type'] = 'Number'): RiskColumn => ({ name, label, type })
const COLUMNS: Record<string, RiskColumn[]> = {
  Sims: [
    column('imeis30', 'IMEIs added, 30 days'), column('imeis30Raw', 'IMEIs added, 30 days, before screens'), column('imeis7', 'IMEIs added, 7 days'), column('imeis20', 'IMEIs added, 20 days'),
    column('tacs20', 'TACs, 20 days'), column('adds30', 'Adds, 30 days'), column('addsSetAside30', 'Adds set aside as feed defects'), column('maxImeisOneDay30', 'Most IMEIs in one day'),
    column('maxDay30', 'On', 'Date'), column('topTacs20', 'Top TACs, 20 days', 'Tags'), column('addDays30', 'Days with adds, 30 days'), column('imeis7Raw', 'IMEIs added, 7 days, before screens'),
  ],
  Numbers: [column('changes7', 'Days with a SIM change, 7 days'), column('changes7Raw', 'Days with a SIM change, before screens'), column('lastChange', 'Last SIM change', 'Date')],
  Imei: [
    column('tac', 'TAC', 'Text'), column('brand', 'Brand', 'Text'), column('model', 'Model', 'Text'), column('sims30', 'SIMs added, 30 days'), column('sims30Raw', 'SIMs added, 30 days, before screens'),
    column('numbers30', 'Numbers added, 30 days'), column('sims7', 'SIMs added, 7 days'), column('addsSetAside30', 'Adds set aside as feed defects'), column('simsEver', 'SIMs ever'),
    column('numbersEver', 'Numbers ever'), column('notRemovedDated', 'SIMs not yet removed by the feed'), column('notRemovedDump', 'SIMs known only from the initial dump'),
    column('maxSimsOneDay30', 'Most SIMs in one day'), column('maxDay30', 'On', 'Date'), column('addDays30', 'Days with adds, 30 days'), column('deviceType', 'Device type', 'Text'),
  ],
}
const columnsOf = (rule: RiskRule) => COLUMNS[rule.family === 'Imei' ? 'Imei' : rule.list]!
const n = (value: number) => value.toLocaleString('en-US')

function reason(rule: RiskRule, value: number, threshold: number, tacs: number, setAside: number, additions: number, level: RiskRow['level'], whole: boolean) {
  const subject = rule.family === 'Sim' ? `This SIM (IMSI) was added to ${n(value)} different IMEIs${rule.tacsThreshold ? ` across ${n(tacs)} TACs` : ''}` : `${n(value)} ${rule.unit} ${rule.what}`
  const counted = rule.windowDays ? `${subject} in the ${rule.windowDays} days to ${NEWEST} (${rule.daysWithData} of ${rule.windowDays} days have data)` : subject
  const limit = rule.tacsThreshold ? `thresholds: more than ${n(threshold)} ${rule.unit} and more than ${n(rule.tacsThreshold)} TACs` : `threshold: more than ${n(threshold)}`
  const judged = `${counted} (${limit}; rules ${VERSION}).`
  let text = judged
  if (level === 'RiskSignal') text = `Potential risk signal: ${judged[0]!.toLowerCase()}${judged.slice(1)}`
  else if (!rule.windowDays) text += ' An all-time count accumulates ordinary churn and stale bindings, so this is an anomaly, not a risk signal.'
  else if (whole) {
    const names = { ShiftedImei: 'shifted IMEIs', MultiNumberSim: 'SIMs with several numbers', MalformedImei: 'malformed IMEIs', UnknownDevice: 'unknown devices' }
    const days = rule.flaggedDays
    const checks = rule.cappingChecks.filter((c) => flaggedFor(c as 'ShiftedImei', rule.windowFrom!).length).map((c) => names[c as 'ShiftedImei'])
    text += ` Shown as an anomaly: ${days.length} of the window's days are flagged by the feed-quality monitor (${checks.join(', ')}; ${days[0]} to ${days.at(-1)}), so the count may carry feed defects.`
  } else if (setAside) text += ` ${n(setAside)} of its ${n(additions)} additions were set aside as feed defects.`
  return { rule: rule.rule, level, value, threshold, capped: whole || (level === 'Anomaly' && rule.windowDays !== null), text, setAside: whole ? null : setAside || null, additions: whole ? null : additions }
}

const made = new Map<string, RiskRow[]>()
/** Three times as many entries as the list holds, so a lower threshold has something to show. */
export function entries(rule: RiskRule, view: string): RiskRow[] {
  const known = made.get(rule.rule + view)
  if (known) return known
  const l = LENGTH[rule.rule]!
  const limit = rule.threshold!
  const quality = view === 'dataQuality'
  const listed = quality ? l.quality : l.listed
  const count = quality ? l.quality : l.listed * 3
  // Which ones are new and which rest on set-aside evidence: as many as the overview says, spread over the list.
  const order = Array.from({ length: listed }, (_, i) => i)
  const spread = (words: string, many: number) => new Set([...order].sort((a, b) => chance(`${words}${rule.rule}${a}`) - chance(`${words}${rule.rule}${b}`)).slice(0, many))
  const fresh = spread('new', l.fresh)
  const mixed = spread('mixed', l.anomalies)
  const rows = Array.from({ length: count }, (_, i): RiskRow => {
    const key = `${rule.family}${i}`
    const above = 1 - i / listed
    const value = i < listed ? limit + 1 + Math.floor((l.top - limit) * above ** 9 * (0.9 + chance(key) * 0.1)) : Math.max(rule.floor, Math.round(limit * (1 - (i - listed) / (2.4 * listed))))
    const whole = today ? rule.windowDays !== null : held(l)
    const level = i >= listed ? 'Observation' : whole || !rule.windowDays || quality || (!today && mixed.has(i)) ? 'Anomaly' : today ? 'Anomaly' : 'RiskSignal'
    const model = pick(rule.family === 'Imei' ? MODELS.filter((m) => m.type !== 'Smartphone' || chance(m.tac) > 0.6) : MODELS, key)
    const additions = Math.round(value * (1.1 + chance(`${key}adds`) * 0.7))
    const setAside = quality ? Math.round(additions * 0.8) : mixed.has(i) && rule.windowDays ? Math.max(1, Math.round(additions * (0.03 + chance(`${key}aside`) * 0.3))) : 0
    const tacs = Math.round(value * 0.62)
    const day = shift(NEWEST, -Math.floor(chance(`${key}day`) * (rule.windowDays ?? 30)))
    const wide = rule.windowDays === 7 ? Math.round(value * 2.6) : value
    const values: RiskRow['values'] = rule.family === 'Imei'
      ? {
          tac: model.tac, brand: model.brand, model: model.name, deviceType: model.type, sims30: rule.windowDays ? value : Math.round(value * 0.02), sims30Raw: rule.windowDays ? value + Math.round(setAside * 0.6) : Math.round(value * 0.02),
          numbers30: Math.round((rule.windowDays ? value : value * 0.02) * 0.99), sims7: Math.round((rule.windowDays ? value : value * 0.02) * 0.27), addsSetAside30: setAside,
          simsEver: rule.rule === 'SharedImeiSimsEver' ? value : value * 4 + 61, numbersEver: rule.rule === 'SharedImeiSimsEver' ? Math.round(value * 0.98) : value * 4 + 40,
          notRemovedDated: rule.rule === 'SharedImeiSimsNotRemoved' ? value : 12, notRemovedDump: 2, maxSimsOneDay30: Math.max(2, Math.round(value * 0.11)), maxDay30: day, addDays30: 30 - Math.floor(chance(key) * 9),
        }
      : rule.family === 'Sim'
        ? {
            imeis30: wide, imeis30Raw: wide + Math.round(setAside * 0.6), imeis7: rule.windowDays === 7 ? value : Math.round(value * 0.28), imeis20: rule.windowDays === 20 ? value : Math.round(wide * 0.7),
            tacs20: tacs, adds30: Math.round(wide * 1.2), addsSetAside30: setAside, maxImeisOneDay30: Math.max(2, Math.round(wide * 0.09)), maxDay30: day, addDays30: 30 - Math.floor(chance(key) * 6),
            topTacs20: [model.tac, pick(MODELS, `${key}two`).tac, pick(MODELS, `${key}three`).tac], imeis7Raw: Math.round(value * 0.3) + setAside,
          }
        : { changes7: Math.min(7, value), changes7Raw: Math.min(7, value + (quality ? 3 : 0)), lastChange: shift(NEWEST, -(i % 3)) }
    return {
      key: rule.family === 'Imei' ? imeiOf(model.tac, key) : rule.family === 'Sim' ? imsiOf(key) : numberOf(key), drillable: true, level, assessable: !quality, ...(today ? {} : { isNew: !quality && fresh.has(i) }),
      reasons: [reason(rule, Math.min(value, rule.family === 'Number' ? 7 : value), limit, tacs, setAside, additions, level, i < listed && whole)], values,
    } as RiskRow
  })
  made.set(rule.rule + view, rows)
  return rows
}

function listFor(request: RiskListRequest) {
  const rule = rules.find((r) => r.rule === request.rule) ?? rules[0]!
  const threshold = request.threshold ?? rule.threshold!
  let rows = entries(rule, request.view ?? 'risk')
  if (request.view !== 'dataQuality') rows = rows.filter((r) => r.reasons[0]!.value > threshold)
  if (threshold !== rule.threshold) {
    rows = rows.map((r) => {
      const level = r.level === 'Observation' ? (rule.windowDays && !today && !held(LENGTH[rule.rule]!) ? 'RiskSignal' : 'Anomaly') : r.level
      const was = r.reasons[0]!
      return { ...r, level, reasons: [{ ...was, level, threshold, text: was.text.replace(/threshold: more than [\d,]+/, `threshold: more than ${n(threshold)}`) }] }
    })
  }
  if (request.deviceTypes?.length) rows = rows.filter((r) => request.deviceTypes!.includes(String(r.values['deviceType'] ?? 'Smartphone')))
  if (request.level) rows = rows.filter((r) => r.level === request.level)
  // A person's verdict stands above what the rules say (ADR-014).
  rows = rows.map((r) => (hooks.confirmed(r.key) ? { ...r, level: 'ConfirmedFraud' } : r))
  if (request.newOnly) rows = rows.filter((r) => r.isNew)
  if (request.withoutCase) rows = rows.filter((r) => !hooks.hasCase(r.key))
  return { rule, threshold, rows }
}
on('POST /risk/list', ({ body, empty }) => {
  const { rule, threshold, rows } = listFor(body)
  const at = page(empty ? [] : rows, body)
  return {
    rule: rule.rule, view: body.view ?? 'risk', kind: rule.family === 'Imei' ? 'imei' : rule.family === 'Sim' ? 'imsi' : 'msisdn', threshold, tacsThreshold: rule.tacsThreshold, overridden: threshold !== rule.threshold,
    columns: columnsOf(rule), ...at, reachable: Math.min(at.total, 10_000), masked: false, ruleSetVersion: VERSION, asOf: NEWEST, ...(today ? {} : { comparedWith: BEFORE, newEntries: empty ? 0 : rows.filter((r) => r.isNew).length }), elapsedMs: 212,
  }
})
on('POST /risk/export', () => new FileAnswer('prototype.csv', 'This file is made up and holds no identifiers.\n'))
rowsOf['risk'] = ({ list }) => {
  const { rule, rows } = listFor(list)
  return { rows: rows.length, identifiers: [rule.family === 'Imei' ? 'imei' : rule.family === 'Sim' ? 'imsi' : 'msisdn'], subject: { source: 'risk', rule: rule.rule, view: list.view ?? 'risk', asOf: NEWEST } }
}
on('POST /risk/entity', ({ body }) => {
  const id: string = body.identifier
  const family = id.length === 14 ? 'Imei' : id.length === 15 ? 'Sim' : 'Number'
  const rule = rules.find((r) => r.family === family)!
  const row = rules.filter((r) => r.family === family).flatMap((r) => entries(r, 'risk')).find((r) => r.key === id && r.level !== 'Observation')
  const linked = [
    { family: 'Imei', stored: 3, riskSignals: 0, anomalies: 0 }, { family: 'Sim', stored: 2, riskSignals: 0, anomalies: 0 }, { family: 'Number', stored: 1, riskSignals: 0, anomalies: 0 },
  ].filter((l) => l.family !== family)
  return {
    kind: family === 'Imei' ? 'imei' : family === 'Sim' ? 'imsi' : 'msisdn', family, stored: !!row, level: row?.level ?? 'Observation', assessable: true, reasons: row?.reasons ?? [],
    values: row?.values ?? {}, columns: columnsOf(rule), ...(today || family !== 'Imei' ? {} : { imeiClass: { class: Number(row?.values['sims30'] ?? 0) > 50 ? 'shared' : 'nothing', sims: Number(row?.values['sims30'] ?? 1), limit: 50 } }), ruleSetVersion: VERSION, asOf: NEWEST, pattern: row?.level ?? 'Observation', linked,
  }
})
