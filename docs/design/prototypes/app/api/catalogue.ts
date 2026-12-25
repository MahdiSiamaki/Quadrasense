/** What we add to the GSMA catalogue: tags (NF-09), segments (NF-10), vendor names (IM-07), and where a model's users came from (IM-06). */
import type { Ability, ModelFilter, ModelMoves, ModelTag, Segment, SegmentComparison, SegmentSide, Stated, VendorName } from '@/api/catalogue'
import { deviceName } from '@/lib/device-name'
import { ago, chance, DELIVERED, FIRST } from './days'
import { MODELS, modelOf, pick, type Model } from './models'
import { hooks, ME, NIMA, on, Refusal, REZA, wrote } from './server'

// --- every model on the network --------------------------------------------------------------------------------------

/** The commonest models are real names; behind them comes a long tail of made-up TACs, so that totals are the network's. */
const TERMINAL = MODELS.find((m) => m.name === 'D300')!.type
const FAMILIES: [brand: string, vendor: string, maker: string, type: string, system: string, slots: string, weight: number, names: string][] = [
  ['Samsung', 'Samsung', 'Samsung Korea', 'Smartphone', 'Android', '2', 44, 'Galaxy J5:2016 Galaxy J7 Prime:2017 Galaxy A10s:2019 Galaxy A20s:2019 Galaxy A30s:2019 Galaxy A70:2019 Galaxy A71:2020 Galaxy S20 FE:2020 Galaxy M31:2020 Galaxy A52:2021 Galaxy A22:2021 Galaxy S21 5G:2021 Galaxy A33 5g:2022 Galaxy A23:2022 Galaxy S22 Ultra 5G:2022 Galaxy A05s:2023 Galaxy S23 Ultra:2023 Galaxy S24 Ultra:2024 Galaxy A35 5G:2024 Galaxy S25 Ultra:2025 Galaxy A26 5g:2025'],
  ['Redmi', 'Xiaomi', 'Xiaomi Communications Co Ltd', 'Smartphone', 'Android', '2', 18, 'Redmi Note 8:2019 Redmi 9A:2020 Redmi 9C:2020 Redmi Note 9S:2020 Redmi Note 10:2021 Redmi 10C:2022 Redmi Note 11:2022 Redmi Note 11 Pro 5G:2022 Redmi 12C:2023 Redmi 13C:2023 Redmi 14C:2024 Redmi A3:2024 Redmi Note 14 Pro 5G:2025'],
  ['POCO', 'Xiaomi', 'Xiaomi Communications Co Ltd', 'Smartphone', 'Android', '2', 4, 'POCO X3 Pro:2021 POCO F3:2021 POCO X4 Pro 5G:2022 POCO X5 Pro 5G:2023 POCO X6 Pro 5G:2024 POCO X7 Pro 5G:2025'],
  ['Apple', 'Apple', 'Apple Inc', 'Smartphone', 'iOS', '2', 8, 'Apple iPhone 7:2016 Apple iPhone X:2017 Apple iPhone XR:2018 Apple iPhone 11:2019 Apple iPhone 12:2020 Apple iPhone 13 Pro Max:2021 Apple iPhone 14 Pro Max:2022 Apple iPhone 15:2023 Apple iPhone 16 Pro Max:2024 Apple iPhone 17 Pro:2025'],
  ['NOKIA', 'HMD', 'HMD Global Oy', 'Mobile Phone/Feature phone', 'NONE', '2', 6, 'Nokia 105:2017 Nokia 106:2018 Nokia 110:2019 Nokia 150:2020 Nokia 105 DS:2022 TA-1570:2023'],
  ['Nokia', 'Nokia', 'Nokia Corporation', 'Mobile Phone/Feature phone', 'NONE', '1', 1.6, 'Nokia 1100:2004 Nokia 1200:2007 Nokia 6300:2007 Nokia C2-01:2011'],
  ['Huawei', 'Huawei', 'Huawei Device Co Ltd', 'Smartphone', 'Android', '2', 3.4, 'P30 lite:2019 Y9 Prime 2019:2019 Y7p:2020 nova 7i:2020 nova 9:2021'],
  ['Honor', 'Honor', 'Honor Device Co Ltd', 'Smartphone', 'Android', '2', 0.9, 'Honor X9a 5G:2023 Honor X8b:2024 Honor 400:2025'],
  ['GLX', 'GLX', 'Ertebat Hamrah Guya Arvand', 'Smartphone', 'Android', '2', 1.4, 'Shahin 2:2021 F8:2022 Taba:2023'],
  ['Quectel', 'Quectel', 'Quectel Wireless Solutions Co Ltd', 'Modem', 'NONE', '1', 3, 'M95:2013 EC21-E:2017 EC25-E:2017 BG96:2018 BG95-M3:2020 EG915U-EU:2022 BG95-S5:2025'],
  ['SIMCom', 'SIMCom', 'SIMCOM Wireless Solutions Co Ltd', 'Modem', 'NONE', '1', 2, 'SIM900A:2012 SIM800C:2015 SIM7600G-H:2019 A7670E:2022'],
  ['Fibocom', 'Fibocom', 'Fibocom Wireless Inc', 'Modem', 'NONE', '1', 1.5, 'G510:2013 L610-EU:2020'],
  ['Teltonika', 'Teltonika', 'UAB Teltonika Telematics', 'IoT Device', 'NONE', '1', 0.5, 'FMB920:2017 FMB120:2017 FMC130:2020'],
  ['Concox', 'Concox', 'Shenzhen Jimi IoT Co Ltd', 'IoT Device', 'NONE', '1', 0.5, 'GT06N:2014 ET25:2017'],
  ['PAX', 'PAX', 'PAX Computer Technology (Shenzhen) Co Ltd', TERMINAL, 'Android', '1', 0.5, 'S90:2012 D210:2015 A920:2018'],
  ['TP-Link', 'TP-Link', 'TP-Link Corporation Limited', 'WLAN Router', 'NONE', '1', 0.6, 'M7200:2018 Archer MR600:2019'],
]
const WHOLE = FAMILIES.reduce((sum, f) => sum + f[6], 0)
const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const two = (words: string, most: number) => String(1 + Math.floor(chance(words) * most)).padStart(2, '0')
const TAIL: Model[] = Array.from({ length: 20_000 }, (_, i) => {
  let at = chance(`f${i}`) * WHOLE
  const [brand, vendor, maker, type, system, slots, , names] = FAMILIES.find((f) => (at -= f[6]) < 0)!
  const [name, year] = pick(names.split(/ (?=\S.*?:\d{4})(?<=:\d{4} )/), `n${i}`).trim().split(':') as [string, string]
  return {
    tac: `${/Samsung|Apple|HMD|Nokia/.test(vendor) ? '35' : '86'}${String(100_000 + i * 43 + Math.floor(chance(`t${i}`) * 40)).padStart(6, '0')}`,
    brand, vendor, maker, model: name, name, type, system, slots, imeis: slots, allocated: `${two(`d${i}`, 28)}-${pick(MONTH, `m${i}`)}-${year}`, bindings: Math.round(108_000 * (90 / (i + 90)) ** 0.805),
  }
}).filter((m) => !modelOf(m.tac))
export const ALL: Model[] = [...MODELS, ...TAIL]
const NETWORK = ALL.reduce((sum, m) => sum + m.bindings, 0)
const byTac = new Map(ALL.map((m) => [m.tac, m]))
export const anyModel = (tac: string | null | undefined) => byTac.get((tac ?? '').slice(0, 8)) ?? null

