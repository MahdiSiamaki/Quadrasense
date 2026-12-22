/**
 * Risk & Investigation: the risk signals' state, counts, evidence and - on request - who they list.
 * Everything but the list is counts and names nobody; the list runs only on Run and is audited.
 */
import { RULE_TITLES } from '@/api/risk'
import { defineWidget } from '@/features/dashboard/types/widget'
import type {
  EvidenceQualityConfig,
  RiskDeviceTypesConfig,
  RiskDistributionConfig,
  RiskListConfig,
  RiskOverviewConfig,
  RiskStatusConfig,
  SimChangeEvidenceConfig,
} from './config'
import EvidenceQualityWidget from './EvidenceQualityWidget.vue'
import RiskDeviceTypesWidget from './RiskDeviceTypesWidget.vue'
import RiskDistributionWidget from './RiskDistributionWidget.vue'
import RiskListWidget from './RiskListWidget.vue'
import RiskOverviewWidget from './RiskOverviewWidget.vue'
import RiskStatusWidget from './RiskStatusWidget.vue'
import SimChangeEvidenceWidget from './SimChangeEvidenceWidget.vue'

/** A rule by its title, from the Risk area's own words; offered in the contract's order, which lists the rules each type takes. */
const RULE_OPTIONS = (rule: string) => RULE_TITLES[rule] ?? rule

const AS_OF = 'publishedRiskRunEach'
const OBSERVED = 'observedNotProvenLevel'
const NAMES_NOBODY = 'countsOnlyNamesNobody'

