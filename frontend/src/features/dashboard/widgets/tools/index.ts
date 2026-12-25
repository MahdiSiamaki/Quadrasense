/**
 * Analyst Tools: a shared aggregate Explorer question, a lookup box, and one model's network age.
 * None of them stores an identifier: the Explorer query cannot name one, and what is typed into the
 * lookup box is never saved.
 */
import { defineWidget } from '@/features/dashboard/types/widget'
import type { ExplorerAggregateConfig, ModelNetworkAgeConfig, QuickLookupConfig, TextConfig } from './config'
import ExplorerAggregateWidget from './ExplorerAggregateWidget.vue'
import ExplorerQuerySettings from './ExplorerQuerySettings.vue'
import ModelNetworkAgeWidget from './ModelNetworkAgeWidget.vue'
import QuickLookupWidget from './QuickLookupWidget.vue'
import TextWidget from './TextWidget.vue'

export const definitions = [
  defineWidget<ExplorerAggregateConfig>({
    type: 'tools.explorerAggregate',
    growth: 'list',
    tags: ['explorer', 'query', 'count', 'group by', 'aggregate', 'custom', 'ad hoc'],
    aliases: ['custom query', 'query builder', 'saved question', 'count by'],
    icon: 'query',
    unit: 'questionsOwnMeasuresExact',
    source: 'POST /api/v1/explorer/query (audited, budgeted)',
    timeScope: 'currentBindingsOrEvent',
    caveats: [
      'runsOnlyWhenYou',
      'countsNumbersSimsAnd',
    ],
    component: ExplorerAggregateWidget,
    settings: ExplorerQuerySettings,
    customFields: ['query'],
    fields: {
      lastDays: {
        label: 'lastDaysOfData',
        section: 'data',
        help: 'forEventLogCounted',
      },
      rows: { label: 'groupsToShow', section: 'display', visual: true },
      display: { label: 'showAs', section: 'display', options: { table: 'table', bar: 'barChartOneGroup' }, visual: true },
    },
    exports: { csv: false, image: false },
    ignoreSavedHeight: true,
  }),

  defineWidget<QuickLookupConfig>({
    type: 'tools.quickLookup',
    growth: 'figures',
    tags: ['lookup', 'search', 'msisdn', 'imsi', 'imei', 'tac', 'launcher'],
    aliases: ['search box', 'find subscriber', 'find SIM', 'find device'],
    icon: 'search',
    unit: 'noneLauncher',
    source: 'Opens the lookup page; the lookup is that page’s own audited request.',
    timeScope: 'none',
    caveats: ['whatIsTypedIs', 'needsTargetLookupsPermission'],
    component: QuickLookupWidget,
    fields: {
      target: {
        label: 'opens',
        section: 'general',
        options: {
          msisdn: 'subscriberLookupNumber',
          imsi: 'imsiSearch',
          relationships: 'relationshipExplorer',
          tac: 'deviceTac',
        },
      },
    },
    exports: { csv: false, image: false },
  }),

  defineWidget<ModelNetworkAgeConfig>({
    type: 'tools.modelNetworkAge',
    growth: 'figures',
    tags: ['network age', 'model', 'tac', 'first seen', 'device'],
    aliases: ['model age', 'when did this model arrive', 'first seen'],
    icon: 'device',
    unit: 'daysSinceFirstSeen',
    source: 'GET /api/v1/devices/{tac}/network-age',
    timeScope: 'asOfLatestDaily',
    caveats: ['notAgeOfAny', 'lowerBoundForModel'],
    component: ModelNetworkAgeWidget,
    fields: {
      tac: { label: 'tac', section: 'data', help: 'n8DigitModelCode' },
      showDetail: { label: 'nameModel', section: 'display', visual: true },
    },
    exports: { csv: true, image: true },
  }),

  defineWidget<TextConfig>({
    type: 'tools.text',
    growth: 'figures',
    tags: ['text', 'note', 'explanation', 'link', 'words', 'guide'],
    aliases: ['note', 'description', 'instructions', 'heading'],
    icon: 'list',
    unit: 'noneText',
    source: 'Nothing is read: the words are part of the dashboard.',
    timeScope: 'none',
    caveats: ['textLinksInside'],
    component: TextWidget,
    fields: { text: { label: 'text', section: 'data', help: 'textMarks', rows: 9 } },
    exports: { csv: false, image: true },
  }),
]