/** What the GSMA record of a model states. For some it says nothing. */
export function stated(m: Model, ability: Ability): Stated {
  if (chance(`${m.tac}${ability}`) < (ability === 'lte' ? 0.002 : 0.02)) return 'unknown'
  const yes = { lte: m.system === 'Android' || m.system === 'iOS' || /^(EC|EG|BG|A7|SIM7|L6|FMC|M7|Arch)/.test(m.name), fiveG: / 5g$|iPhone 1[2-7]|Galaxy S2[1-5]|X3 GT/i.test(m.name), esim: /iPhone (XR|1[1-7])|Galaxy (S2\d|A5[456]|A3[56])/.test(m.name), satellite: /BG95-S5/.test(m.name) }
  return yes[ability] ? 'yes' : 'no'
}
const yearOf = (m: Model) => m.allocated.slice(-4)

// --- tags ------------------------------------------------------------------------------------------------------------

type Tag = Pick<ModelTag, 'id' | 'name' | 'meaning' | 'changedBy' | 'changedAt'> & { tacs: Set<string> }
const tagged = (which: (m: Model) => boolean, most: number) => new Set(ALL.filter(which).slice(0, most).map((m) => m.tac))
let tags: Tag[] = [
  { id: 1, name: wrote('VoLTE works', 'با VoLTE کار می‌کند'), meaning: wrote('Passed the VoLTE test on our network', 'در آزمون VoLTE شبکهٔ ما پذیرفته شده'), changedBy: REZA, changedAt: ago(60 * 24 * 11), tacs: tagged((m) => stated(m, 'lte') === 'yes' && /Samsung|Apple|Xiaomi/.test(m.vendor) && m.type === 'Smartphone' && Number(yearOf(m)) >= 2020 && chance(`v${m.name}`) < 0.55, 412) },
  { id: 2, name: wrote('Tracker', 'ردیاب'), meaning: wrote('Reports where a vehicle or a person is', 'مکان خودرو یا فرد را گزارش می‌کند'), changedBy: ME, changedAt: ago(60 * 24 * 32), tacs: tagged((m) => /Teltonika|Concox|Queclink/.test(m.vendor), 260) },
  { id: 3, name: wrote('Payment terminal', 'کارتخوان'), meaning: wrote('Takes card payments in a shop', 'در فروشگاه پرداخت کارتی انجام می‌دهد'), changedBy: ME, changedAt: ago(60 * 24 * 32), tacs: tagged((m) => m.type === TERMINAL, 200) },
  { id: 4, name: wrote('Sold by us', 'فروش ما'), meaning: wrote('Sold in our own shops', 'در فروشگاه‌های خود ما فروخته شده'), changedBy: NIMA, changedAt: ago(60 * 24 * 74), tacs: tagged((m) => m.vendor === 'TP-Link' || m.vendor === 'GLX', 38) },
  { id: 5, name: wrote('Test device', 'دستگاه آزمایشی'), meaning: wrote('Belongs to our own laboratory', 'متعلق به آزمایشگاه خود ما'), changedBy: NIMA, changedAt: ago(60 * 24 * 140), tacs: tagged((m) => chance(`x${m.tac}`) < 0.02, 14) },
]
const bindingsOf = (tacs: Iterable<string>) => [...tacs].reduce((sum, tac) => sum + (byTac.get(tac)?.bindings ?? 0), 0)
const asTag = ({ tacs, ...tag }: Tag): ModelTag => ({ ...tag, models: tacs.size, bindings: bindingsOf(tacs) })
export const tagsOn = (tac: string) => tags.filter((x) => x.tacs.has(tac)).map(({ id, name, meaning }) => ({ id, name, meaning }))
hooks.tagNames = () => tags.map((x) => x.name)
hooks.tagOf = (tac) => tagsOn(tac)[0]?.name ?? null