export const definitions = [
  defineWidget<RiskStatusConfig>({
    type: 'risk.status',
    growth: 'list',
    tags: ['risk', 'status', 'rules', 'thresholds', 'stale', 'as of'],
    aliases: ['risk rules', 'rule set', 'risk freshness'],
    icon: 'shield',
    unit: 'statesAndRuleSettings',
    source: 'GET /api/v1/risk/status',
    timeScope: AS_OF,
    caveats: [OBSERVED],
    component: RiskStatusWidget,
    fields: {
      showRules: { label: 'listRulesWithTheir', section: 'display', visual: true },
    },
    exports: { csv: true, image: true },
  }),

  defineWidget<RiskOverviewConfig>({
    type: 'risk.overview',
    growth: 'list',
    tags: ['risk', 'overview', 'counts', 'signals', 'listed', 'levels'],
    aliases: ['risk signals', 'risk summary', 'how many flagged'],
    icon: 'shield',
    unit: 'entitiesListedImeisSims',
    source: 'GET /api/v1/risk/overview',
    timeScope: AS_OF,
    caveats: [NAMES_NOBODY, OBSERVED],
    component: RiskOverviewWidget,
    fields: {
      rules: { label: 'rules', section: 'data', options: RULE_OPTIONS },
      display: { label: 'showAs', section: 'display', options: { table: 'tableWithLevels', bar: 'barChart' }, visual: true },
    },
    exports: { csv: true, image: true },
    ignoreSavedHeight: true,
  }),

  defineWidget<RiskDistributionConfig>({
    type: 'risk.distribution',
    growth: 'chart',
    tags: ['risk', 'distribution', 'threshold', 'histogram', 'calibration'],
    aliases: ['where the threshold sits', 'risk histogram'],
    icon: 'bar',
    unit: 'entitiesLogScaleBy',
    source: 'GET /api/v1/risk/distribution',
    timeScope: AS_OF,
    caveats: [NAMES_NOBODY, 'valuesUnderRulesStorage'],
    component: RiskDistributionWidget,
    fields: {
      rule: { label: 'rule', section: 'data', options: RULE_OPTIONS },
      values: {
        label: 'counts',
        section: 'display',
        options: { both: 'cleanAndBeforeScreens', clean: 'cleanOnly', raw: 'beforeScreensOnly' },
        visual: true,
      },
      showThreshold: { label: 'shadeListedRange', section: 'display', visual: true },
    },
    exports: { csv: true, image: true },
  }),

  defineWidget<RiskDeviceTypesConfig>({
    type: 'risk.deviceTypes',
    growth: 'list',
    tags: ['risk', 'device type', 'breakdown', 'iot', 'modem'],
    aliases: ['flagged device types', 'what is listed'],
    icon: 'table',
    unit: 'imeisOrSimsListed',
    source: 'GET /api/v1/risk/device-types',
    timeScope: AS_OF,
    caveats: [NAMES_NOBODY, 'forSimRulesType'],
    component: RiskDeviceTypesWidget,
    fields: {
      rule: { label: 'rule', section: 'data', options: RULE_OPTIONS },
      limit: { label: 'howManyTypes', section: 'data' },
      display: { label: 'showAs', section: 'display', options: { table: 'table', bar: 'barChart' }, visual: true },
    },
    exports: { csv: true, image: true },
    ignoreSavedHeight: true,
  }),

  defineWidget<SimChangeEvidenceConfig>({
    type: 'risk.simChangeEvidence',
    byDay: true,
    growth: 'chart',
    tags: ['risk', 'sim change', 'evidence', 'set aside', 'feed defects', 'daily'],
    aliases: ['SIM swap evidence', 'counted vs set aside'],
    icon: 'trend',
    unit: 'numbersMsisdnsWhoseSim',
    source: 'GET /api/v1/risk/daily',
    timeScope: 'everyDayInDashboards',
    caveats: [NAMES_NOBODY, 'setAsideFeedListed'],
    component: SimChangeEvidenceWidget,
    fields: {
      series: { label: 'series', section: 'data', options: { changes: 'simChanges', setAside: 'setAsideAsFeed' } },
      showFlagged: { label: 'shadeDaysFeedQuality', section: 'display', visual: true },
    },
    exports: { csv: true, image: true },
  }),

  defineWidget<EvidenceQualityConfig>({
    type: 'risk.evidenceQuality',
    growth: 'list',
    tags: ['risk', 'evidence', 'data quality', 'feed defects', 'capped', 'clean'],
    aliases: ['clean evidence', 'set aside share', 'held at anomaly'],
    icon: 'quality',
    unit: 'entitiesImeisSimsOr',
    source: 'GET /api/v1/risk/overview with the rules from /risk/status',
    timeScope: AS_OF,
    caveats: [NAMES_NOBODY, 'allTimeRuleHas'],
    component: EvidenceQualityWidget,
    fields: {
      rules: { label: 'rules', section: 'data', options: RULE_OPTIONS },
    },
    exports: { csv: true, image: true },
  }),

  defineWidget<RiskListConfig>({
    type: 'risk.list',
    growth: 'list',
    tags: ['risk', 'list', 'investigate', 'identifiers', 'who', 'entities'],
    aliases: ['flagged SIMs', 'shared IMEIs', 'SIM changes list', 'suspicious list'],
    icon: 'list',
    unit: 'entitiesImeisSimsOr',
    source: 'POST /api/v1/risk/list (audited)',
    timeScope: AS_OF,
    caveats: [
      'listsIdentifiersRunsOnly',
      'needsRulesLookupPermission',
      'thresholdOverrideIsFor',
      OBSERVED,
    ],
    presets: [
      { key: 'sims', name: 'SIMs on many IMEIs', config: { rule: 'HighDeviceCount30' }, title: 'SIMs on many IMEIs' },
      { key: 'imeis', name: 'Shared IMEIs', config: { rule: 'SharedImeiSims30' }, title: 'Shared IMEIs' },
      { key: 'numbers', name: 'Repeated SIM changes', config: { rule: 'RepeatedSimChange7' }, title: 'Repeated SIM changes' },
    ],
    component: RiskListWidget,
    fields: {
      rule: { label: 'rule', section: 'data', options: RULE_OPTIONS },
      view: {
        label: 'view',
        section: 'data',
        options: { risk: 'risk', dataQuality: 'dataQualityNotRisk' },
        help: 'dataQualityListsWhat',
      },
      deviceTypes: {
        label: 'deviceTypes',
        section: 'data',
        help: 'gsmaDeviceTypesExactly',
        visibleWhen: (c) => c.rule !== 'RepeatedSimChange7',
      },
      thresholdOverride: {
        label: 'thresholdOverrideMoreThan',
        section: 'advanced',
        help: 'emptyUsesConfiguredThreshold',
      },
      tacsThresholdOverride: {
        label: 'tacThresholdOverrideMore',
        section: 'advanced',
        visibleWhen: (c) => c.rule === 'Randomisation20',
      },
      pageSize: { label: 'rowsPerPage', section: 'display', visual: true },
    },
    exports: { csv: false, image: false },
  }),
]
