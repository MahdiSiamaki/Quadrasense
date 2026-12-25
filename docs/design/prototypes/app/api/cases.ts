/** Cases and watched identifiers (NF-02, IM-20, NF-22), and what they are opened from: machine SIMs (NF-03), IMEI classes (NF-04). */
import type { CaseDetail, CaseEntry, CaseEvidence, CaseListRequest, CaseRow, CaseSubject, Watch } from '@/api/cases'
import type { ImeiClass } from '@/api/imeiClasses'
import type { RiskRow } from '@/api/risk'
import { ago, chance, NEWEST, shift } from './days'
import { imeiOf, imsiOf, MODELS, modelOf, numberOf, pick } from './models'
import { DOUBLED, SHIFTED } from './network'
import { days as qualityDays } from './quality'
import { entries, rules } from './risk'
import { fa, hooks, ME, NIMA, on, page, Refusal, REZA, rowsOf, wrote } from './server'

const LEILA = fa ? 'لیلا عظیمی' : 'Leila Azimi'
const PEOPLE = [{ id: 1, name: ME }, { id: 2, name: REZA }, { id: 3, name: NIMA }, { id: 4, name: LEILA }]
const person = (name: string | null) => PEOPLE.find((p) => p.name === name) ?? null

type Kept = Omit<CaseDetail, 'related' | 'can' | 'mine'>
const risk = (rule: string, row: RiskRow): CaseEvidence => ({ source: 'risk', rule, asOf: NEWEST, reasons: row.reasons })
const listed = (rule: string, i: number) => entries(rules.find((r) => r.rule === rule)!, 'risk')[i]!
/** What the checks said of the flagged days a defect covers. */
function flaggedDays(check: string, from: string, to: string) {
  return qualityDays.filter((d) => d.date >= from && d.date <= to).flatMap((d) => {
    const f = d.findings.find((x) => x.check === check && x.flagged)
    if (f) {
      const many = check === 'MultiNumberSim'
      const value = many ? d.multiNumberSims : d.shiftedImeiRows
      return [{ date: d.date, value, usual: Math.max(1, Math.round((value * f.referenceMedian!) / f.rate)) }]
    }
    const u = d.unusual?.find((x) => x.measure === check)
    return u ? [{ date: d.date, value: u.value, usual: u.usual }] : []
  })
}

const HOUR = 60
const DAY = 24 * HOUR
let entryId = 5000
const line = (minutes: number, kind: CaseEntry['kind'], by: string | null, text: string | null = null, facts: CaseEntry['facts'] = {}): CaseEntry => ({ id: ++entryId, at: ago(minutes), kind, by, text, facts })

function made(id: number, more: Partial<Kept> & Pick<Kept, 'evidence' | 'from' | 'log'>): Kept {
  const opened = more.log[0]!
  return {
    id, kind: 'investigation', title: null, subjects: [], period: null, status: 'open', outcome: null, assignee: null, openedBy: opened.by!, openedAt: opened.at, changedAt: more.log.at(-1)!.at, reason: null, proposedBy: null, ...more,
  }
}

const shared = listed('SharedImeiSims30', 0)
const many = listed('HighDeviceCount30', 3)
const rapid = listed('RapidDeviceChange7', 6)
const confirmed = listed('SharedImeiSims30', 4)
const machineSim = { imsi: imsiOf('machine3'), machine: 'Huawei E5577', phone: 'Samsung Galaxy A15', since: shift(NEWEST, -46), days: 46 }
const classImei = imeiOf(MODELS.find((m) => m.type === 'Modem')?.tac ?? MODELS[0]!.tac, 'class2')

