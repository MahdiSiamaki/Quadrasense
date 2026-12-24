/** Config per widget type of the Planning group, field for field as `registry/widget-contract.json` declares them. */

/** planning.classes */
export type PlanningClassesConfig = {
  view: 'sunset' | 'esim' | 'slots'
  display: 'composition' | 'chart' | 'table'
}

/** planning.iot */
export type PlanningIotConfig = {
  split: 'deviceType' | 'exposure' | 'simRotation'
}

/** planning.lifecycle */
export type PlanningLifecycleConfig = {
  by: 'vendor' | 'model'
  limit: number
}

/** planning.brands */
export type PlanningBrandsConfig = {
  period: 'all' | 'month'
  limit: number
}
