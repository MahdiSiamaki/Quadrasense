/** Device models, and the new ones - with and without those a handful of SIMs hold (IM-05). */
import type { NewModel } from '@/api/modelArrivals'
import { apart, chance, DELIVERED, FIRST, NEWEST, shift, today } from './days'
import { ALL, anyModel, matches, modelsOf, segmentFilter, stated, tagsOn } from './catalogue'
import { imeiOf, imsiOf, MODELS, numberOf, pick } from './models'
import { on, page, Refusal } from './server'
import shapes from './shapes.json'

const summary = (m: (typeof MODELS)[number]) => ({
  tac: m.tac, manufacturer: m.maker, vendor: m.vendor, brand: m.brand, model: m.model, marketingName: m.name, deviceType: m.type, operatingSystem: m.system, bindings: m.bindings,
  handsets: Math.round(m.bindings * 0.69), sims: Math.round(m.bindings * 1.0), subscribers: Math.round(m.bindings * 0.99), firstSeen: FIRST, lastSeen: NEWEST, hasImage: false,
})
on('POST /devices/search', ({ body }) => {
  const term = (body.query ?? '').toLowerCase()
  const segment = segmentFilter(body.segment)
  let rows = (segment ? modelsOf(segment) : ALL).filter((m) => (!term || `${m.brand} ${m.name} ${m.model} ${m.tac}`.toLowerCase().includes(term.length >= 14 ? term.slice(0, 8) : term)) && matches(m, body) && m.bindings >= (body.minBindings ?? 0)).map(summary)
  const by = (body.sort ?? 'bindings') as 'bindings'
  rows = rows.sort((a, b) => (typeof a[by] === 'number' ? a[by] - b[by] : String(a[by] ?? '').localeCompare(String(b[by] ?? ''))) * (body.descending === false ? 1 : -1))
  const at = page(rows, body, 40)
  return { total: at.total, page: at.page, pageSize: at.pageSize, items: at.rows, resolution: null, timing: { elapsedMs: 58, rowsExamined: 243_384 } }
})
on('GET /devices/facets', () => shapes.facets)

// --- new models ------------------------------------------------------------------------------------------------------