let cases: Kept[] = [
  made(1046, {
    evidence: risk('SharedImeiSims30', shared), from: { source: 'risk', code: 'SharedImeiSims30' }, subjects: [{ kind: 'imei', value: shared.key }], status: 'waiting', assignee: person(REZA), proposedBy: REZA,
    log: [
      line(3 * DAY, 'opened', REZA), line(3 * DAY - 5, 'taken' as never, null),
      line(2 * DAY, 'note', REZA, wrote('Its SIMs are bought in blocks and leave after a day or two. The shop on the form does not exist.', 'سیم‌کارت‌هایش یکجا خریداری شده‌اند و پس از یکی دو روز کنار گذاشته می‌شوند. فروشگاهی که در فرم آمده وجود ندارد.')),
      line(5 * HOUR, 'proposed', REZA),
    ],
  }),
  made(1045, {
    evidence: risk('HighDeviceCount30', many), from: { source: 'risk', code: 'HighDeviceCount30' }, subjects: [{ kind: 'imsi', value: many.key }], status: 'working', assignee: person(ME), title: wrote('SIM box in the west?', 'سیم‌باکس در غرب کشور؟'),
    log: [
      line(6 * DAY, 'opened', ME), line(6 * DAY - 3, 'assigned', ME, null, { to: ME }), line(6 * DAY - 4, 'status', ME, null, { status: 'working' }),
      line(4 * DAY, 'note', ME, wrote('Asked the security office whether it is one of theirs.', 'از دفتر امنیت پرسیدم که آیا از موارد خودشان است.')),
      line(1.2 * DAY, 'changed', null, null, { what: 'number', day: shift(NEWEST, -1) }),
    ],
  }),
  made(1044, {
    kind: 'defect', evidence: { source: 'quality', asOf: NEWEST, check: 'MultiNumberSim', days: flaggedDays('MultiNumberSim', '2026-11-19', NEWEST) }, from: { source: 'quality', code: 'MultiNumberSim' },
    period: { from: '2026-11-19', to: null }, status: 'sent', assignee: person(NIMA),
    log: [
      line(11 * DAY, 'opened', NIMA), line(11 * DAY - 8, 'assigned', NIMA, null, { to: NIMA }), line(9 * DAY, 'evidence', NIMA, null, { rows: 200 }), line(9 * DAY - 30, 'status', NIMA, null, { status: 'sent' }),
      line(1.4 * DAY, 'joined', null, null, { day: shift(NEWEST, -1) }), line(9 * HOUR, 'joined', null, null, { day: NEWEST }),
    ],
  }),
  made(1043, {
    evidence: { source: 'machineSim', asOf: NEWEST, ...machineSim }, from: { source: 'machineSim', code: null }, subjects: [{ kind: 'imsi', value: machineSim.imsi }], log: [line(30 * HOUR, 'opened', NIMA)],
  }),
  made(1042, {
    evidence: { source: 'imeiClass', asOf: NEWEST, imeiClass: 'shared', sims: 612, limit: 50 }, from: { source: 'imeiClass', code: 'shared' }, subjects: [{ kind: 'imei', value: classImei }], log: [line(2.1 * DAY, 'opened', LEILA)],
  }),
  made(1041, {
    evidence: { source: 'explorer', asOf: NEWEST, bindings: 2, sims: 2, handsets: 2, lastChange: '2026-07-14' }, from: { source: 'explorer', code: null }, subjects: [{ kind: 'msisdn', value: '9121234004' }], status: 'working', assignee: person(REZA),
    title: wrote('Complaint 2210: number given to somebody else?', 'شکایت ۲۲۱۰: شماره به شخص دیگری واگذار شده؟'),
    log: [line(8 * DAY, 'opened', REZA), line(8 * DAY - 2, 'assigned', REZA, null, { to: REZA }), line(8 * DAY - 2, 'status', REZA, null, { status: 'working' })],
  }),
  made(1039, {
    evidence: risk('RapidDeviceChange7', rapid), from: { source: 'risk', code: 'RapidDeviceChange7' }, subjects: [{ kind: 'imsi', value: rapid.key }], status: 'closed', outcome: 'dismissed', assignee: person(LEILA),
    reason: wrote('A test SIM of our own laboratory', 'سیم‌کارت آزمایشی آزمایشگاه خودمان'), log: [line(19 * DAY, 'opened', LEILA), line(17 * DAY, 'closed', LEILA, wrote('A test SIM of our own laboratory', 'سیم‌کارت آزمایشی آزمایشگاه خودمان'), { outcome: 'dismissed' })],
  }),
  made(1037, {
    evidence: risk('SharedImeiSims30', confirmed), from: { source: 'risk', code: 'SharedImeiSims30' }, subjects: [{ kind: 'imei', value: confirmed.key }], status: 'closed', outcome: 'confirmed', assignee: person(ME), proposedBy: ME,
    log: [line(26 * DAY, 'opened', ME), line(22 * DAY, 'proposed', ME), line(21 * DAY, 'closed', REZA, null, { outcome: 'confirmed' })],
  }),
  made(1034, {
    kind: 'defect', evidence: { source: 'quality', asOf: SHIFTED, check: 'ShiftedImei', days: flaggedDays('ShiftedImei', '2026-09-01', '2026-10-30') }, from: { source: 'quality', code: 'ShiftedImei' }, period: { from: [DOUBLED, SHIFTED].sort()[0]!, to: [DOUBLED, SHIFTED].sort()[1]! },
    status: 'closed', outcome: 'accepted', assignee: person(NIMA), reason: wrote('The operator cannot send these two days again', 'اپراتور نمی‌تواند این دو روز را دوباره بفرستد'),
    log: [line(64 * DAY, 'opened', NIMA), line(60 * DAY, 'status', NIMA, null, { status: 'sent' }), line(41 * DAY, 'closed', NIMA, wrote('The operator cannot send these two days again', 'اپراتور نمی‌تواند این دو روز را دوباره بفرستد'), { outcome: 'accepted' })],
  }),
]
for (const c of cases) c.log = c.log.map((e) => ((e.kind as string) === 'taken' ? { ...e, kind: 'assigned' as const, by: REZA, facts: { to: REZA } } : e))
cases[0]!.changedAt = cases[0]!.log.at(-1)!.at

