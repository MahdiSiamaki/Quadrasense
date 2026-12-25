import { Permission, type PermissionCode } from '@/features/auth/useAuth'
import type { NavIconName } from '@/design-system/NavIcon.vue'

/**
 * The application's destinations, in the sidebar's two groups (docs/adr/ADR-034-sidebar-navigation.md).
 *
 * Insights are where people work all day; Data is where the feed is brought in and checked. Help and
 * Settings sit in the sidebar's footer, apart from the work. Each item shows only to someone who can open
 * it: hiding is a usability decision, not a security one - every page is checked again by the route guard
 * and by the server - and it spares a Viewer four links that all lead to an access-denied page.
 */
export interface NavItem {
  to: string
  /** Its name in the messages, `nav.<key>`. */
  key: string
  icon: NavIconName
  /** Any one of these shows it; none listed means everyone. */
  anyOf: readonly PermissionCode[]
  /** Other paths that belong to it: a saved dashboard is still the Dashboard. */
  also?: readonly string[]
}

export interface NavGroup {
  /** Its caption in the messages, `shell.groups.<key>`. */
  key: 'insights' | 'data'
  items: readonly NavItem[]
}

export const NAV_GROUPS: readonly NavGroup[] = [
  {
    key: 'insights',
    items: [
      { to: '/', key: 'dashboard', icon: 'dashboard', anyOf: [Permission.DashboardView], also: ['/dashboards'] },
      { to: '/devices', key: 'devices', icon: 'devices', anyOf: [Permission.DeviceView] },
      {
        // Simple mode for anybody who can look up any one of the three identifiers; the server decides
        // per lookup what they get back.
        to: '/explorer',
        key: 'explorer',
        icon: 'explorer',
        anyOf: [Permission.ExplorerQuery, Permission.LookupSubscriber, Permission.LookupImsi, Permission.LookupImei],
      },
      { to: '/planning', key: 'planning', icon: 'planning', anyOf: [Permission.PlanningView] },
      { to: '/reports', key: 'reports', icon: 'reports', anyOf: [Permission.DashboardView] },
      { to: '/risk', key: 'risk', icon: 'risk', anyOf: [Permission.RiskView] },
      { to: '/cases', key: 'cases', icon: 'cases', anyOf: [Permission.CaseView] },
    ],
  },
  {
    key: 'data',
    items: [
      { to: '/imports', key: 'imports', icon: 'imports', anyOf: [Permission.ImportView] },
      { to: '/quality', key: 'quality', icon: 'quality', anyOf: [Permission.ImportView] },
      { to: '/monitoring', key: 'monitoring', icon: 'monitoring', anyOf: [Permission.SystemAdmin, Permission.AuditView] },
    ],
  },
]

/** Help, for everyone signed in; Settings, the place that configures the system. */
export const FOOTER_ITEMS: readonly NavItem[] = [
  { to: '/help', key: 'help', icon: 'help', anyOf: [] },
  { to: '/settings', key: 'settings', icon: 'settings', anyOf: [] },
]

/** The groups and their items this person can open; a group with none left is left out. */
export function groupsFor(permissions: readonly string[]): NavGroup[] {
  return NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => item.anyOf.length === 0 || item.anyOf.some((p) => permissions.includes(p))),
  })).filter((group) => group.items.length > 0)
}

/** Whether this item is the place the person is in. */
export function isCurrent(item: Pick<NavItem, 'to' | 'also'>, path: string): boolean {
  const under = (base: string) => path === base || path.startsWith(`${base}/`)
  if (item.to === '/') return path === '/' || (item.also ?? []).some(under)
  return under(item.to) || (item.also ?? []).some(under)
}
