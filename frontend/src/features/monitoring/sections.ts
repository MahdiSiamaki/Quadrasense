import { Permission } from '@/features/auth/useAuth'

// The landing page, links and each route guard share one permission table.
export const monitorSections = [
  { path: 'health', title: 'monitor.health', permission: Permission.SystemAdmin, component: () => import('./HealthPage.vue') },
  { path: 'analysis', title: 'monitor.analysis', permission: Permission.SystemAdmin, component: () => import('./AnalysisPage.vue') },
  { path: 'events', title: 'monitor.events', permission: Permission.SystemAdmin, component: () => import('./EventsPage.vue') },
  { path: 'audit', title: 'settings.sections.audit', permission: Permission.AuditView, component: () => import('@/features/admin/audit/AuditLogPage.vue') },
  { path: 'lookups', title: 'reading.tab', permission: Permission.AuditView, component: () => import('@/features/admin/audit/ReadingPage.vue') },
  { path: 'system', title: 'monitor.system', permission: Permission.SystemAdmin, component: () => import('./SystemPage.vue') },
]