on('GET /catalogue/tags', ({ empty }) => (empty ? [] : tags.map(asTag)))
on('POST /catalogue/tags', ({ body }) => {
  if (tags.some((x) => x.name.toLowerCase() === body.name.toLowerCase())) return new Refusal(409, wrote('A tag with this name exists.', 'برچسبی با این نام هست.'))
  const tag: Tag = { id: Math.max(...tags.map((x) => x.id)) + 1, name: body.name, meaning: body.meaning, changedBy: ME, changedAt: ago(0), tacs: new Set() }
  tags.push(tag)
  return asTag(tag)
})
on('PUT /catalogue/tags/:id', ({ at, body }) => asTag(Object.assign(tags.find((x) => x.id === Number(at[0]))!, { name: body.name, meaning: body.meaning, changedBy: ME, changedAt: ago(0) })))
on('DELETE /catalogue/tags/:id', ({ at }) => { tags = tags.filter((x) => x.id !== Number(at[0])) })
on('POST /catalogue/tags/:id/models', ({ at, body }) => {
  const tag = tags.find((x) => x.id === Number(at[0]))!
  const known = (body.tacs as string[]).filter((tac) => byTac.has(tac))
  Object.assign(tag, { tacs: new Set([...(body.replace ? [] : tag.tacs), ...known]), changedBy: ME, changedAt: ago(0) })
  return { given: known.length, unknown: (body.tacs as string[]).filter((tac) => !byTac.has(tac)) }
})
on('DELETE /catalogue/tags/:id/models/:tac', ({ at }) => { tags.find((x) => x.id === Number(at[0]))!.tacs.delete(at[1]!) })

