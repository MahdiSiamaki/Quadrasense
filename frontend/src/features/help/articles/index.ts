import { shallowRef } from 'vue'
import type { IconName } from '@/design-system/Icon.vue'
import type { NavIconName } from '@/design-system/NavIcon.vue'
import type articles from './en.json'

/**
 * The Help Center's articles (roadmap W10, proposal 5A). Their words are in `en.json` and `fa.json`, keyed alike; what
 * this file holds is where each one belongs: its topic, the articles beside it and the page it explains.
 *
 * A topic is an article too, with the five parts every topic has. A smaller article - a term, a guide, a dashboard
 * widget - belongs to one topic and has the parts it needs.
 */
export type ArticleId = keyof typeof articles

/** The parts an article may have, in the order they are read. */
export const PARTS = ['what', 'read', 'use', 'how', 'example', 'limits', 'misread'] as const
export type PartId = (typeof PARTS)[number]
/** The five parts every topic has, in the roadmap's order. */
export const TOPIC_PARTS: readonly PartId[] = ['what', 'use', 'how', 'limits', 'misread']

/**
 * A paragraph, or a list, numbered steps, terms, a table or code. A paragraph may hold `**strong**`, `` `code` `` and
 * `[a name](/page)`: the name leads to its page only for a person who may open it. A step may be a [title, text] pair and a
 * term is always one; they are typed as JSON reads them, and `articles.spec.ts` holds every pair to two.
 */
export type Block =
  | string
  | { list: string[] }
  | { steps: Array<string | string[]> }
  | { terms: string[][] }
  | { table: { head: string[]; rows: string[][] } }
  | { code: string }

export interface Section {
  id: string
  title: string
  blocks: Block[]
}

export interface Article {
  title: string
  short: string
  /** The standard parts, each under its standard heading. */
  parts?: Partial<Record<PartId, string | Block[]>>
  /** A guide's own sections, under headings of their own, for an article that keeps a guide's words (W10, item 4). */
  sections?: Section[]
}

export type TopicId =
  | 'counting' | 'dashboards' | 'devices' | 'explorer' | 'planning' | 'reports' | 'risk' | 'cases'
  | 'imports' | 'quality' | 'monitoring' | 'api' | 'account' | 'administration'

export interface Topic {
  id: TopicId
  nav?: NavIconName
  icon?: IconName
}

/** The fourteen topics, in the sidebar's order, with what crosses every module first. */
export const TOPICS: readonly Topic[] = [
  { id: 'counting', icon: 'book' },
  { id: 'dashboards', nav: 'dashboard' },
  { id: 'devices', nav: 'devices' },
  { id: 'explorer', nav: 'explorer' },
  { id: 'planning', nav: 'planning' },
  { id: 'reports', nav: 'reports' },
  { id: 'risk', nav: 'risk' },
  { id: 'cases', nav: 'cases' },
  { id: 'imports', nav: 'imports' },
  { id: 'quality', nav: 'quality' },
  { id: 'monitoring', nav: 'monitoring' },
  { id: 'api', icon: 'code' },
  { id: 'account', nav: 'profile' },
  { id: 'administration', nav: 'settings' },
]

export interface Place {
  topic: TopicId
  /** Articles to read next. */
  related?: ArticleId[]
  /** The page the article explains; a link to it shows only to people who may open it. */
  page?: string
}

/** Every dashboard widget type, each with an article of its own under Dashboards. */
export const WIDGET_TYPES = [
  'metric.kpi', 'metric.kpiSummary', 'population.trend',
  'device.top', 'device.distribution', 'device.classMix', 'device.capabilities', 'device.newModels', 'device.modelArrivals',
  'change.whatChanged', 'change.daily', 'change.simHandset', 'change.vendorMovement', 'change.periodComparison',
  'risk.status', 'risk.overview', 'risk.distribution', 'risk.deviceTypes', 'risk.simChangeEvidence', 'risk.evidenceQuality',
  'risk.list',
  'quality.enrichment', 'quality.feedTrend', 'quality.flaggedDays', 'quality.signals',
  'ops.freshness', 'ops.recentImports', 'ops.importStatus', 'ops.workerHealth', 'ops.blockages', 'ops.tacVersion',
  'tools.explorerAggregate', 'tools.quickLookup', 'tools.modelNetworkAge', 'tools.text',
  'planning.classes', 'planning.iot', 'planning.lifecycle', 'planning.brands',
] as const
export type WidgetType = (typeof WIDGET_TYPES)[number]

