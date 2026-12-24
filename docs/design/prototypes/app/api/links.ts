/** Several identifiers at once (IM-09, IM-12), the picture of links (NF-05) and the official extract (NF-28). */
import type { Extract, ExtractListed } from '@/api/extracts'
import type { Comparison, Held as Span, Shared, Side } from '@/api/identifierLists'
import type { LinkPicture, PictureNode } from '@/api/relationships'
import { ago, apart, chance, FIRST, NEWEST } from './days'
import { distinct, heldBy, isMade, kindOf, last, newestFirst, pairOf, type Held, type Kind } from './explorer'
import { imeiOf, imsiOf, MODELS, modelOf, numberOf, pick } from './models'
import { entries, rules } from './risk'
import { hooks, ME, NIMA, on, Refusal, rowsOf, wrote } from './server'

// --- a pasted list ---------------------------------------------------------------------------------------------------

/** A few of any pasted list are nowhere in the data; the ones with a story always are. */
const nowhere = (id: string) => !isMade(id) && chance(`${id}nowhere`) < 0.14
const measured = (id: string) => {
  const rows = nowhere(id) ? [] : heldBy(id)
  const newest = kindOf(id) === 'imei' ? modelOf(id) : modelOf(newestFirst(rows)[0]?.imei)
  return {
    kind: kindOf(id), value: id, found: rows.length > 0, numbers: distinct(rows, 'msisdn').length, sims: distinct(rows, 'imsi').length, handsets: distinct(rows, 'imei').length,
    brand: newest?.brand ?? null, model: newest?.name ?? null, lastChange: rows.map(last).filter(Boolean).sort().at(-1) ?? null, rows,
  }
}
on('POST /lookup/list', ({ body, empty }) => ({ rows: empty ? [] : (body.identifiers as string[]).map((id) => ({ ...measured(id), rows: undefined })), asOf: NEWEST, masked: false }))
rowsOf['list'] = ({ identifiers }) => ({ rows: identifiers.length, identifiers: [...new Set((identifiers as string[]).map(kindOf))], subject: { source: 'list', count: identifiers.length } })

// --- two side by side ------------------------------------------------------------------------------------------------

function side(id: string): Side {
  const { rows, ...m } = measured(id)
  const seen = rows.some((h) => !h.from) ? FIRST : (rows.map((h) => h.from!).sort()[0] ?? null)
  return { ...m, bindings: rows.length, activeBindings: rows.filter((h) => !h.to).length, firstSeen: seen, firstSeenIsDumpWindow: seen === FIRST, level: hooks.confirmed(id) ? 'ConfirmedFraud' : rows.length ? 'Observation' : null }
}
const span = (rows: Held[]): Span => ({ from: rows.some((h) => !h.from) ? null : rows.map((h) => h.from!).sort()[0]!, to: rows.some((h) => !h.to) ? null : rows.map((h) => h.to!).sort().at(-1)! })
function daysBetween(a: Span, b: Span) {
  const [first, second] = (a.from ?? FIRST) <= (b.from ?? FIRST) ? [a, b] : [b, a]
  return first.to === null || first.to >= (second.from ?? FIRST) ? 0 : apart(first.to, second.from!)
}
on('POST /lookup/compare', ({ body, empty }): Comparison => {
  const [a, b] = [heldBy(body.first), heldBy(body.second)]
  const shared = empty ? [] : (['msisdn', 'imsi', 'imei'] as Kind[]).flatMap((kind) => distinct(a, kind).filter((v) => b.some((h) => h[kind] === v)).map((value): Shared => {
    const [first, second] = [span(a.filter((h) => h[kind] === value)), span(b.filter((h) => h[kind] === value))]
    const m = kind === 'imei' ? modelOf(value) : null
    return { kind, value, brand: m?.brand ?? null, model: m?.name ?? null, first, second, daysApart: daysBetween(first, second) }
  })).filter((s) => s.value !== body.first && s.value !== body.second)
  const pair = pairOf(body.first)
  return { first: side(body.first), second: side(body.second), shared: shared.sort((x, y) => x.daysApart - y.daysApart), more: 0, pair: pair && [pair.one, pair.two].includes(body.second) && body.first !== body.second ? pair.rule : null }
})

// --- the picture of links --------------------------------------------------------------------------------------------

