/** One number, SIM or handset: what is on it now (IM-08), what changed (NF-01), and which two IMEIs are one phone (IM-13). */
import type { CurrentUse } from '@/api/currentUse'
import type { ExplorerQueryRequest } from '@/api/explorer'
import type { PairedHandset, PairRule, RelatedNode } from '@/api/relationships'
import { apart, chance, DELIVERED, FIRST, NEWEST, shift, today } from './days'
import { imeiOf, imsiOf, MODELS, modelOf, numberOf, pick } from './models'
import { FileAnswer, fa, hooks, on, page, Refusal, REZA, rowsOf, wrote } from './server'
import { grantsOf } from './sharing'
import shapes from './shapes.json'

/** Every identifier here is made up. `from` null: held since before the daily files began; `to` null: held now. */
export interface Held { msisdn: string; imsi: string; imei: string; from: string | null; to: string | null }

const number = (n: number) => `912123400${n}`
const sim = (n: number) => `43211123400${String(n).padStart(4, '0')}`
const imei = (tac: string, serial: string) => tac + serial

/** How the maker spaces the two radios of a phone, and on how many phones of the model it was seen. */
interface Pair { one: string; two: string; rule: PairRule; phones: number | null; step: number | null }
const PAIRS: Pair[] = [
  { one: imei('35004012', '123441'), two: imei('35705938', '123441'), rule: 'twinTac', phones: 1_407, step: null },
  { one: imei('86453906', '123456'), two: imei('86453906', '123457'), rule: 'nextSerial', phones: 3_218, step: null },
  { one: imei('35072802', '123455'), two: imei('35072802', '223455'), rule: 'step', phones: 812, step: 100_000 },
  { one: imei('35486525', '123412'), two: imei('35486525', '412340'), rule: 'iphone', phones: null, step: null },
  { one: imei('35796485', '123470'), two: imei('35796485', '123471'), rule: 'general', phones: null, step: null },
]
const [A54, REDMI, NOKIA, IPHONE, GLX] = PAIRS as [Pair, Pair, Pair, Pair, Pair]
const both = (pair: Pair, msisdn: string, imsi: string, from: string | null, to: string | null): Held[] =>
  [pair.one, pair.two].map((one) => ({ msisdn, imsi, imei: one, from, to }))

/** The numbers the review page opens. Any other number gets an ordinary one of its own. */
const HELD: Held[] = [
  // 8: its SIM came into the phone number 1 had left, and was in the new one for three days.
  { msisdn: number(8), imsi: sim(801), imei: imei('35172330', '123411'), from: '2026-09-02', to: null },
  ...both(A54, number(8), sim(801), '2026-10-03', '2026-10-06'),
  // 1: a new SIM three days ago, in the same phone.
  { msisdn: number(1), imsi: sim(101), imei: imei('35172330', '123411'), from: null, to: '2026-08-14' },
  ...both(A54, number(1), sim(101), '2026-08-14', '2026-11-27'),
  ...both(A54, number(1), sim(102), '2026-11-27', null),
  // 2: three handsets never removed, and one of them clearly the newest.
  { msisdn: number(2), imsi: sim(201), imei: imei('35085748', '123422'), from: null, to: null },
  { msisdn: number(2), imsi: sim(201), imei: imei('35072802', '123429'), from: '2026-03-11', to: null },
  ...both(REDMI, number(2), sim(201), '2026-10-02', null),
  // 3: three handsets that arrived together.
  { msisdn: number(3), imsi: sim(301), imei: imei('35318220', '123433'), from: '2026-11-08', to: null },
  { msisdn: number(3), imsi: sim(301), imei: imei('86936507', '123434'), from: '2026-11-09', to: null },
  { msisdn: number(3), imsi: sim(301), imei: imei('35804717', '123435'), from: '2026-11-09', to: null },
  // 4: forty-one days with no SIM, then another one: the number may have gone to somebody else.
  { msisdn: number(4), imsi: sim(401), imei: imei('35626611', '123444'), from: null, to: '2026-06-03' },
  { msisdn: number(4), imsi: sim(402), imei: imei('86967106', '123446'), from: '2026-07-14', to: null },
  // 5 to 7: the other ways two IMEIs are known to be one phone.
  ...both(NOKIA, number(5), sim(501), '2026-04-19', null),
  ...both(IPHONE, number(6), sim(601), '2026-06-22', null),
  ...both(GLX, number(7), sim(701), null, null),
]