/** A widget type's article: `change.simHandset` is `change-sim-handset`. */
export function widgetArticle(type: string): ArticleId {
  return type.replace('.', '-').replace(/[A-Z]/g, (letter) => '-' + letter.toLowerCase()) as ArticleId
}

const topics: Record<TopicId, Place> = {
  counting: { topic: 'counting', related: ['binding', 'freshness', 'reading-the-numbers'] },
  dashboards: { topic: 'dashboards', page: '/', related: ['binding', 'freshness'] },
  devices: { topic: 'devices', page: '/devices', related: ['binding'] },
  explorer: { topic: 'explorer', page: '/explorer', related: ['binding'] },
  planning: { topic: 'planning', page: '/planning', related: ['binding'] },
  reports: { topic: 'reports', page: '/reports', related: ['dashboards', 'reading-the-numbers'] },
  risk: { topic: 'risk', page: '/risk', related: ['levels', 'threshold'] },
  cases: { topic: 'cases', page: '/cases', related: ['levels', 'quality'] },
  imports: { topic: 'imports', page: '/imports', related: ['importing-files', 'quality'] },
  quality: { topic: 'quality', page: '/quality', related: ['binding', 'imports'] },
  monitoring: { topic: 'monitoring', page: '/monitoring', related: ['logs', 'look-ups'] },
  api: { topic: 'api', page: '/help/api-reference', related: ['connecting-a-system'] },
  account: { topic: 'account', page: '/profile', related: [] },
  administration: { topic: 'administration', page: '/settings/users', related: ['account', 'access-review'] },
}

/** What a card's own article leads on to, where there is something to lead to. */
const next: Partial<Record<WidgetType, ArticleId[]>> = {
  'planning.classes': ['planning', 'two-imeis'], 'planning.iot': ['planning'],
  'planning.lifecycle': ['planning', 'two-imeis'], 'planning.brands': ['planning', 'planning-lifecycle'],
}
const widgets = Object.fromEntries(WIDGET_TYPES.map((type) =>
  [widgetArticle(type), { topic: 'dashboards', page: '/', ...(next[type] ? { related: next[type] } : {}) } as Place]))

export const links: Record<ArticleId, Place> = {
  ...topics,
  binding: { topic: 'counting', related: ['counting', 'reading-the-numbers'] },
  freshness: { topic: 'counting', related: ['imports', 'quality'] },
  'reading-the-numbers': { topic: 'counting', related: ['binding', 'two-imeis'] },
  'two-imeis': { topic: 'counting', page: '/explorer', related: ['reading-the-numbers', 'explorer', 'planning'] },
  'search-anywhere': { topic: 'explorer', related: ['explorer'] },
  levels: { topic: 'risk', page: '/risk', related: ['risk', 'threshold'] },
  threshold: { topic: 'risk', page: '/risk', related: ['risk', 'levels'] },
  'importing-files': { topic: 'imports', page: '/imports', related: ['imports'] },
  logs: { topic: 'monitoring', page: '/monitoring/events', related: ['monitoring'] },
  'look-ups': { topic: 'monitoring', page: '/monitoring/lookups', related: ['monitoring', 'identifier-exports'] },
  'connecting-a-system': { topic: 'api', page: '/help/api-reference', related: ['api'] },
  campaigns: { topic: 'planning', page: '/planning?tab=campaigns', related: ['identifier-exports', 'planning'] },
  'access-review': { topic: 'administration', page: '/settings/access-review', related: ['administration', 'look-ups'] },
  'identifier-exports': { topic: 'administration', page: '/settings/identifier-exports', related: ['explorer', 'risk', 'planning'] },
  ...widgets,
} as Record<ArticleId, Place>

/** A topic's own articles, the topic first. */
export function articlesOf(topic: TopicId): ArticleId[] {
  return (Object.keys(links) as ArticleId[]).filter((id) => links[id].topic === topic && id !== topic)
}

export const isArticle = (id: unknown): id is ArticleId => typeof id === 'string' && Object.hasOwn(links, id)

/** The article open in the side panel, the part it opened at, and the control that opened it. */
export const reading = shallowRef<{ id: ArticleId; part?: string; trigger: HTMLElement } | null>(null)

export function closeArticle(restore = true) {
  const button = reading.value?.trigger
  reading.value = null
  if (restore && button?.isConnected) button.focus({ preventScroll: true })
}
