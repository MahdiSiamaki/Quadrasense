import { Permission, type PermissionCode } from '@/features/auth/useAuth'

/**
 * Everything that configures the system rather than uses it, in one place.
 *
 * These pages used to sit in the main bar beside the dashboard and the lookups - Users, Audit,
 * Image review - so the bar every analyst reads all day carried the destinations an administrator
 * visits now and then. They are grouped here by what they govern, and the bar keeps the work.
 *
 * One list, read by both the side menu and the router's landing redirect, so the two can never
 * disagree about what a section is called, where it lives or who may open it.
 */
export interface SettingsSection {
  to: string
  /** Its name in the messages, `settings.sections.<key>` (src/i18n/locales). */
  key: string
  label: string
  description: string
  group: 'Personal' | 'Access' | 'Oversight' | 'Integration' | 'Catalogue'
  /** Any one of these opens it; none listed means everyone. */
  anyOf: readonly PermissionCode[]
}

export const SETTINGS_SECTIONS: readonly SettingsSection[] = [
  {
    to: '/settings/appearance',
    key: 'appearance',
    label: 'Appearance',
    description: 'Light, dark, or follow the system.',
    group: 'Personal',
    anyOf: [],
  },
  {
    to: '/settings/notifications',
    key: 'notifications',
    label: 'Notifications',
    description: 'What the bell tells you about.',
    group: 'Personal',
    anyOf: [],
  },
  {
    to: '/settings/users',
    key: 'users',
    label: 'Users',
    description: 'Who can sign in, and the roles they hold.',
    group: 'Access',
    anyOf: [Permission.UserView],
  },
  {
    to: '/settings/roles',
    key: 'roles',
    label: 'Roles',
    description: 'Named sets of permissions, and the matrix of all of them.',
    group: 'Access',
    anyOf: [Permission.RoleView],
  },
  {
    to: '/settings/access-review',
    key: 'accessReview',
    label: 'Access review',
    description: 'Twice a year: does everybody still need what they hold?',
    group: 'Access',
    anyOf: [Permission.UserManage],
  },
  {
    to: '/settings/security',
    key: 'security',
    label: 'Security',
    description: 'The audit trail sealed and sent to the SIEM, backups, and what administrators were told.',
    group: 'Oversight',
    anyOf: [Permission.AuditView],
  },
  {
    to: '/settings/identifier-exports',
    key: 'identifierExports',
    label: 'Identifier exports',
    description: 'Files that name numbers, SIMs or handsets: why, who approved, who downloaded.',
    group: 'Oversight',
    anyOf: [Permission.DataExport, Permission.CampaignExport, Permission.CampaignApprove, Permission.ExtractIssue],
  },
  {
    to: '/settings/api-clients',
    key: 'apiClients',
    label: 'API clients',
    description: 'The systems that call the integration API, their scopes and their secrets.',
    group: 'Integration',
    anyOf: [Permission.IntegrationManage],
  },
  {
    to: '/settings/model-tags',
    key: 'modelTags',
    label: 'Model tags',
    description: 'What we know about models and GSMA does not.',
    group: 'Catalogue',
    anyOf: [Permission.CatalogueManage],
  },
  {
    to: '/settings/vendor-names',
    key: 'vendorNames',
    label: 'Vendor names',
    description: 'The one name each maker is counted under.',
    group: 'Catalogue',
    anyOf: [Permission.CatalogueManage],
  },
  {
    to: '/settings/device-images',
    key: 'deviceImages',
    label: 'Device images',
    description: 'Proposed product images, live only once approved.',
    group: 'Catalogue',
    anyOf: [Permission.DeviceImageManage],
  },
]

export function sectionsFor(permissions: readonly string[]): SettingsSection[] {
  return SETTINGS_SECTIONS.filter(
    (s) => s.anyOf.length === 0 || s.anyOf.some((p) => permissions.includes(p)),
  )
}