/** What an identifier that is not in the list above gets: one ordinary binding, the same each time. */
function ordinary(id: string): Held[] {
  const model = modelOf(id) ?? pick(MODELS.filter((m) => m.type === 'Smartphone'), id)
  const from = chance(`${id}f`) > 0.45 ? shift(NEWEST, -20 - Math.floor(chance(id) * 250)) : null
  const held = { msisdn: numberOf(id), imsi: imsiOf(id), imei: imeiOf(model.tac, id), from, to: null }
  if (id.length === 10) held.msisdn = id
  else if (id.length === 14) held.imei = id
  else held.imsi = id
  return [held]
}
export type Kind = 'msisdn' | 'imsi' | 'imei'
export const kindOf = (id: string): Kind => (id.length === 10 ? 'msisdn' : id.length === 14 ? 'imei' : 'imsi')
export const isMade = (id: string) => HELD.some((h) => h[kindOf(id)] === id)
export const heldBy = (id: string) => {
  const found = HELD.filter((h) => h[kindOf(id)] === id)
  return found.length ? found : ordinary(id)
}
export const distinct = (rows: Held[], kind: Kind) => [...new Set(rows.map((r) => r[kind]))]
export const last = (h: Held) => h.to ?? h.from
export const pairOf = (id: string) => PAIRS.find((p) => p.one === id || p.two === id)

// --- now, and what changed -------------------------------------------------------------------------------------------

/** One phone's two IMEIs are one handset; a handset is the newest when it came at least 14 days after the rest. */
function currentUse(rows: Held[]): CurrentUse {
  const phones = new Map<string, Held[]>()
  for (const h of rows) {
    const key = pairOf(h.imei)?.one ?? h.imei
    phones.set(key, [...(phones.get(key) ?? []), h])
  }
  const start = (list: Held[]) => list.map((h) => h.from).sort()[0] ?? null
  const since = (list: Held[]) => (list.some((h) => h.from === null) ? null : start(list))
  const active = [...phones.values()].map((list) => list.filter((h) => !h.to)).filter((l) => l.length)
  // When a phone first came to the number, whichever SIM was in it.
  const arrived = (list: Held[]) => since(phones.get(pairOf(list[0]!.imei)?.one ?? list[0]!.imei)!)
  const order = active.sort((a, b) => (arrived(b) ?? '').localeCompare(arrived(a) ?? ''))
  const [first, second] = order
  const clear = first && second && arrived(first) && apart(arrived(second) ?? FIRST, arrived(first)!) >= 14
  const certainty = !first ? 'none' : !second ? 'certain' : clear ? 'likely' : 'unclear'
  const model = first ? modelOf(first[0]!.imei) : null

  const sims = distinct(rows, 'imsi').map((imsi) => rows.filter((h) => h.imsi === imsi))
  const latest = [...sims].sort((a, b) => (start(b) ?? '').localeCompare(start(a) ?? ''))[0]!
  const simChanged = sims.length > 1 ? start(latest) : null
  const previousEnd = sims.filter((s) => s !== latest).flatMap((s) => s.map((h) => h.to ?? NEWEST)).sort().at(-1)
  const gap = simChanged && previousEnd ? apart(previousEnd, simChanged) : null
  const handsetChanged = first && certainty !== 'unclear' && phones.size > 1 ? arrived(first) : null
  const previous = [...phones.values()].filter((l) => !first || l[0]!.imei !== phones.get(pairOf(first[0]!.imei)?.one ?? first[0]!.imei)![0]!.imei)
    .sort((a, b) => (start(b) ?? '').localeCompare(start(a) ?? ''))[0]
  const recent = [simChanged, handsetChanged].some((d) => d && apart(d, NEWEST) < 7)
  return {
    asOf: NEWEST,
    handset: {
      certainty, imeis: first && certainty !== 'unclear' ? distinct(first, 'imei') : [], marketingName: certainty === 'unclear' ? null : (model?.name ?? null), brand: certainty === 'unclear' ? null : (model?.brand ?? null),
      deviceType: certainty === 'unclear' ? null : (model?.type ?? null), since: first && certainty !== 'unclear' ? arrived(first) : null, active: active.length,
    },
    swap: {
      simChanged, simSince: since(latest), handsetChanged, previousHandset: handsetChanged && previous ? (modelOf(previous[0]!.imei)?.name ?? null) : null,
      togetherSince: first && certainty !== 'unclear' ? start(first) : null, ownerChange: !simChanged && rows.some((h) => h.from === null) ? 'none' : gap === null ? 'unknown' : gap >= 30 ? 'possible' : 'none',
      daysWithoutSim: gap !== null && gap >= 30 ? gap : null, recent, recentDays: 7,
    },
  }
}