const shown = (c: Kept): CaseRow => ({
  id: c.id, kind: c.kind, title: c.title, subjects: c.subjects, from: c.from, period: c.period, status: c.status, outcome: c.outcome, assignee: c.assignee, mine: c.assignee?.id === 1, openedBy: c.openedBy, openedAt: c.openedAt, changedAt: c.changedAt,
})
const whole = (c: Kept): CaseDetail => ({
  ...shown(c), evidence: c.evidence, log: c.log, reason: c.reason, proposedBy: c.proposedBy,
  related: cases.filter((o) => o.id !== c.id && o.subjects.some((s) => c.subjects.some((x) => x.value === s.value))).map(({ id, status, outcome, openedAt }) => ({ id, status, outcome, openedAt })),
  can: { work: true, propose: c.status === 'open' || c.status === 'working', confirm: c.status === 'waiting' && c.proposedBy !== ME },
})
const found = (id: string | undefined) => cases.find((c) => c.id === Number(id))
const open = (c: Kept) => c.status !== 'closed'
const answer = (id: string | undefined, act: (c: Kept) => void) => {
  const c = found(id)
  if (!c) return new Refusal(404, 'This case does not exist.')
  act(c)
  c.changedAt = ago(0)
  return whole(c)
}

on('POST /cases/list', ({ body, empty }) => {
  const asked = body as CaseListRequest
  const digits = (asked.search ?? '').replace(/^\s*c-?/i, '').replace(/\D/g, '').replace(/^0/, '')
  const rows = empty ? [] : cases.filter((c) =>
    (asked.show === 'all' || (asked.status ?? '') === 'closed' || open(c)) && (asked.show !== 'mine' || c.assignee?.id === 1) && (asked.show !== 'unassigned' || !c.assignee)
    && (!asked.kind || c.kind === asked.kind) && (!asked.status || c.status === asked.status) && (!asked.search || String(c.id) === digits || c.subjects.some((s) => s.value === digits)))
  const live = empty ? [] : cases.filter(open)
  return {
    ...page([...rows].sort((a, b) => b.changedAt.localeCompare(a.changedAt)).map(shown), asked),
    counts: { open: live.length, mine: live.filter((c) => c.assignee?.id === 1).length, unassigned: live.filter((c) => !c.assignee).length, watched: watches.filter((w) => w.mine).length },
  }
})
on('GET /cases/people', () => ({ people: PEOPLE }))
on('POST /cases/marks', ({ body }) => ({
  marks: (body.subjects as CaseSubject[]).flatMap((subject) => {
    const c = cases.find((x) => x.subjects.some((s) => s.value === subject.value))
    const w = watches.find((x) => x.mine && x.subject.value === subject.value)
    return c || w ? [{ subject, caseId: c?.id ?? null, status: c?.status ?? null, outcome: c?.outcome ?? null, watchId: w?.id ?? null }] : []
  }),
}))
on('GET /cases/:id', ({ at }) => { const c = found(at[0]); return c ? whole(c) : new Refusal(404, 'This case does not exist.') })
on('GET /cases/:id/examples', ({ at }) => {
  const c = found(at[0])
  const days = c?.evidence.source === 'quality' ? c.evidence.days : []
  const hide = (value: string) => `${value.slice(0, 4)}${'*'.repeat(value.length - 7)}${value.slice(-3)}`
  return {
    total: days.reduce((sum, d) => sum + d.value, 0), file: 200,
    rows: days.slice(-5).map((d, i) => ({ day: d.date, msisdn: hide(numberOf(`ex${i}`)), imsi: hide(imsiOf(`ex${i >> 1}`)), imei: hide(imeiOf(pick(MODELS, `ex${i}`).tac, `ex${i}`)) })),
  }
})
on('POST /cases/:id/notes', ({ at, body }) => answer(at[0], (c) => { c.log.push(line(0, 'note', ME, body.text)) }))
on('POST /cases/:id/assign', ({ at, body }) => answer(at[0], (c) => {
  c.assignee = PEOPLE.find((p) => p.id === body.assigneeId) ?? null
  c.log.push(line(0, 'assigned', ME, null, c.assignee ? { to: c.assignee.name } : {}))
}))
on('POST /cases/:id/status', ({ at, body }) => answer(at[0], (c) => {
  const was = c.status
  c.status = body.to
  c.outcome = body.to === 'closed' ? body.outcome : null
  c.reason = body.reason
  if (body.to === 'waiting') { c.proposedBy = ME; c.log.push(line(0, 'proposed', ME)) }
  else if (body.to === 'closed') c.log.push(line(0, 'closed', ME, body.reason, { outcome: body.outcome }))
  else if (was === 'waiting') c.log.push(line(0, 'sentBack', ME, body.reason))
  else c.log.push(line(0, 'status', ME, null, { status: body.to }))
}))
on('POST /cases', ({ body }) => {
  const { origin, subjects } = body
  const subject = subjects[0] as CaseSubject | undefined
  const row = origin.source === 'risk' ? entries(rules.find((r) => r.rule === origin.rule)!, 'risk').find((r) => r.key === subject?.value) : undefined
  const sim = origin.source === 'machineSim' ? machineRows.find((r) => r.imsi === subject?.value) : undefined
  const evidence: CaseEvidence = row ? risk(origin.rule, row)
    : sim ? { source: 'machineSim', asOf: NEWEST, machine: sim.machine, phone: sim.phone, since: sim.since, days: sim.days }
      : origin.source === 'imeiClass' ? { source: 'imeiClass', asOf: NEWEST, imeiClass: 'shared', sims: 87, limit: 50 }
        : origin.source === 'quality' ? { source: 'quality', asOf: origin.day, check: origin.check, days: flaggedDays(origin.check, origin.day, origin.day) }
          : { source: 'explorer', asOf: NEWEST, bindings: 4, sims: 2, handsets: 3, lastChange: shift(NEWEST, -3) }
  const code = origin.rule ?? origin.check ?? (origin.source === 'imeiClass' ? 'shared' : null)
  const c = made(Math.max(...cases.map((x) => x.id)) + 1, {
    evidence, from: { source: origin.source, code }, subjects, kind: origin.source === 'quality' ? 'defect' : 'investigation', period: origin.source === 'quality' ? { from: origin.day, to: null } : null, title: body.title,
    assignee: PEOPLE.find((p) => p.id === body.assigneeId) ?? null, log: [line(0, 'opened', ME), ...(body.note ? [line(0, 'note', ME, body.note)] : [])],
  })
  cases = [c, ...cases]
  return whole(c)
})
rowsOf['case'] = ({ case: id }) => {
  const c = found(id)!
  c.log.push(line(0, 'evidence', ME, null, { rows: 200 }))
  return { rows: 200, identifiers: ['msisdn', 'imsi', 'imei'], subject: { source: 'case', case: c.id, check: c.from.code } }
}

