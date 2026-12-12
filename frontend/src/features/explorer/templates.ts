import { i18n } from '@/i18n'
import type { ExplorerQueryRequest } from '@/api/explorer'
import { daysBefore } from './model'

/*
  Ready-made questions. Each one is only a query the builder could compose by hand: choosing a
  template fills the builder and runs it, so what it asked is visible and can be changed.

  The defaults are measured, not guessed. With them, every template plans within the budget on
  the real data - asserted by ExplorerRealDataPlanTests.Every_template_plans_within_the_budget_
  with_its_defaults, which repeats these shapes; change one here, change it there. Estimated rows
  on 2026-09-30, for identifiers sampled from the data (so they move a little between runs):

    number history, 90 days             1.3M   Light
    SIM history, 90 days            0.9-1.2M   Light
    handset history, 90 days                   needs the event log's IMEI index; without it 648M, refused
    SIMs on many handsets, 1 day       11.4M   Moderate - ran in 2.4-5.5 s
    handsets of a model (Galaxy A01)    7.4M   Moderate
    numbers with many SIMs, prefix  0.16-0.23M Light
    unknown TAC, number prefix      0.4-0.5M   Light
    one number, SIM or handset      0.1-0.5M   Light (the look-up templates)
*/

export type TemplateCategory = 'Look up' | 'History' | 'Observations' | 'Data quality'

export interface TemplateParam {
  key: string
  label: string
  kind: 'msisdn' | 'imsi' | 'imei' | 'prefix' | 'text' | 'date' | 'count'
  placeholder?: string
  help?: string
}

export interface TemplateContext {
  /** The latest day in the event log, yyyy-MM-dd. */
  dataThrough: string
}

export interface ExplorerTemplate {
  id: string
  category: TemplateCategory
  title: string
  description: string
  /** Shown beside the results: what the answer is not. */
  caution?: string
  params: TemplateParam[]
  defaults: (ctx: TemplateContext) => Record<string, string>
  build: (values: Record<string, string>, ctx: TemplateContext) => ExplorerQueryRequest
}

const eq = (field: string, value: string) => ({ field, operator: 'Equals' as const, values: [value] })
const between = (field: string, from: string, to: string) => ({
  field,
  operator: 'Between' as const,
  values: [from, to],
})
const and = (...children: object[]) => ({ logic: 'And' as const, children })

const NOT_A_DEVICE = () =>
  i18n.global.t('screens.explorer.anIMEIIdentifiesOneRadioNotOne')

const ACTIVE_MEANS = () =>
  i18n.global.t('screens.explorer.activeMeansTheFeedHasNotYet2')

const history = (field: 'msisdn' | 'imsi' | 'imei', columns: string[]) =>
  (v: Record<string, string>): ExplorerQueryRequest => ({
    dataset: 'Events',
    where: and(eq(field, v['id'] ?? ''), between('date', v['from'] ?? '', v['to'] ?? '')),
    columns,
    sort: [{ field: 'date', descending: true }],
    pageSize: 100,
  })