// --- the one model filter, and segments made of it -------------------------------------------------------------------

export function matches(m: Model, f: ModelFilter): boolean {
  return (!f.manufacturer || m.vendor === f.manufacturer || m.maker === f.manufacturer) && (!f.brand || m.brand === f.brand) && (!f.deviceType || m.type === f.deviceType) && (!f.operatingSystem || m.system === f.operatingSystem)
    && (['lte', 'fiveG', 'esim', 'satellite'] as const).every((key) => !f[key] || stated(m, key) === f[key]) && (!f.simSlots || (f.simSlots === 'more' ? Number(m.slots) > 2 : Number(m.slots) === Number(f.simSlots)))
    && (!f.allocatedFrom || yearOf(m) >= f.allocatedFrom) && (!f.allocatedTo || yearOf(m) <= f.allocatedTo) && (!f.tag || !!tags.find((x) => String(x.id) === f.tag)?.tacs.has(m.tac))
}
type Saved = Pick<Segment, 'id' | 'name' | 'description' | 'filter' | 'author' | 'updatedAt' | 'usedBy'>
let segments: Saved[] = [
  { id: 1, name: wrote('4G phones of four years and older', 'گوشی‌های 4G چهارساله و قدیمی‌تر'), description: wrote('Most likely to change soon', 'بیشترین احتمال تعویض در آیندهٔ نزدیک'), filter: { deviceType: 'Smartphone', lte: 'yes', fiveG: 'no', allocatedTo: '2022' }, author: REZA, updatedAt: ago(60 * 24 * 6), usedBy: 3 },
  { id: 2, name: wrote('5G phones', 'گوشی‌های 5G'), description: '', filter: { deviceType: 'Smartphone', fiveG: 'yes' }, author: ME, updatedAt: ago(60 * 24 * 20), usedBy: 4 },
  { id: 3, name: wrote('Phones that take an eSIM', 'گوشی‌های سازگار با eSIM'), description: wrote('For the eSIM offer', 'برای پیشنهاد eSIM'), filter: { deviceType: 'Smartphone', esim: 'yes' }, author: ME, updatedAt: ago(60 * 24 * 20), usedBy: 1 },
  { id: 4, name: wrote('VoLTE works here', 'VoLTE در شبکهٔ ما کار می‌کند'), description: wrote('From the tag, so it grows with every test', 'از روی برچسب، پس با هر آزمون بزرگ‌تر می‌شود'), filter: { tag: '1' }, author: REZA, updatedAt: ago(60 * 24 * 11), usedBy: 2 },
  { id: 5, name: wrote('Modules without LTE', 'ماژول‌های بدون LTE'), description: wrote('Stop working when 2G and 3G are switched off', 'با خاموشی 2G و 3G از کار می‌افتند'), filter: { deviceType: 'Modem', lte: 'no' }, author: NIMA, updatedAt: ago(60 * 24 * 48), usedBy: 0 },
]
const inside = new Map<string, Model[]>()
/** The models of a filter. Read once for each filter: twenty thousand models are looked at. */
export function modelsOf(filter: ModelFilter): Model[] {
  const key = JSON.stringify(filter) + (filter.tag ? tags.find((x) => String(x.id) === filter.tag)?.tacs.size : '')
  if (!inside.has(key)) inside.set(key, ALL.filter((m) => matches(m, filter)))
  return inside.get(key)!
}
export const segmentFilter = (id: number | string | null | undefined): ModelFilter | null => segments.find((s) => s.id === Number(id))?.filter ?? null
hooks.segmentNames = () => segments.map((s) => s.name)