/** One copied IMEI and the SIMs that pass through it: the network behind case C-1046. */
const COPIED = entries(rules.find((r) => r.rule === 'SharedImeiSims30')!, 'risk')[0]!.key
const box = (words: string) => imeiOf(pick(MODELS.filter((m) => m.type === 'Modem'), words).tac, words)
const phone = (words: string) => imeiOf(pick(MODELS.filter((m) => m.type === 'Smartphone'), words).tac, words)
const s = (n: number) => imsiOf(`link${n}`)
const [GATE, OTHER] = [box('gate'), box('other')]
const STORY: [imei: string, sims: string[], more: number][] = [
  [COPIED, [s(1), s(2), s(3), s(4), s(5)], 1_279], [GATE, [s(1), s(2), s(4), s(6), s(7), s(8)], 37], [OTHER, [s(4), s(9)], 12], [phone('l3'), [s(3)], 0], [phone('l5'), [s(5), s(10)], 0], [phone('l7'), [s(7)], 0],
]
interface Near { kind: 'imsi' | 'imei'; value: string; active: boolean }
function near(kind: Kind, value: string): { nodes: Near[]; more: number } {
  const story = STORY.find(([imei]) => imei === value)
  if (story) return { nodes: story[1].map((sim, i) => ({ kind: 'imsi', value: sim, active: i % 3 !== 2 })), more: story[2] }
  const boxes = STORY.filter(([, sims]) => sims.includes(value))
  if (boxes.length) return { nodes: boxes.map(([imei, sims]) => ({ kind: 'imei', value: imei, active: sims.indexOf(value) % 3 !== 2 })), more: 0 }
  const rows = heldBy(value)
  const to = kind === 'imsi' ? 'imei' : 'imsi'
  // Two IMEIs that are one phone stand as one.
  const nodes = distinct(rows, to).filter((v) => to === 'imsi' || pairOf(v)?.two !== v).map((v): Near => ({ kind: to, value: v, active: rows.some((h) => h[to] === v && !h.to) }))
  return { nodes, more: 0 }
}
const MOST = 60
on('POST /relationships/picture', ({ body, empty }): LinkPicture => {
  const start: string = body.identifier
  const title = { msisdn: 'Msisdn', imsi: 'Imsi', imei: 'Imei' } as const
  const node = (kind: Kind, value: string, step: number): PictureNode => {
    const m = kind === 'imei' ? modelOf(value) : null
    const own = kind === 'imsi' ? (isMade(value) ? newestFirst(heldBy(value))[0]!.msisdn : numberOf(value)) : null
    return {
      id: value, kind: title[kind], value, step, number: own, brand: m?.brand ?? null, model: m?.name ?? null, pair: kind === 'imei' ? (pairOf(value)?.two ?? null) : null,
      level: hooks.confirmed(value) ? 'ConfirmedFraud' : value === COPIED || value === GATE ? 'RiskSignal' : null, caseId: hooks.caseOf(value),
    }
  }
  const nodes = new Map([[start, node(kindOf(start), start, 0)]])
  const links: LinkPicture['links'] = []
  const folded: LinkPicture['folded'] = []
  let edge = [start]
  for (let step = 1; step <= (empty ? 0 : body.steps); step++) {
    const found: string[] = []
    for (const from of edge) {
      const { nodes: around, more } = near(kindOf(from), from)
      for (const n of around) {
        if (!nodes.has(n.value)) { nodes.set(n.value, node(n.kind, n.value, step)); found.push(n.value) }
        if (nodes.get(n.value)!.step === step) links.push({ from, to: n.value, active: n.active })
      }
      if (more) folded.push({ of: from, step, kind: kindOf(from) === 'imei' ? 'Imsi' : 'Imei', count: more })
    }
    edge = found
  }
  return { steps: body.steps, nodes: [...nodes.values()], links, folded, most: MOST, identifiers: 'Full' }
})

// --- the official extract --------------------------------------------------------------------------------------------

function made(listed: ExtractListed): Extract {
  const rows = newestFirst(heldBy(listed.value))
  return {
    ...listed, dataFrom: FIRST, dataThrough: NEWEST, numbers: distinct(rows, 'msisdn').length, sims: distinct(rows, 'imsi').length, handsets: distinct(rows, 'imei').length,
    rows: rows.map((h) => ({ msisdn: h.msisdn, imsi: h.imsi, imei: h.imei, brand: modelOf(h.imei)?.brand ?? null, model: modelOf(h.imei)?.name ?? null, from: h.from, to: h.to })),
  }
}
const extracts: Extract[] = [
  made({ id: 118, kind: 'msisdn', value: '9121234004', purpose: 'complaint', reference: wrote('Complaint 2210', 'شکایت ۲۲۱۰'), askedBy: wrote('Customer care, Mashhad', 'امور مشترکین مشهد'), issuedBy: ME, issuedAt: ago(60 * 24 * 7) }),
  made({ id: 117, kind: 'msisdn', value: '9121234001', purpose: 'legal', reference: wrote('Letter 14050912-77', 'نامهٔ ۱۴۰۵۰۹۱۲-۷۷'), askedBy: wrote('Branch 3 of the cyber-crime court', 'شعبهٔ ۳ دادسرای جرائم رایانه‌ای'), issuedBy: ME, issuedAt: ago(60 * 24 * 12) }),
  made({ id: 115, kind: 'imei', value: '86453906123456', purpose: 'internal', reference: 'QS-88', askedBy: wrote('The security office', 'دفتر امنیت'), issuedBy: NIMA, issuedAt: ago(60 * 24 * 26) }),
]
on('GET /extracts', ({ empty }) => ({ extracts: empty ? [] : extracts.map(({ rows: _, ...e }) => e) }))
on('GET /extracts/:id', ({ at }) => extracts.find((e) => e.id === Number(at[0])) ?? new Refusal(404, 'This extract does not exist.'))
on('POST /extracts', ({ body }) => {
  const e = made({ ...body, id: extracts[0]!.id + 1, issuedBy: ME, issuedAt: ago(0) })
  extracts.unshift(e)
  return e
})