const named = (h: Held) => {
  const m = modelOf(h.imei)
  return { tac: h.imei.slice(0, 8), manufacturer: m?.brand ?? null, marketingName: m?.name ?? null, deviceType: m?.type ?? null }
}
export const newestFirst = (rows: Held[]) => [...rows].sort((a, b) => Number(!!a.to) - Number(!!b.to) || (last(b) ?? '').localeCompare(last(a) ?? ''))
on('POST /lookup/msisdn', ({ body, empty }) => {
  const rows = empty ? [] : newestFirst(heldBy(body.msisdn))
  return {
    msisdn: body.msisdn, wellFormed: true, count: rows.length, leftOut: 0, identifiers: 'Full', ...(today ? {} : { current: rows.length ? currentUse(rows) : null }),
    bindings: rows.map((h) => ({ msisdn: h.msisdn, imsi: h.imsi, imei: h.imei, ...named(h), isActive: !h.to, lastChangeDate: last(h) })),
  }
})
on('POST /lookup/imsi/search', ({ body, empty }) => {
  const exact = body.imsi.length >= 15
  let rows = empty ? [] : exact ? heldBy(body.imsi) : [...HELD.filter((h) => h.imsi.startsWith(body.imsi)), ...Array.from({ length: 340 }, (_, i) => ordinary(imsiOf(`${body.imsi}${i}`))[0]!)]
  if (body.activeOnly) rows = rows.filter((h) => !h.to)
  if (body.manufacturer) rows = rows.filter((h) => named(h).manufacturer === body.manufacturer)
  const at = page(newestFirst(rows), body, 50)
  return {
    term: body.imsi, isExact: exact, wellFormed: true, total: at.total, page: at.page, pageSize: at.pageSize, identifiers: 'Full', leftOut: 0, timing: { elapsedMs: 41, rowsExamined: 24_576 },
    items: at.rows.map((h) => ({ imsi: h.imsi, msisdn: h.msisdn, imei: h.imei, ...named(h), operatingSystem: modelOf(h.imei)?.system ?? null, isActive: !h.to, lastChangeDate: last(h) })),
    summary: exact && rows.length ? {
      distinctSubscribers: distinct(rows, 'msisdn').length, distinctHandsets: distinct(rows, 'imei').length, activeBindings: rows.filter((h) => !h.to).length,
      firstSeen: rows.some((h) => !h.from) ? FIRST : rows.map((h) => h.from!).sort()[0], lastSeen: rows.map(last).filter(Boolean).sort().at(-1) ?? null, everTouchedByDailyFile: rows.some((h) => h.from), firstSeenIsDumpWindow: rows.some((h) => !h.from),
    } : null,
    ...(today ? {} : { current: exact && rows.length ? currentUse(rows) : null }),
  }
})
on('POST /lookup/imsi/history', ({ body }) => ({
  imsi: body.imsi, from: null, to: null, truncated: false, timing: { elapsedMs: 28, rowsExamined: 8_192 },
  events: heldBy(body.imsi).flatMap((h) => [
    ...(h.from ? [{ h, date: h.from, added: true }] : []), ...(h.to ? [{ h, date: h.to, added: false }] : []),
  ]).sort((a, b) => b.date.localeCompare(a.date)).map(({ h, date, added }) => ({ date, sequence: DELIVERED.indexOf(date) + 1, msisdn: h.msisdn, imei: h.imei, manufacturer: named(h).manufacturer, marketingName: named(h).marketingName, added })),
}))

on('POST /explorer/entity', ({ body }) => {
  const id: string = body.identifier
  if (id.length === 8) return new Refusal(404, 'Not found.')
  const rows = heldBy(id)
  const active = rows.filter((h) => !h.to)
  const model = kindOf(id) === 'imei' ? modelOf(id) : null
  const seen = rows.some((h) => !h.from) ? FIRST : rows.map((h) => h.from!).sort()[0]!
  return {
    kind: kindOf(id), identifier: id, found: true, bindings: rows.length, activeBindings: active.length, numbers: distinct(rows, 'msisdn').length, activeNumbers: distinct(active, 'msisdn').length,
    sims: distinct(rows, 'imsi').length, activeSims: distinct(active, 'imsi').length, handsets: distinct(rows, 'imei').length, activeHandsets: distinct(active, 'imei').length,
    lastChange: rows.map(last).filter(Boolean).sort().at(-1) ?? null, tac: model?.tac ?? null, brand: model?.brand ?? null, model: model?.name ?? null, firstSeen: seen, firstSeenIsDumpWindow: seen === FIRST, networkAgeDays: apart(seen, NEWEST),
    plan: { source: 'sqm.binding', access: 'Primary key', estimatedRows: 8_192, verdict: 'Light', budgetRows: 100_000_000, notes: [] },
  }
})

