/**
 * Data Operations: how current the data is and how the pipeline that brings it is doing. All behind
 * import.view - the operator's view, never a subscriber's.
 */
import { statusLabel, type ImportStatus } from '@/api/imports'
import { defineWidget } from '@/features/dashboard/types/widget'
import type {
  BlockagesConfig,
  FreshnessConfig,
  ImportStatusConfig,
  RecentImportsConfig,
  TacVersionConfig,
  WorkerHealthConfig,
} from './config'
import BlockagesWidget from './BlockagesWidget.vue'
import FreshnessWidget from './FreshnessWidget.vue'
import ImportStatusWidget from './ImportStatusWidget.vue'
import RecentImportsWidget from './RecentImportsWidget.vue'
import TacVersionWidget from './TacVersionWidget.vue'
import WorkerHealthWidget from './WorkerHealthWidget.vue'

const IMPORT_VIEW = 'needsImportView'
const LIVE = 'liveStateNowNot'

/** An import's statuses are named by the imports' own messages, in the contract's order. */
const STATUS_OPTIONS = (status: string) => statusLabel(status as ImportStatus)

export const definitions = [
  defineWidget<FreshnessConfig>({
    type: 'ops.freshness',
    growth: 'figures',
    tags: ['freshness', 'data through', 'missing days', 'lag', 'tac version', 'pipeline', 'imports'],
    aliases: ['data through', 'how current', 'freshness', 'last import'],
    icon: 'clock',
    unit: 'daysAndStates',
    source: 'GET /api/v1/imports/freshness, /imports/worker-health, /tac-versions and /dashboard/kpi',
    timeScope: LIVE,
    caveats: [
      IMPORT_VIEW,
      'daysBehindGreenTo',
      'duringMartRebuildFigures',
    ],
    component: FreshnessWidget,
    fields: {
      showTac: { label: 'showDeviceDatabase', section: 'display', visual: true },
      showPipeline: { label: 'showImportPipeline', section: 'display', visual: true },
    },
    exports: { csv: true, image: true },
    ignoreSavedHeight: true,
  }),

  defineWidget<RecentImportsConfig>({
    type: 'ops.recentImports',
    growth: 'list',
    tags: ['imports', 'jobs', 'history', 'files', 'failed', 'recent'],
    aliases: ['import history', 'latest files', 'failed imports'],
    icon: 'upload',
    unit: 'importJobs',
    source: 'GET /api/v1/imports',
    timeScope: LIVE,
    caveats: [IMPORT_VIEW, 'supersededImportIsDimmed'],
    presets: [
      { key: 'failed', name: 'Failed imports', config: { statuses: ['Failed', 'Quarantined'] }, title: 'Failed imports' },
    ],
    component: RecentImportsWidget,
    fields: {
      source: { label: 'source', section: 'data', options: { any: 'any', SQM: 'dailyFilesSqm', TAC: 'deviceDatabaseTac' } },
      statuses: { label: 'states', section: 'data', options: STATUS_OPTIONS, help: 'noneChosenShowsEvery' },
      limit: { label: 'howMany', section: 'data' },
    },
    exports: { csv: true, image: true },
  }),

  defineWidget<ImportStatusConfig>({
    type: 'ops.importStatus',
    growth: 'figures',
    tags: ['imports', 'status', 'queue', 'running', 'pipeline'],
    aliases: ['pipeline status', 'queue'],
    icon: 'upload',
    unit: 'importJobs',
    source: 'GET /api/v1/imports/worker-health and /imports/freshness',
    timeScope: LIVE,
    caveats: [IMPORT_VIEW],
    component: ImportStatusWidget,
    fields: {},
    exports: { csv: true, image: true },
  }),

  defineWidget<WorkerHealthConfig>({
    type: 'ops.workerHealth',
    growth: 'figures',
    tags: ['worker', 'health', 'leases', 'stalled', 'pipeline'],
    aliases: ['import worker', 'workers'],
    icon: 'server',
    unit: 'workersAndJobs',
    source: 'GET /api/v1/imports/worker-health and /imports/freshness',
    timeScope: LIVE,
    caveats: [IMPORT_VIEW],
    component: WorkerHealthWidget,
    fields: {
      showPendingRebuild: { label: 'sayWhenFiguresWait', section: 'display', visual: true },
    },
    exports: { csv: true, image: true },
  }),

  defineWidget<BlockagesConfig>({
    type: 'ops.blockages',
    growth: 'list',
    tags: ['blocked', 'blockages', 'failed', 'queue', 'held back'],
    aliases: ['stuck imports', 'blocked queue'],
    icon: 'list',
    unit: 'days',
    source: 'GET /api/v1/imports/blockages',
    timeScope: LIVE,
    caveats: [IMPORT_VIEW],
    component: BlockagesWidget,
    fields: {
      limit: { label: 'howMany', section: 'display', visual: true },
    },
    exports: { csv: true, image: true },
  }),

  defineWidget<TacVersionConfig>({
    type: 'ops.tacVersion',
    growth: 'figures',
    tags: ['tac', 'gsma', 'version', 'device database', 'activation'],
    aliases: ['TAC version', 'GSMA version'],
    icon: 'tag',
    unit: 'versions',
    source: 'GET /api/v1/tac-versions',
    timeScope: LIVE,
    caveats: [IMPORT_VIEW, 'activatingVersionChangesManufacturer'],
    component: TacVersionWidget,
    fields: {
      showPending: { label: 'showVersionsWaitingFor', section: 'display', visual: true },
    },
    exports: { csv: true, image: true },
  }),
]