/** A few devices that change their IMEI all day: many handsets, hardly a SIM. */
const FEW: [brand: string, model: string, type: string, handsets: number, sims: number, day: string][] = [
  ['Tecno', 'Spark Go 2', 'Smartphone', 79_300, 23, '2026-06-18'], ['Itel', 'A05s', 'Smartphone', 11_840, 19, '2026-08-07'], ['Oukitel', 'C35', 'Smartphone', 8_120, 14, '2026-09-13'], ['Vivo', 'Y18e', 'Smartphone', 6_310, 22, '2026-10-26'],
  ['Infinix', 'Hot 50i', 'Smartphone', 4_970, 11, '2026-11-05'], ['Cubot', 'Note 40', 'Smartphone', 3_260, 9, '2026-11-12'], ['Blackview', 'Wave 8', 'Smartphone', 2_180, 17, '2026-11-17'], ['Ulefone', 'Note 18', 'Smartphone', 1_640, 12, '2026-11-20'],
  ['Doogee', 'N55', 'Smartphone', 1_270, 8, '2026-11-23'], ['Umidigi', 'G9A', 'Smartphone', 940, 7, '2026-11-25'], ['Hotwav', 'Note 13', 'Smartphone', 610, 6, '2026-11-27'], ['Leagoo', 'S21', 'Smartphone', 310, 4, '2026-11-28'],
]
const NAMES: [string, string[], string][] = [
  ['Samsung', ['Galaxy A07', 'Galaxy A17', 'Galaxy A17 5G', 'Galaxy S25 FE', 'Galaxy M07', 'Galaxy Tab A11'], 'Smartphone'], ['Redmi', ['Redmi 15C', 'Redmi 15', 'Redmi Note 15', 'Redmi Note 15 Pro', 'Redmi A5'], 'Smartphone'],
  ['POCO', ['POCO C85', 'POCO M8', 'POCO X8'], 'Smartphone'], ['Apple', ['Apple iPhone 17 (A3520)', 'Apple iPhone 17 Pro (A3523)', 'Apple iPhone Air (A3517)'], 'Smartphone'], ['Honor', ['Honor X7d', 'Honor 400 Lite', 'Honor X6c'], 'Smartphone'],
  ['GLX', ['F32', 'F52', 'Shahin 5', 'Taban'], 'Smartphone'], ['OTL', ['Fami P20', 'S15'], 'Mobile Phone/Feature phone'], ['NOKIA', ['TA-1700', 'TA-1712'], 'Mobile Phone/Feature phone'], ['Daria', ['Bond II', 'Zircon'], 'Smartphone'],
  ['Quectel', ['EC200A-EU', 'EG915U-EU', 'BG950A'], 'Modem'], ['SIMCom', ['A7670E', 'A7672G'], 'Modem'], ['Fibocom', ['L610-EU', 'LE270'], 'Modem'], ['Teltonika', ['FMC130', 'FMC920'], 'IoT Device'], ['TP-Link', ['Archer MR505', 'M7000'], 'WLAN Router'],
]
const model = (brand: string, name: string, type: string, day: string, handsets: number, sims: number, words: string): NewModel => ({
  tac: `${brand === 'Samsung' || brand === 'Apple' || brand === 'NOKIA' ? '35' : '86'}${String(100_000 + Math.floor(chance(`tac${words}`) * 899_999))}`, brand, model: name, deviceType: type, firstSeen: day, networkAgeDays: apart(day, NEWEST),
  daysSeen: 1 + Math.floor(apart(day, NEWEST) * (0.3 + chance(words) * 0.7)), firstDayImeis: Math.min(handsets, 1 + Math.floor(chance(`${words}i`) * 9)), handsets, sims,
})
const onFewSims = (m: NewModel) => m.handsets! / m.sims! > 20
const news: NewModel[] = [
  ...FEW.map(([brand, name, type, handsets, sims, day], i) => model(brand, name, type, day, handsets, sims, `few${i}`)),
  ...Array.from({ length: 5_400 }, (_, i) => {
    const day = shift(NEWEST, -Math.floor(chance(`d${i}`) ** 1.1 * 308))
    const [brand, names, type] = pick(NAMES, `b${i}`)
    const handsets = Math.max(1, Math.round((6 + apart(day, NEWEST) * 14) * chance(`h${i}`) ** 5))
    return model(brand, pick(names, `n${i}`), type, day, handsets, Math.max(1, Math.round(handsets * (0.9 + chance(`s${i}`) * 0.4))), `m${i}`)
  }),
].sort((a, b) => b.firstSeen.localeCompare(a.firstSeen) || (b.handsets ?? 0) - (a.handsets ?? 0))
on('GET /devices/arrivals/status', () => ({ ready: true, notReady: null, notReadyCode: null, daysWritten: 298, daysInLog: 298, dataThrough: NEWEST, dataStart: FIRST }))
on('GET /devices/arrivals', ({ query }) => {
  const grain = query.get('grain') === 'week' ? 'week' : 'month'
  const key = (day: string) => (grain === 'month' ? `${day.slice(0, 7)}-01` : shift(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7)))
  const periods = new Map<string, { periodStart: string; models: number; knownModels: number }>()
  for (const m of news) {
    if (onFewSims(m) && !today) continue
    const period = periods.get(key(m.firstSeen)) ?? { periodStart: key(m.firstSeen), models: 0, knownModels: 0 }
    period.models++
    if (chance(`k${m.tac}`) > 0.06) period.knownModels++
    periods.set(period.periodStart, period)
  }
  return { grain, periods: [...periods.values()].sort((a, b) => a.periodStart.localeCompare(b.periodStart)), dataStart: FIRST }
})
on('GET /devices/new-models', ({ query, empty }) => {
  const from = query.get('from') ?? shift(NEWEST, -29)
  const to = query.get('to') ?? NEWEST
  const kept = empty ? [] : news.filter((m) => m.firstSeen >= from && m.firstSeen <= to && (!query.get('brand') || m.brand!.toLowerCase().includes(query.get('brand')!.toLowerCase())) && (!query.get('deviceType') || m.deviceType === query.get('deviceType')))
  const only = query.get('fewSims') === 'true'
  const at = page(today ? kept : kept.filter((m) => onFewSims(m) === only), { page: query.get('page'), pageSize: query.get('pageSize') })
  return { ...at, from, to, dataThrough: NEWEST, ...(today ? {} : { fewSimsLeftOut: only ? 0 : kept.filter(onFewSims).length }) }
})