// --- relationships ---------------------------------------------------------------------------------------------------

/** Today's page knows two patterns for every model: the next serial number, and a TAC a hundred higher. */
const knownToday = (p: Pair) => p.rule === 'nextSerial' || p.rule === 'general'
on('POST /relationships/explore', ({ body, empty }) => {
  const id: string = body.identifier
  const kind = kindOf(id)
  const rows = empty ? [] : heldBy(id)
  const nodes = (of: Kind): RelatedNode[] => (of === kind ? [] : distinct(rows, of).map((value) => {
    const mine = rows.filter((h) => h[of] === value)
    const m = of === 'imei' ? modelOf(value) : null
    return {
      value, kind: { msisdn: 'Msisdn', imsi: 'Imsi', imei: 'Imei' }[of] as RelatedNode['kind'], bindings: mine.length, activeBindings: mine.filter((h) => !h.to).length, lastConfirmed: mine.map(last).filter(Boolean).sort().at(-1) ?? null,
      ...(of === 'imei' ? { tac: value.slice(0, 8), brand: m?.brand ?? null, marketingName: m?.name ?? null, deviceType: m?.type ?? null } : {}),
    }
  }))
  const pairs = distinct(rows, 'imei').flatMap((one) => { const p = pairOf(one); return p && (kind === 'imei' ? one === id : p.one === one) ? [{ p, other: p.one === one ? p.two : p.one }] : [] })
  const paired: PairedHandset[] = pairs.filter(({ p }) => !today || knownToday(p)).map(({ p, other }) => ({
    imei: other, marketingName: modelOf(other)?.name ?? null, sharedSubscribers: 1, rule: p.rule, phonesLearned: p.phones, step: p.step,
  }))
  return {
    centre: id, kind: { msisdn: 'Msisdn', imsi: 'Imsi', imei: 'Imei' }[kind], found: rows.length > 0, subscribers: nodes('msisdn'), sims: nodes('imsi'), handsets: nodes('imei'), paired: kind === 'imei' ? paired : [],
    withheld: [], truncated: false, elapsedMs: 63, rowsExamined: 49_152, identifiers: 'Full',
  }
})

// --- history ---------------------------------------------------------------------------------------------------------

on('POST /timeline', ({ body }) => {
  const id: string = body.identifier
  const kind = kindOf(id)
  const rows = newestFirst(heldBy(id))
  const model = (h: Held) => { const m = modelOf(h.imei); return { tac: h.imei.slice(0, 8), brand: m?.brand ?? null, model: m?.name ?? null } }
  const period = (h: Held) => ({ start: h.from ?? FIRST, startsInDump: !h.from, end: h.to })
  const bindings = rows.map((h) => ({
    msisdn: h.msisdn, imsi: h.imsi, imei: h.imei, ...model(h), active: !h.to, inDump: !h.from, firstSeen: h.from ?? FIRST, firstSeenIsDumpWindow: !h.from, lastChange: last(h), periods: [period(h)],
    events: [...(h.from ? [{ date: h.from, change: 'add', effect: 'applied' }] : []), ...(h.to ? [{ date: h.to, change: 'remove', effect: 'applied' }] : [])],
  }))
  const groups = (['msisdn', 'imsi', 'imei'] as Kind[]).filter((k) => k !== kind).flatMap((k) => distinct(rows, k).map((key) => {
    const mine = rows.filter((h) => h[k] === key)
    return {
      kind: k, key, drillable: true, ...(k === 'imei' ? model(mine[0]!) : { tac: null, brand: null, model: null }), bindings: mine.length, active: mine.some((h) => !h.to), firstSeen: mine.some((h) => !h.from) ? FIRST : mine[0]!.from,
      firstSeenIsDumpWindow: mine.some((h) => !h.from), lastChange: mine.map(last).filter(Boolean).sort().at(-1) ?? null, periods: mine.map(period).sort((a, b) => a.start.localeCompare(b.start)),
    }
  }))
  return {
    kind, identifier: id, ...(kind === 'imei' ? model(rows[0]!) : { tac: null, brand: null, model: null }), groups, bindings, truncated: false, maxBindings: 500, withheld: [], masked: false,
    summary: {
      firstSeen: rows.some((h) => !h.from) ? FIRST : rows.map((h) => h.from!).sort()[0], firstSeenIsDumpWindow: rows.some((h) => !h.from), lastChange: rows.map(last).filter(Boolean).sort().at(-1) ?? null, bindings: rows.length,
      activeBindings: rows.filter((h) => !h.to).length, numbers: distinct(rows, 'msisdn').length, sims: distinct(rows, 'imsi').length, handsets: distinct(rows, 'imei').length, redundantAdds: 0, orphanRemoves: 0, stateDisagreements: 0,
    },
    dumpWindowStart: '2026-01-24', dumpWindowEnd: '2026-01-25', dataThrough: NEWEST, elapsedMs: 37, rowsRead: 16_384,
  }
})

