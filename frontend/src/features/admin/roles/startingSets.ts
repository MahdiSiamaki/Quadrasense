import { Permission, type PermissionCode } from '@/features/auth/useAuth'

/**
 * Starting sets for a new role: what each kind of work here needs, and no more. A set only ticks the boxes; what is
 * saved is the role, and changing a set later changes no role made from it.
 */
export type StartingSet = 'care' | 'fraud' | 'planning' | 'marketing' | 'data' | 'management' | 'audit'

const LOOK: readonly PermissionCode[] = [Permission.DashboardView, Permission.DeviceView]
const LOOKUP: readonly PermissionCode[] = [Permission.LookupSubscriber, Permission.LookupImsi, Permission.LookupImei]

export const STARTING_SETS: Record<StartingSet, readonly PermissionCode[]> = {
  care: [...LOOK, ...LOOKUP],
  fraud: [...LOOK, ...LOOKUP, Permission.ExplorerQuery, Permission.RiskView, Permission.CaseView, Permission.CaseWork],
  planning: [...LOOK, Permission.PlanningView, Permission.NoteWrite, Permission.DashboardCreate],
  marketing: [...LOOK, Permission.PlanningView, Permission.CampaignExport],
  data: [...LOOK, Permission.ImportView, Permission.ImportUploadSqm, Permission.ImportReprocess],
  management: [Permission.DashboardView, Permission.PlanningView],
  audit: [Permission.DashboardView, Permission.AuditView, Permission.UserView, Permission.RoleView],
}