// --- one model -------------------------------------------------------------------------------------------------------

on('GET /devices/:tac', ({ at }) => {
  const m = anyModel(at[0]) ?? MODELS[0]!
  const says = (ability: 'lte' | 'fiveG' | 'esim') => ({ yes: true, no: false, unknown: null })[stated(m, ability)]
  return {
    ...summary(m), ...(today ? {} : { tags: tagsOn(at[0]!) }), tac: at[0], oem: m.maker, organisationId: null, allocationDate: m.allocated, lastUpdatedDate: m.allocated, bluetooth: 'Yes', nfc: 'Yes', wlan: 'Yes', simSlots: m.slots, imeiQuantity: m.imeis,
    bands: '4G: LTE FDD BAND 1, LTE FDD BAND 3, LTE FDD BAND 7, LTE FDD BAND 8, LTE FDD BAND 20 | 2G/3G: GSM 900, GSM 1800, WCDMA FDD Band 1, WCDMA FDD Band 8', capabilities: { lte: says('lte'), fiveG: says('fiveG'), esim: says('esim'), imsEmergency: null },
    population: { bindings: m.bindings, handsets: Math.round(m.bindings * 0.69), sims: m.bindings, subscribers: Math.round(m.bindings * 0.99), bindingsAtStart: Math.round(m.bindings * 0.97), changePercent: 3.1, vsNetworkPoints: -3, firstSeen: FIRST, lastSeen: NEWEST },
    knownToGsma: true, hasImage: false, imageSourceNote: null, imageUpdatedAt: null, tacVersionId: 11,
  }
})
on('GET /devices/:tac/timeline', ({ at }) => ({
  tac: at[0], from: null, to: null, earliestAvailable: FIRST, latestAvailable: NEWEST, timing: { elapsedMs: 122, rowsExamined: 1_900_000 },
  points: DELIVERED.map((date) => ({ date, added: 5_800 + Math.floor(chance(`${at[0]}a${date}`) * 1_900), removed: 5_700 + Math.floor(chance(`${at[0]}r${date}`) * 1_900) })),
}))
on('GET /devices/:tac/network-age', ({ at }) => {
  const found = news.find((m) => m.tac === at[0])
  return { tac: at[0], inDump: !found, firstSeen: found?.firstSeen ?? FIRST, networkAgeDays: found?.networkAgeDays ?? 308, atLeast: !found, daysSeen: found?.daysSeen ?? 298, dataThrough: NEWEST }
})
on('POST /devices/:tac/identifiers', ({ at, body }) => {
  const list = page(Array.from({ length: 400 }, (_, i) => i), body, 50)
  return {
    tac: at[0], total: list.total, page: list.page, pageSize: list.pageSize, identifiers: 'Full', timing: { elapsedMs: 96, rowsExamined: 300_000 },
    items: list.rows.map((i) => ({ imei: imeiOf(at[0]!, `${at[0]}${i}`), imsi: imsiOf(`${at[0]}${i}`), msisdn: numberOf(`${at[0]}${i}`), isActive: i % 5 !== 0, lastChangeDate: shift(NEWEST, -(i % 60)) })),
  }
})
on('GET /devices/:tac/image', () => new Refusal(404, 'No image.'))