/** How much a model has grown since the first file, by its age. */
const growth = (m: Model) => ({ 2025: 2.6, 2024: 1.34, 2023: 1.06, 2022: 0.97, 2021: 0.92 })[Number(yearOf(m))] ?? 0.88
const sum = (models: Model[], of: (m: Model) => number) => Math.round(models.reduce((total, m) => total + of(m), 0))
const START = sum(ALL, (m) => m.bindings / growth(m))
function asSegment(s: Saved): Segment {
  const models = modelsOf(s.filter)
  const now = (sum(models, (m) => m.bindings) / NETWORK) * 100
  const then = (sum(models, (m) => m.bindings / growth(m)) / START) * 100
  return {
    ...s, models: models.length, bindings: sum(models, (m) => m.bindings), sharePercent: now, canChange: true,
    trend: Array.from({ length: 12 }, (_, i) => then + (now - then) * (0.955 + i * 0.0041) + (chance(`${s.id}t${i}`) - 0.5) * 0.0006 * now),
  }
}
on('GET /catalogue/segments', ({ empty }) => (empty ? [] : segments.map(asSegment)))
on('POST /catalogue/segments', ({ body }) => {
  const made: Saved = { id: Math.max(0, ...segments.map((s) => s.id)) + 1, name: body.name, description: body.description, filter: body.filter, author: ME, updatedAt: ago(0), usedBy: 0 }
  segments = [made, ...segments]
  return asSegment(made)
})
on('PUT /catalogue/segments/:id', ({ at, body }) => asSegment(Object.assign(segments.find((s) => s.id === Number(at[0]))!, { name: body.name, description: body.description, filter: body.filter, updatedAt: ago(0) })))
on('DELETE /catalogue/segments/:id', ({ at }) => { segments = segments.filter((s) => s.id !== Number(at[0])) })

/** The last delivery of each month, and the newest. */
const ENDS = DELIVERED.map((date, i) => ({ sequence: i + 1, date })).filter((d, i) => DELIVERED[i + 1]?.slice(0, 7) !== d.date.slice(0, 7))
on('GET /catalogue/segments/compare', ({ query }): SegmentComparison | Refusal => {
  const [a, b] = ['first', 'second'].map((key) => segments.find((s) => s.id === Number(query.get(key))))
  if (!a || !b) return new Refusal(404, wrote('One of the two segments no longer exists.', 'یکی از دو بخش دیگر وجود ندارد.'))
  const side = (s: Saved): SegmentSide => {
    const models = modelsOf(s.filter)
    const names = new Map<string, SegmentSide['top'][number]>()
    for (const m of models) names.set(m.name, { tac: names.get(m.name)?.tac ?? m.tac, brand: m.brand, model: m.name, bindings: (names.get(m.name)?.bindings ?? 0) + m.bindings })
    const all = asSegment(s)
    return {
      ...all, handsets: Math.round(all.bindings * 0.69), sims: Math.round(all.bindings * 0.83), bindingsAtStart: sum(models, (m) => m.bindings / growth(m)),
      abilities: Object.fromEntries((['lte', 'fiveG', 'esim', 'satellite'] as const).map((key) => [key, sum(models.filter((m) => stated(m, key) === 'yes'), (m) => m.bindings)])) as SegmentSide['abilities'],
      top: [...names.values()].sort((x, y) => y.bindings - x.bindings).slice(0, 8),
    }
  }
  const sides: [SegmentSide, SegmentSide] = [side(a), side(b)]
  const second = new Set(modelsOf(b.filter).map((m) => m.tac))
  const both = modelsOf(a.filter).filter((m) => second.has(m.tac))
  const at = (s: SegmentSide, i: number) => Math.round(s.bindingsAtStart + (s.bindings - s.bindingsAtStart) * (i / (ENDS.length - 1)))
  return { start: FIRST, sides, both: { models: both.length, bindings: sum(both, (m) => m.bindings) }, points: ENDS.map((d, i) => ({ ...d, first: at(sides[0], i), second: at(sides[1], i) })) }
})

// --- the one name of each maker --------------------------------------------------------------------------------------

