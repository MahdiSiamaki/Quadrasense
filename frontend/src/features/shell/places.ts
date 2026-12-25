import type { NavIconName } from '@/design-system/NavIcon.vue'
import { Permission, type PermissionCode } from '@/features/auth/useAuth'
import { monitorSections } from '@/features/monitoring/sections'
import { sectionsFor } from '@/features/settings/sections'
import { i18n } from '@/i18n'
import { FOOTER_ITEMS, groupsFor } from './navigation'

export interface Place {
  to: string
  label: string
  icon: NavIconName
  /** The page it is a part of. A page of the sidebar has none. */
  parent?: string
}

/** Every page and every view of a page this person may open, by the names they stand under. */
export function placesFor(permissions: readonly string[]): Place[] {
  const t = i18n.global.t
  const can = (code: PermissionCode) => permissions.includes(code)
  const part = (to: string, label: string, parent: string, icon: NavIconName): Place => ({ to, label: t(label), parent: t(`nav.${parent}`), icon })
  const pages = [...groupsFor(permissions).flatMap((group) => group.items), ...FOOTER_ITEMS].map(({ to, key, icon }): Place => ({ to, label: t(`nav.${key}`), icon }))
  const devices = [part('/devices/new-models', 'pages.newModels', 'devices', 'devices'), part('/devices/segments', 'segments.tab', 'devices', 'devices')]
  const planning = [
    ['sunset', 'screens.planning.label2g3GSunset'], ['bands', 'screens.planning.bandsAnd5G'], ['esim', 'dashboard.widget.options.esim'], ['slots', 'slots.tab'],
    ['lifecycle', 'screens.planning.lifecycle'], ['iot', 'screens.planning.iotFleet'], ['ntn', 'screens.planning.satellite'], ['campaigns', 'campaigns.tab'],
  ].map(([tab, label]) => part(`/planning?tab=${tab}`, label!, 'planning', 'planning'))
  const monitoring = monitorSections.filter((s) => can(s.permission)).map((s) => part(`/monitoring/${s.path}`, s.title, 'monitoring', 'monitoring'))
  const settings = sectionsFor(permissions).map((s) => part(s.to, `settings.sections.${s.key}`, 'settings', 'settings'))
  return [
    ...pages, ...(can(Permission.DeviceView) ? devices : []), ...(can(Permission.PlanningView) ? planning : []), ...monitoring, ...settings,
    part('/help/whats-new', 'news.title', 'help', 'help'), part('/help/api-reference', 'pages.helpApi', 'help', 'help'),
  ]
}
