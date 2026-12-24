/**
 * Planning: the readiness, machine, change and brand figures of the newest planning run, as cards.
 *
 * They read the planning page's own answers. The figures the store keeps by day are not offered: the counting
 * method changed on the way, and a line through a change of method would show a movement nobody made.
 */
import { defineWidget } from '@/features/dashboard/types/widget'
import BrandsWidget from './BrandsWidget.vue'
import ClassesWidget from './ClassesWidget.vue'
import type { PlanningBrandsConfig, PlanningClassesConfig, PlanningIotConfig, PlanningLifecycleConfig } from './config'
import IotWidget from './IotWidget.vue'
import LifecycleWidget from './LifecycleWidget.vue'

export const definitions = [
  defineWidget<PlanningClassesConfig>({
    type: 'planning.classes',
    growth: 'chart',
    tags: ['planning', 'readiness', '2g', '3g', 'sunset', 'esim', 'second sim', 'dual sim', 'slots'],
    aliases: ['network readiness', 'switch-off', 'eSIM readiness', 'other slot', 'dual-SIM'],
    icon: 'capability',
    unit: 'planningNumbers',
    source: 'GET /api/v1/planning/{sunset|esim|slots}',
    timeScope: 'newestPlanningRun',
    caveats: ['planningRunMayBeOlder', 'secondSimLimit'],
    presets: [
      { key: 'sunset', name: '2G/3G sunset', config: { view: 'sunset' }, title: '2G/3G sunset' },
      { key: 'esim', name: 'eSIM readiness', config: { view: 'esim' }, title: 'eSIM readiness' },
      { key: 'slots', name: 'Second SIM', config: { view: 'slots' }, title: 'Second SIM' },
    ],
    component: ClassesWidget,
    fields: {
      view: { label: 'question', section: 'data', options: { sunset: 'sunset', esim: 'esim', slots: 'secondSim' } },
      display: { label: 'showAs', section: 'display', options: { composition: 'compositionBar', chart: 'overDeliveries', table: 'table' }, visual: true },
    },
    exports: { csv: true, image: true },
  }),

  defineWidget<PlanningIotConfig>({
    type: 'planning.iot',
    growth: 'list',
    tags: ['planning', 'iot', 'm2m', 'machines', 'modem', 'module'],
    aliases: ['iot fleet', 'machines', 'connected devices'],
    icon: 'server',
    unit: 'planningDevices',
    source: 'GET /api/v1/planning/iot',
    timeScope: 'newestPlanningRun',
    caveats: ['planningRunMayBeOlder', 'subscribersAndHandsetsAre'],
    component: IotWidget,
    fields: {
      split: { label: 'splitBy', section: 'data', options: { deviceType: 'deviceType', exposure: 'afterSwitchOff', simRotation: 'simsCarried' } },
    },
    exports: { csv: true, image: true },
  }),

  defineWidget<PlanningLifecycleConfig>({
    type: 'planning.lifecycle',
    growth: 'list',
    tags: ['planning', 'lifecycle', 'replacement', 'upgrade', 'handset change'],
    aliases: ['handset changes', 'upgrades', 'replacement cycle'],
    icon: 'movement',
    unit: 'planningChanges',
    source: 'GET /api/v1/planning/lifecycle',
    timeScope: 'everyChangeSinceStart',
    caveats: ['planningRunMayBeOlder', 'pairsAreOnePhone'],
    component: LifecycleWidget,
    fields: {
      by: { label: 'movesBetween', section: 'data', options: { vendor: 'vendor', model: 'model' } },
      limit: { label: 'howMany', section: 'data' },
    },
    exports: { csv: true, image: true },
  }),

  defineWidget<PlanningBrandsConfig>({
    type: 'planning.brands',
    growth: 'list',
    tags: ['planning', 'brand', 'retention', 'loyalty', 'vendor', 'switching'],
    aliases: ['brand loyalty', 'who keeps customers', 'brand switching'],
    icon: 'compare',
    unit: 'planningChanges',
    source: 'GET /api/v1/planning/brands',
    timeScope: 'everyChangeSinceStart',
    caveats: ['planningRunMayBeOlder', 'pairsAreOnePhone', 'sameModelLeftOut'],
    component: BrandsWidget,
    fields: {
      period: { label: 'period', section: 'data', options: { all: 'wholeData', month: 'lastWholeMonth' } },
      limit: { label: 'howMany', section: 'data' },
    },
    exports: { csv: true, image: true },
  }),
]