/** Makers GSMA lists under a further name. Without ours, each is a vendor of its own. */
const FURTHER: [maker: string, vendor: string | null, models: number, bindings: number][] = [
  ['Samsung Vietnam', 'Samsung', 2_140, 3_180_000], ['Samsung India Electronics Pvt Ltd', 'Samsung', 684, 214_000], ['Nokia Mobile Phones', 'Nokia', 1_760, 402_000], ['Huawei Technologies', 'Huawei', 2_210, 508_000], ['ZTE Corporation', 'ZTE', 535, 187_000], ['Motorola Mobility LLC', 'Motorola', 1_890, 144_000],
  ['Beijing Xiaomi Electronics Co Ltd', null, 38, 33_476], ['INFINIX TECHNOLOGY LIMITED', null, 618, 28_900], ['vivo Mobile Communication Co Ltd', null, 147, 21_400], ['Sony Ericsson Mobile Communications AB', null, 461, 17_200], ['HTC Corporation', null, 559, 12_800], ['Lenovo (Beijing) Co Ltd', null, 413, 9_640],
  ['OnePlus Technology (Shenzhen) Co Ltd', null, 244, 8_110], ['TCT Mobile Limited', null, 239, 6_020], ['ASUSTek Computer Inc', null, 281, 4_870], ['Alcatel Radiotelephone', null, 248, 2_140], ['Tianjin Samsung Telecom Technology Co Ltd', null, 3, 1_059], ['Microsoft Corporation', null, 12, 868],
  ['Huawei Technologies Co Ltd', null, 14, 589], ['Google Inc', null, 239, 544], ['BlackBerry Limited', null, 226, 398], ['Samsung Electronics Co Ltd', null, 18, 102],
]
const names: VendorName[] = [
  ...[...new Set(ALL.map((m) => m.maker))].map((maker) => {
    const models = ALL.filter((m) => m.maker === maker)
    return { maker, vendor: models[0]!.vendor, models: models.length, bindings: sum(models, (m) => m.bindings), next: null }
  }),
  ...FURTHER.map(([maker, vendor, models, bindings]) => ({ maker, vendor, models, bindings, next: maker.startsWith('Beijing Xiaomi') ? { vendor: 'Xiaomi', by: REZA, at: ago(60 * 3) } : null })),
].sort((a, b) => b.bindings - a.bindings)
on('GET /catalogue/vendors', ({ empty }) => (empty ? [] : names))
on('PUT /catalogue/vendors', ({ body }) => {
  const found = names.find((v) => v.maker === body.maker)!
  found.next = body.vendor === found.vendor ? null : { vendor: body.vendor, by: ME, at: ago(0) }
  return found
})

// --- where a model's users came from, and where they went ------------------------------------------------------------

on('GET /devices/:tac/moves', ({ at, empty }): ModelMoves => {
  const m = anyModel(at[0]) ?? MODELS[0]!
  const machine = !/phone/i.test(m.type)
  const others = new Map<string, { tac: string; name: string; bindings: number; year: number; vendor: string }>()
  for (const x of ALL.slice(0, 900)) {
    if (x.name === m.name || /phone/i.test(x.type) === machine) continue
    const name = deviceName(x.brand, x.name)!
    others.set(name, { tac: others.get(name)?.tac ?? x.tac, name, bindings: (others.get(name)?.bindings ?? 0) + x.bindings, year: Number(yearOf(x)), vendor: x.vendor })
  }
  const all = sum(ALL.filter((x) => x.name === m.name), (x) => x.bindings)
  const side = (key: 'from' | 'to') => {
    const older = key === 'from' ? 1 : -1
    const weigh = (o: { name: string; bindings: number; year: number; vendor: string }) => o.bindings * (o.vendor === m.vendor ? 1.8 : 1) * Math.exp(-0.14 * older * (o.year - Number(yearOf(m)))) * (0.75 + chance(`${m.name}${key}${o.name}`) * 0.5)
    const rows = [...others.values()].map((o) => ({ tac: o.tac, name: o.name, weight: weigh(o) })).sort((a, b) => b.weight - a.weight)
    const weight = rows.reduce((total, r) => total + r.weight, 0)
    const total = Math.round(all * (machine ? 0.011 : 0.094) * (key === 'from' ? growth(m) : 1 / growth(m)))
    return { total, rows: rows.slice(0, 8).map((r) => ({ tac: r.tac, name: r.name, changes: Math.round((total * r.weight) / weight) })) }
  }
  const none = { total: 0, rows: [] }
  return { built: true, since: FIRST, model: deviceName(m.brand, m.name)!, from: empty ? none : side('from'), to: empty ? none : side('to') }
})