// --- watched identifiers ----------------------------------------------------------------------------------------------

let watches: Watch[] = [
  { id: 71, subject: { kind: 'imsi', value: many.key }, reason: wrote('Case C-1045: does it take a new number again?', 'پروندهٔ C-1045: آیا باز هم شمارهٔ تازه می‌گیرد؟'), by: ME, mine: true, since: shift(NEWEST, -6), until: shift(NEWEST, 54), lastChange: { day: shift(NEWEST, -1), what: 'number' }, changes: 2 },
  { id: 70, subject: { kind: 'imei', value: imeiOf(MODELS[2]!.tac, 'stolen') }, reason: wrote('The customer reported this phone stolen', 'مشترک از سرقت این گوشی خبر داده است'), by: ME, mine: true, since: shift(NEWEST, -12), until: shift(NEWEST, 48), lastChange: null, changes: 0 },
  { id: 68, subject: { kind: 'msisdn', value: '9121234004' }, reason: wrote('Complaint 2210', 'شکایت ۲۲۱۰'), by: REZA, mine: false, since: shift(NEWEST, -8), until: shift(NEWEST, 82), lastChange: null, changes: 0 },
]
on('GET /watches', ({ empty }) => ({ watches: empty ? [] : watches, most: 50, mostDays: 90 }))
on('POST /watches', ({ body }) => {
  const w: Watch = { id: Math.max(70, ...watches.map((x) => x.id)) + 1, subject: body.subject, reason: body.reason, by: ME, mine: true, since: ago(0).slice(0, 10), until: shift(ago(0).slice(0, 10), body.days), lastChange: null, changes: 0 }
  watches = [w, ...watches]
  return w
})
on('DELETE /watches/:id', ({ at }) => { watches = watches.filter((w) => w.id !== Number(at[0])) })