export const TEMPLATES: ExplorerTemplate[] = [
  {
    id: 'number-bindings',
    category: 'Look up',
    get title() { return i18n.global.t('screens.explorer.simsAndHandsetsOfANumber') },
    get description() { return i18n.global.t('screens.explorer.everySIMAndHandsetAPhoneNumber') },
    get caution() { return ACTIVE_MEANS() },
    params: [{ key: 'id', get label() { return i18n.global.t('screens.explorer.phoneNumber') }, kind: 'msisdn', placeholder: '0912 345 6789' }],
    defaults: () => ({ id: '' }),
    build: (v) => ({
      dataset: 'Bindings',
      where: and(eq('msisdn', v['id'] ?? '')),
      columns: ['imsi', 'imei', 'brand', 'model', 'active', 'lastChangeDate'],
      sort: [{ field: 'lastChangeDate', descending: true }],
    }),
  },
  {
    id: 'sim-bindings',
    category: 'Look up',
    get title() { return i18n.global.t('screens.explorer.numbersAndHandsetsOfASIM') },
    get description() { return i18n.global.t('screens.explorer.everyNumberAndHandsetASIMHas') },
    get caution() { return ACTIVE_MEANS() },
    params: [{ key: 'id', get label() { return i18n.global.t('dashboard.cards.risk.list.kind.imsi') }, kind: 'imsi', placeholder: '432 11 …' }],
    defaults: () => ({ id: '' }),
    build: (v) => ({
      dataset: 'Bindings',
      where: and(eq('imsi', v['id'] ?? '')),
      columns: ['msisdn', 'imei', 'brand', 'model', 'active', 'lastChangeDate'],
      sort: [{ field: 'lastChangeDate', descending: true }],
    }),
  },
  {
    id: 'handset-bindings',
    category: 'Look up',
    get title() { return i18n.global.t('screens.explorer.numbersAndSIMsOfAHandset') },
    get description() { return i18n.global.t('screens.explorer.everyNumberAndSIMSeenWithOne') },
    get caution() { return NOT_A_DEVICE() },
    params: [{ key: 'id', get label() { return i18n.global.t('screens.explorer.handsetIMEI14Digits') }, kind: 'imei' }],
    defaults: () => ({ id: '' }),
    build: (v) => ({
      dataset: 'Bindings',
      where: and(eq('imei', v['id'] ?? '')),
      columns: ['msisdn', 'imsi', 'model', 'active', 'lastChangeDate'],
      sort: [{ field: 'lastChangeDate', descending: true }],
    }),
  },
  {
    id: 'number-counts',
    category: 'Look up',
    get title() { return i18n.global.t('screens.explorer.howManySIMsAndHandsetsANumber') },
    get description() { return i18n.global.t('screens.explorer.oneRowOfCountsEverAndStill') },
    get caution() { return NOT_A_DEVICE() },
    params: [{ key: 'id', get label() { return i18n.global.t('screens.explorer.phoneNumber') }, kind: 'msisdn', placeholder: '0912 345 6789' }],
    defaults: () => ({ id: '' }),
    build: (v) => ({
      dataset: 'Bindings',
      where: and(eq('msisdn', v['id'] ?? '')),
      measures: [
        { name: 'bindings', aggregate: 'Count' },
        { name: 'active_bindings', aggregate: 'Count', activeOnly: true },
        { name: 'sims', aggregate: 'CountDistinct', field: 'imsi' },
        { name: 'handsets', aggregate: 'CountDistinct', field: 'imei' },
        { name: 'last_change', aggregate: 'Max', field: 'lastChangeDate' },
      ],
    }),
  },
  {
    id: 'number-history',
    category: 'History',
    get title() { return i18n.global.t('screens.explorer.historyOfANumber') },
    get description() { return i18n.global.t('screens.explorer.eachDayTheFeedAddedOrRemoved') },
    params: [
      { key: 'id', get label() { return i18n.global.t('screens.explorer.phoneNumber') }, kind: 'msisdn', placeholder: '0912 345 6789' },
      { key: 'from', get label() { return i18n.global.t('screens.users.from') }, kind: 'date' },
      { key: 'to', get label() { return i18n.global.t('screens.devices.to') }, kind: 'date' },
    ],
    defaults: (ctx) => ({ id: '', from: daysBefore(ctx.dataThrough, 89), to: ctx.dataThrough }),
    build: history('msisdn', ['date', 'change', 'imsi', 'imei', 'model']),
  },
  {
    id: 'sim-history',
    category: 'History',
    get title() { return i18n.global.t('screens.explorer.historyOfASIM') },
    get description() { return i18n.global.t('screens.explorer.eachDayTheFeedAddedOrRemoved2') },
    params: [
      { key: 'id', get label() { return i18n.global.t('dashboard.cards.risk.list.kind.imsi') }, kind: 'imsi' },
      { key: 'from', get label() { return i18n.global.t('screens.users.from') }, kind: 'date' },
      { key: 'to', get label() { return i18n.global.t('screens.devices.to') }, kind: 'date' },
    ],
    defaults: (ctx) => ({ id: '', from: daysBefore(ctx.dataThrough, 89), to: ctx.dataThrough }),
    build: history('imsi', ['date', 'change', 'msisdn', 'imei', 'model']),
  },
  {
    id: 'handset-history',
    category: 'History',
    get title() { return i18n.global.t('screens.explorer.historyOfAHandset') },
    get description() { return i18n.global.t('screens.explorer.eachDayTheFeedAddedOrRemoved3') },
    get caution() { return NOT_A_DEVICE() },
    params: [
      { key: 'id', get label() { return i18n.global.t('screens.explorer.handsetIMEI14Digits') }, kind: 'imei' },
      { key: 'from', get label() { return i18n.global.t('screens.users.from') }, kind: 'date' },
      { key: 'to', get label() { return i18n.global.t('screens.devices.to') }, kind: 'date' },
    ],
    defaults: (ctx) => ({ id: '', from: daysBefore(ctx.dataThrough, 89), to: ctx.dataThrough }),
    build: history('imei', ['date', 'change', 'msisdn', 'imsi']),
  },
  {
    id: 'sims-many-handsets',
    category: 'Observations',
    get title() { return i18n.global.t('screens.explorer.simsSeenWithManyHandsetsInOne') },
    get description() { return i18n.global.t('screens.explorer.simsWhoseBindingsOnOneDayOf') },
    get caution() { return i18n.global.t('screens.explorer.anObservationNotAFindingASIM') },
    params: [
      { key: 'day', get label() { return i18n.global.t('dashboard.widget.options.day') }, kind: 'date' },
      { key: 'n', get label() { return i18n.global.t('screens.explorer.moreThanHandsets') }, kind: 'count' },
    ],
    defaults: (ctx) => ({ day: ctx.dataThrough, n: '5' }),
    build: (v) => ({
      dataset: 'Events',
      where: and(between('date', v['day'] ?? '', v['day'] ?? '')),
      groupBy: ['imsi'],
      measures: [{ name: 'handsets', aggregate: 'CountDistinct', field: 'imei' }],
      having: { field: 'handsets', operator: 'GreaterThan', values: [v['n'] ?? '5'] },
      sort: [{ field: 'handsets', descending: true }],
    }),
  },
  {
    id: 'model-handsets-many-sims',
    category: 'Observations',
    get title() { return i18n.global.t('screens.explorer.handsetsOfAModelWithManySIMs') },
    get description() { return i18n.global.t('screens.explorer.imeisOfOneModelThatHaveBeen') },
    get caution() { return i18n.global.t('screens.explorer.shopsRepairBenchesAndSharedPhonesAll', { v0: NOT_A_DEVICE() }) },
    params: [
      { key: 'model', get label() { return i18n.global.t('screens.explorer.modelGSMAMarketingName') }, kind: 'text', get placeholder() { return i18n.global.t('screens.explorer.galaxyA01') } },
      { key: 'n', get label() { return i18n.global.t('screens.explorer.moreThanSIMs') }, kind: 'count' },
    ],
    defaults: () => ({ model: '', n: '10' }),
    build: (v) => ({
      dataset: 'Bindings',
      where: and(eq('model', v['model'] ?? '')),
      groupBy: ['imei'],
      measures: [
        { name: 'sims', aggregate: 'CountDistinct', field: 'imsi' },
        { name: 'numbers', aggregate: 'CountDistinct', field: 'msisdn' },
      ],
      having: { field: 'sims', operator: 'GreaterThan', values: [v['n'] ?? '10'] },
      sort: [{ field: 'sims', descending: true }],
    }),
  },
  {
    id: 'numbers-many-sims',
    category: 'Observations',
    get title() { return i18n.global.t('screens.explorer.numbersWithManySIMsByNumberPrefix') },
    get description() { return i18n.global.t('screens.explorer.numbersInARangeThatHaveBeen') },
    get caution() { return i18n.global.t('screens.explorer.aSIMReplacementIsOrdinarySeveralIn') },
    params: [
      { key: 'prefix', get label() { return i18n.global.t('screens.explorer.numberPrefixAtLeast6Digits') }, kind: 'prefix', placeholder: '912345' },
      { key: 'n', get label() { return i18n.global.t('screens.explorer.moreThanSIMs') }, kind: 'count' },
    ],
    defaults: () => ({ prefix: '', n: '3' }),
    build: (v) => ({
      dataset: 'Bindings',
      where: and({ field: 'msisdn', operator: 'StartsWith', values: [v['prefix'] ?? ''] }),
      groupBy: ['msisdn'],
      measures: [
        { name: 'sims', aggregate: 'CountDistinct', field: 'imsi' },
        { name: 'active_sims', aggregate: 'CountDistinct', field: 'imsi', activeOnly: true },
      ],
      having: { field: 'sims', operator: 'GreaterThan', values: [v['n'] ?? '3'] },
      sort: [{ field: 'sims', descending: true }],
    }),
  },
  {
    id: 'unknown-tac',
    category: 'Data quality',
    get title() { return i18n.global.t('screens.explorer.handsetsGSMADoesNotKnowByNumber') },
    get description() { return i18n.global.t('screens.explorer.bindingsWhoseIMEIStartsWithATAC') },
    get caution() { return i18n.global.t('screens.explorer.aDataQualityQuestionNotARisk') },
    params: [{ key: 'prefix', get label() { return i18n.global.t('screens.explorer.numberPrefixAtLeast6Digits') }, kind: 'prefix', placeholder: '912345' }],
    defaults: () => ({ prefix: '' }),
    build: (v) => ({
      dataset: 'Bindings',
      where: and(
        { field: 'msisdn', operator: 'StartsWith', values: [v['prefix'] ?? ''] },
        { field: 'model', operator: 'IsNull', values: [] },
      ),
      columns: ['msisdn', 'imei', 'tac', 'active', 'lastChangeDate'],
    }),
  },
]