// --- the query builder -----------------------------------------------------------------------------------------------

/** What IM-11 adds: the model's abilities, our own tags and segments, the planning class and the first day. */
const YES_NO = ['Equals']
const ONE_OF = ['Equals', 'In', 'NotEquals', 'NotIn']
const field = (name: string, label: string, type: string, operators: string[], description: string, values: string[] | null = null) => ({ name, label, type, operators, groupable: true, permission: null, description, values })
const MODEL_FIELDS = [
  ...[['lte', 'LTE (4G)'], ['nr', '5G'], ['esim', 'eSIM'], ['satellite', 'Satellite']].map(([name, label]) => field(name!, label!, 'Boolean', YES_NO, 'From the GSMA record of the model. Models whose record does not say are in neither.')),
  field('simSlots', 'SIM slots', 'Number', ['Equals', 'GreaterOrEqual', 'LessOrEqual'], 'How many SIMs the model takes, from its GSMA record.'),
  field('tag', 'Tag', 'Label', ONE_OF, 'The tags your team gives to models, under Settings, Model tags.', hooks.tagNames()),
  field('segment', 'Segment', 'Label', ONE_OF, 'A saved group of models, from Devices, Segments.', hooks.segmentNames()),
]
const BINDING_FIELDS = [
  field('planningClass', 'Planning class', 'Label', ONE_OF, 'The class of the number in the newest planning run.', ['Ready: LTE or 5G', 'Ready: LTE-M / NB-IoT only', 'Exposed: 2G/3G only', 'Not assessable']),
  field('firstSeen', 'First seen', 'Date', ['Between', 'Equals', 'GreaterOrEqual', 'LessOrEqual', 'IsNull', 'IsNotNull'], 'The first day a daily file held this combination. Empty for what the initial dump already had.'),
]
const catalogue = {
  ...shapes.catalogue, dataThrough: NEWEST, datasets: shapes.catalogue.datasets.map((d) => (today ? d : { ...d, fields: [...d.fields, ...MODEL_FIELDS, ...(d.dataset === 'Bindings' ? BINDING_FIELDS : [])] })),
}
const TOTAL = 24_300
const fieldsOf = (query: ExplorerQueryRequest) => catalogue.datasets.find((d) => d.dataset === query.dataset)!
function cell(field: string, i: number) {
  const m = MODELS[Math.floor(chance(`q${i}`) * MODELS.length)]!
  const id = `row${i}`
  const day = shift(NEWEST, -(i % 41))
  return ({
    msisdn: numberOf(id), imsi: imsiOf(id), imei: imeiOf(m.tac, id), tac: m.tac, brand: m.brand, model: m.name, manufacturer: m.maker, deviceType: m.type, operatingSystem: m.system,
    active: chance(id) > 0.2, lastChangeDate: day, date: day, change: chance(id) > 0.5 ? 'Added' : 'Removed',
    lte: m.system !== 'NONE', nr: / 5g/i.test(m.name), esim: /iPhone|S2|A5[56]/.test(m.name), satellite: /BG95-S5/.test(m.name), simSlots: Number(m.slots) || 0, tag: hooks.tagOf(m.tac), segment: null,
    planningClass: m.system === 'NONE' ? 'Exposed: 2G/3G only' : 'Ready: LTE or 5G', firstSeen: chance(`${id}f`) > 0.4 ? shift(day, -Math.floor(chance(`${id}g`) * 200)) : null,
  } as Record<string, string | number | boolean | null>)[field] ?? null
}
const plan = (heavy = false) => ({ source: 'sqm.binding', access: heavy ? 'Scan' : 'Date partition', estimatedRows: heavy ? 38_000_000 : 6_200_000, verdict: heavy ? 'Moderate' : 'Light', budgetRows: 100_000_000, notes: [] })
on('GET /explorer/catalogue', () => catalogue)
const saved: any[] = [{
  id: 1, name: fa ? 'سیم‌کارت‌های تازه روی مودم' : 'New SIMs on modems', description: '', createdAt: `${NEWEST}T08:00:00Z`, updatedAt: `${NEWEST}T08:00:00Z`,
  query: { dataset: 'Events', where: { logic: 'And', children: [{ field: 'deviceType', operator: 'Equals', values: ['Modem'] }] }, columns: ['date', 'change', 'msisdn', 'imsi', 'model'] },
}, ...(today ? [] : [{
  id: 2, name: wrote('4G phones without VoLTE, by brand', 'گوشی‌های 4G بدون VoLTE به تفکیک برند'), description: wrote('For the monthly VoLTE meeting', 'برای جلسهٔ ماهانهٔ VoLTE'), createdAt: `${shift(NEWEST, -18)}T08:00:00Z`, updatedAt: `${shift(NEWEST, -4)}T08:00:00Z`, sharedBy: REZA,
  query: { dataset: 'Bindings', where: { logic: 'And', children: [{ field: 'lte', operator: 'Equals', values: ['true'] }, { field: 'active', operator: 'Equals', values: ['true'] }] }, groupBy: ['brand'], measures: [{ name: 'count', aggregate: 'Count' }] },
}])]
on('GET /explorer/saved', () => (today ? saved : saved.map((q) => (q.sharedBy ? q : { ...q, sharedWith: grantsOf(`/explorer/saved/${q.id}`).length }))))
on('POST /explorer/saved', ({ body }) => { const made = { ...body, id: saved.length + 1, createdAt: `${NEWEST}T08:00:00Z`, updatedAt: `${NEWEST}T08:00:00Z` }; saved.push(made); return made })
on('POST /explorer/plan', () => plan())
on('POST /explorer/query', ({ body }) => {
  const query = body as ExplorerQueryRequest
  const fields = fieldsOf(query).fields
  const column = (name: string) => { const f = fields.find((x) => x.name === name)!; return { name, label: f.label, type: f.type, masked: false } }
  if (query.groupBy?.length || query.measures?.length) {
    const by = query.groupBy ?? []
    const keys = [...new Map(MODELS.map((_, i) => { const row = by.map((f) => cell(f, i)); return [row.join('|'), row] })).values()]
    const measures = query.measures?.length ? query.measures : [{ name: 'count' }]
    const at = page(keys, query, 50)
    return {
      columns: [...by.map(column), ...measures.map((m) => ({ name: m.name, label: m.name, type: 'Number', masked: false }))], ...at, reachable: at.total, plan: plan(true), elapsedMs: 840, rowsRead: 6_190_000,
      rows: at.rows.map((row, i) => [...row, ...measures.map((_, j) => Math.round((900_000 / (i + 1 + (at.page - 1) * at.pageSize) ** 1.1) * (1 - j * 0.2)))]),
    }
  }
  const columns = (query.columns?.length ? query.columns : fieldsOf(query).defaultColumns).map(column)
  const at = page(Array.from({ length: Math.min(TOTAL, 10_000) }, (_, i) => i), query, 50)
  return { columns, ...at, total: TOTAL, reachable: 10_000, rows: at.rows.map((i) => columns.map((c) => cell(c.name, i))), plan: plan(), elapsedMs: 318, rowsRead: 6_190_000 }
})
on('POST /explorer/export', () => new FileAnswer('prototype.csv', 'This file is made up and holds no identifiers.\n'))
rowsOf['explorer'] = ({ query }) => {
  const names = new Set<string>()
  const walk = (node: any) => { if (node?.field) names.add(fieldsOf(query).fields.find((f) => f.name === node.field)?.label ?? node.field); node?.children?.forEach(walk) }
  walk(query.where)
  const shown = query.columns?.length ? query.columns : fieldsOf(query).defaultColumns
  return { rows: 10_000, identifiers: (['msisdn', 'imsi', 'imei'] as const).filter((k) => shown.includes(k)), subject: { source: 'explorer', dataset: query.dataset, conditions: [...names] } }
}