// --- what other pages say about cases -----------------------------------------------------------------------------------

hooks.confirmed = (value) => cases.some((c) => c.outcome === 'confirmed' && c.subjects.some((s) => s.value === value))
hooks.caseOf = (value) => cases.find((c) => c.outcome !== 'dismissed' && c.subjects.some((s) => s.value === value))?.id ?? null
hooks.hasCase = (value) => cases.some((c) => open(c) && c.subjects.some((s) => s.value === value))
hooks.defectCase = (check, day) => {
  const c = cases.find((x) => x.from.source === 'quality' && x.from.code === check && x.period && day >= x.period.from && (!x.period.to || day <= x.period.to))
  return c ? { caseId: c.id, status: c.status, outcome: c.outcome } : null
}
/** Most of the closed ones are older than the list above goes back. */
const PAST: Record<string, [number, number]> = { SharedImeiSims30: [3, 4], SharedImeiNumbers30: [1, 2], HighDeviceCount30: [1, 6], RapidDeviceChange7: [0, 9], Randomisation20: [0, 3] }
hooks.casesOf = (rule) => {
  const mine = cases.filter((c) => c.from.code === rule)
  const [yes, no] = PAST[rule] ?? [0, 0]
  const count = (outcome: string) => mine.filter((c) => c.outcome === outcome).length
  return { opened: mine.length + yes + no, confirmed: yes + count('confirmed'), dismissed: no + count('dismissed') }
}

// --- machine SIMs in phones (NF-03) -------------------------------------------------------------------------------------

