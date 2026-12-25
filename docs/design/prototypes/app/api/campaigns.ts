/** What a campaign changed (NF-11), the numbers no campaign may call, and the lists by age and of IoT devices (IM-15). */
import type { Campaign, CampaignMeasure, CampaignResult, DoNotContactLot } from '@/api/campaigns'
import { chance, NEWEST, shift } from './days'
import { ME, NIMA, on, Refusal, REZA, wrote } from './server'

type Subject = Campaign['subject']
const list = (view: Subject['view'], planningClass: string, filter: Partial<Subject['filter']> = {}, asOfDate = NEWEST, asOfSequence = 298): Subject =>
  ({ source: 'campaign', view, class: planningClass, reason: null, filter: { vendor: null, model: null, deviceType: null, ...filter }, asOfSequence, asOfDate })

/** Two shares beside each other, by the ordinary arithmetic: the range that holds the difference 95 times out of 100. */
function compare(measure: CampaignMeasure, contacted: number, held: number, of: number, against: number): CampaignResult {
  const [p, q] = [contacted / 100, held / 100]
  const error = Math.sqrt((p * (1 - p)) / of + (q * (1 - q)) / against) * 100
  const difference = contacted - held
  const [low, high] = [difference - 1.96 * error, difference + 1.96 * error]
  const verdict = low > 0 ? 'more' : high < 0 ? 'less' : 2.8 * error > 2 ? 'few' : 'none'
  return { measure, contacted, held, difference, low, high, verdict }
}

/** measure: share of the contacted, share of the held back. The first is what the campaign was for. */
type Seen = [CampaignMeasure, number, number][]
function campaign(id: number, purpose: string, subject: Subject, startedAt: string, rows: number, leftOut: number, people: [string, string], seen: Record<number, Seen>, holds = true): Campaign {
  const heldBack = holds ? Math.round((rows - leftOut) / 10) : 0
  const contacted = rows - leftOut - heldBack
  return {
    id, subject, purpose, requestedBy: people[0], approvedBy: people[1], startedAt, contacted, heldBack, leftOut,
    least: heldBack ? 2.8 * Math.sqrt(0.08 * 0.92 * (1 / heldBack + 1 / contacted)) * 100 : null,
    looks: holds ? [30, 90].map((days) => {
      const day = shift(startedAt, days)
      return { days, day, results: day <= NEWEST && seen[days] ? seen[days].map(([measure, a, b]) => compare(measure, a, b, contacted, heldBack)) : null }
    }) : [],
  }
}
const campaigns: Campaign[] = [
  campaign(81, wrote('A second SIM for people with a free slot', 'سیم‌کارت دوم برای دارندگان جایگاه خالی'), list('slots', 'one-slot', { vendor: 'Samsung' }), '2026-11-18', 20_300, 118, [ME, REZA], {}),
  campaign(79, wrote('Offer an eSIM to people whose phone takes one', 'پیشنهاد eSIM به دارندگان گوشی سازگار'), list('esim', 'capable', {}, '2026-10-20', 260), '2026-10-24', 41_000, 240, [ME, REZA], {
    30: [['sim', 5.1, 4.7], ['newer', 3.2, 3.3]],
  }),
  campaign(76, wrote('Call the owners of modems without LTE', 'تماس با صاحبان مودم‌های بدون LTE'), list('iot', 'iot-old', { deviceType: 'Modem' }, '2026-09-28', 238), '2026-10-01', 2_580, 14, [NIMA, REZA], {
    30: [['lte', 4.4, 2.7], ['changed', 6.0, 5.1]],
  }),
  campaign(71, wrote('The 2G and 3G migration campaign, first pilot', 'نخستین آزمون کمپین مهاجرت از 2G و 3G'), list('sunset', 'exposed', { vendor: 'HMD' }, '2026-08-20', 200), '2026-08-22', 48_600, 0, [NIMA, REZA], {
    30: [['lte', 9.8, 6.9], ['changed', 11.6, 8.8], ['sim', 2.9, 3.0]], 90: [['lte', 18.4, 12.6], ['changed', 21.3, 15.4], ['sim', 7.4, 7.1]],
  }),
  campaign(62, wrote('Trade in an old phone', 'تعویض گوشی قدیمی'), list('age', 'model-2017', {}, '2026-07-01', 152), '2026-07-07', 12_400, 0, [ME, NIMA], {}, false),
]
on('GET /campaigns', ({ empty }) => (empty ? [] : campaigns))

// --- do not contact --------------------------------------------------------------------------------------------------

let lots: DoNotContactLot[] = [
  { id: 4, day: '2026-11-24', count: 118, why: wrote('Asked customer care not to be called', 'از امور مشترکین خواسته‌اند تماس گرفته نشود'), by: ME },
  { id: 3, day: '2026-10-19', count: 640, why: wrote('Numbers of the emergency services', 'شماره‌های خدمات اضطراری'), by: NIMA },
  { id: 2, day: '2026-09-02', count: 412, why: wrote('Asked customer care not to be called', 'از امور مشترکین خواسته‌اند تماس گرفته نشود'), by: ME },
]
const added = new Map<string, DoNotContactLot>([['9121234003', lots[2]!]])
const all = () => ({ total: lots.reduce((sum, l) => sum + l.count, 0), lots })
on('GET /campaigns/do-not-contact', ({ empty }) => (empty ? { total: 0, lots: [] } : all()))
on('POST /campaigns/do-not-contact', ({ body }) => {
  const lot: DoNotContactLot = { id: lots[0]!.id + 1, day: new Date().toISOString().slice(0, 10), count: body.numbers.length, why: body.why, by: ME }
  lots = [lot, ...lots]
  for (const number of body.numbers) added.set(number, lot)
  return all()
})
on('POST /campaigns/do-not-contact/check', ({ body }) => {
  const lot = added.get(body.number)
  return lot ? { on: true, since: lot.day, why: lot.why } : { on: false, since: null, why: null }
})
on('POST /campaigns/do-not-contact/remove', ({ body }) => {
  const lot = added.get(body.number)
  if (!lot) return new Refusal(404, wrote('This number is not on the list.', 'این شماره در فهرست نیست.'))
  added.delete(body.number)
  lots = lots.map((l) => (l.id === lot.id ? { ...l, count: l.count - 1 } : l))
})
/** How many numbers of a list are on it: about one in 170, the same for the same list. */
export const onList = (rows: number, words: string) => Math.min(all().total, Math.round((rows / 170) * (0.8 + chance(words) * 0.4)))

on('GET /campaigns/:id', ({ at }) => campaigns.find((c) => c.id === Number(at[0])) ?? new Refusal(404, wrote('This campaign is not in the prototype.', 'این کمپین در نمونه نیست.')))