const MACHINES = ['Huawei E5577', 'TP-Link MR600', 'D-Link DWM-222', 'ZTE MF286R', 'Quectel EC25', 'SIMCom SIM7600', 'Teltonika RUT240']
const PHONES = ['Samsung Galaxy A15', 'Samsung Galaxy A06', 'Xiaomi Redmi 13C', 'Xiaomi Redmi Note 13', 'Apple iPhone 13', 'Nokia 105', 'Xiaomi POCO X6 Pro']
const MOVED = 22_960
const machineRows = Array.from({ length: 200 }, (_, i) => {
  const key = `machine${i}`
  const days = i === 3 ? machineSim.days : 7 + Math.floor(chance(key) ** 2 * 280)
  return i === 3 ? machineSim : { imsi: imsiOf(key), machine: pick(MACHINES, `${key}m`), phone: pick(PHONES, `${key}p`), since: shift(NEWEST, -days), days }
}).sort((a, b) => a.days - b.days)
on('GET /planning/machine-sims', ({ empty }) => ({
  minimumDays: 7, seriesShare: 90, series: 255, sims: 1_684_300, moved: empty ? 0 : MOVED,
  months: ['06', '07', '08', '09', '10', '11'].map((m, i) => ({ month: `2026-${m}`, moved: empty ? 0 : [2_310, 2_480, 2_420, 2_690, 2_870, 2_740][i]! })),
  kinds: ([['modem', 1_481_000, 20_110], ['module', 119_700, 1_390], ['router', 83_600, 1_460]] as const).map(([kind, sims, moved]) => ({ kind, sims, moved: empty ? 0 : moved })),
  moves: empty ? [] : [{ from: 'TP-Link MR600', to: 'Samsung Galaxy A15', sims: 412 }, { from: 'Huawei E5577', to: 'Samsung Galaxy A06', sims: 388 }, { from: 'Huawei E5577', to: 'Xiaomi Redmi 13C', sims: 341 }, { from: 'ZTE MF286R', to: 'Apple iPhone 13', sims: 226 }],
}))
on('POST /planning/machine-sims/list', ({ body, empty }) => ({ ...page(empty ? [] : machineRows, body), total: empty ? 0 : MOVED, masked: false }))
rowsOf['machineSims'] = () => ({ rows: MOVED, identifiers: ['imsi'], subject: { source: 'machineSims' } })

// --- IMEI classes (NF-04) -----------------------------------------------------------------------------------------------

const LIMITS = [[6, 772_166], [10, 310_766], [20, 61_354], [30, 20_972], [50, 6_467], [100, 2_206], [200, 802]] as const
const UNKNOWN = 487_973
on('GET /risk/imei-classes', ({ query, empty }) => {
  const limit = Number(query.get('limit') ?? 50)
  const matched = empty ? 0 : LIMITS.find(([n]) => n === limit)![1]
  const count: Record<ImeiClass, number | null> = { unknownModel: empty ? 0 : UNKNOWN, shared: matched, stolen: null, registered: null, nothing: 82_066_166 - UNKNOWN - matched }
  return {
    asOf: NEWEST, limit, configured: 50, most: 10_000, limits: LIMITS.map(([n, imeis]) => ({ limit: n, imeis: empty ? 0 : imeis })), notHandsets: 5_190_770,
    classes: (['unknownModel', 'shared', 'stolen', 'registered', 'nothing'] as const).map((name) => ({ class: name, imeis: count[name] })),
  }
})
on('POST /risk/imei-classes/list', ({ body, empty }) => {
  const unknown = body.class === 'unknownModel'
  const limit = body.limit ?? 50
  const rows = Array.from({ length: 200 }, (_, i) => {
    const key = `class${i}`
    const m = i === 2 ? modelOf(classImei)! : pick(MODELS, key)
    return {
      imei: unknown ? imeiOf(`86${String(100_000 + Math.floor(chance(key) * 899_999))}`, key) : i === 2 ? classImei : imeiOf(m.tac, key), brand: unknown ? null : m.brand, model: unknown ? null : m.name, deviceType: unknown ? null : m.type,
      sims: unknown ? 1 + Math.floor(chance(key) ** 4 * 9) : i === 2 ? 612 : Math.round(limit + 1 + 4_100 * (1 - i / 200) ** 7), lastChange: shift(NEWEST, -Math.floor(chance(`${key}d`) * (unknown ? 200 : 6))),
    }
  }).sort((a, b) => b.sims - a.sims)
  const total = empty ? 0 : unknown ? UNKNOWN : LIMITS.find(([n]) => n === limit)![1]
  return { ...page(empty ? [] : rows, body), total, masked: false, asOf: NEWEST }
})
rowsOf['imeiClass'] = ({ class: name, limit }) => ({ rows: name === 'shared' ? LIMITS.find(([n]) => n === (limit ?? 50))![1] : UNKNOWN, identifiers: ['imei'], subject: { source: 'imeiClass', class: name } })

