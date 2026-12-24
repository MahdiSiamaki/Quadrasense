import { isArticle } from '@/features/help/articles'
import { watch } from 'vue'
import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { queryClient } from '@/lib/queryClient'
import { CURRENT_USER_KEY, forgetSession, type CurrentUser } from '@/api/auth'
import { api, ApiError, setUnauthenticatedHandler } from '@/api/client'
import { Permission } from '@/features/auth/useAuth'
import { i18n } from '@/i18n'
import { sectionsFor } from '@/features/settings/sections'
import { monitorSections } from '@/features/monitoring/sections'
import { ownTitle, pageTitle } from './pageTitle'
import { scrollBehavior } from './scroll'

/*
  Route-level code splitting. The dashboard pulls in ECharts; the lookup page
  does not, and should not have to wait for it to parse.
*/
/** An administrator lands on what they administer; everyone else on Appearance. */
function firstSettingsSection(permissions: readonly string[]): string {
  const sections = sectionsFor(permissions)
  return (sections.find((s) => s.group !== 'Personal') ?? sections[0])?.to ?? '/settings/appearance'
}

const routes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'login',
    component: () => import('@/features/auth/LoginPage.vue'),
    meta: { titleKey: 'pages.signIn', public: true, chrome: false },
  },
  {
    path: '/recover',
    name: 'recover',
    component: () => import('@/features/auth/RecoverPage.vue'),
    meta: { titleKey: 'pages.recover', public: true, chrome: false },
  },
  {
    path: '/change-password',
    name: 'change-password',
    component: () => import('@/features/auth/ForcedPasswordChangePage.vue'),
    // Reachable while a password change is pending, which is the one state where every other
    // route is refused by the API.
    meta: { titleKey: 'pages.changePassword', chrome: false, allowDuringPasswordChange: true },
  },
  {
    path: '/set-up-two-step',
    name: 'set-up-two-step',
    component: () => import('@/features/auth/ForcedTwoStepPage.vue'),
    meta: { titleKey: 'pages.setUpTwoStep', chrome: false, allowDuringTwoStepSetup: true },
  },
  {
    // The person's default dashboard - or Device Population, the page this used to be. It never
    // redirects, so every old link with ?vendor=…&countBy=… keeps its meaning (ADR-016 §7).
    path: '/',
    name: 'dashboard',
    component: () => import('@/features/dashboard/DashboardPage.vue'),
    meta: { titleKey: 'nav.dashboard', permission: Permission.DashboardView },
  },
  {
    path: '/dashboards/:id(\\d+)',
    name: 'dashboard-view',
    component: () => import('@/features/dashboard/DashboardPage.vue'),
    meta: { titleKey: 'nav.dashboard', permission: Permission.DashboardView },
  },
  {
    path: '/dashboards/templates/:key([a-z][a-z0-9-]{1,47})',
    name: 'dashboard-template',
    component: () => import('@/features/dashboard/DashboardPage.vue'),
    meta: { titleKey: 'pages.dashboardTemplate', permission: Permission.DashboardView },
  },
  {
    path: '/imports',
    name: 'imports',
    component: () => import('@/features/imports/ImportCenterPage.vue'),
    meta: { titleKey: 'pages.importCenter', permission: Permission.ImportView },
  },
  {
    path: '/imports/:jobId(\\d+)',
    name: 'import-detail',
    component: () => import('@/features/imports/ImportDetailPage.vue'),
    meta: { titleKey: 'pages.import', permission: Permission.ImportView },
  },
  {
    path: '/devices',
    component: () => import('@/features/devices/DevicesLayout.vue'),
    meta: { titleKey: 'nav.devices', permission: Permission.DeviceView },
    children: [
      {
        path: '/devices',
        name: 'devices',
        component: () => import('@/features/devices/DeviceListPage.vue'),
        meta: { titleKey: 'nav.devices', permission: Permission.DeviceView },
      },
      {
        path: '/devices/new-models',
        name: 'new-models',
        component: () => import('@/features/devices/NewModelsPage.vue'),
        meta: { titleKey: 'pages.newModels', permission: Permission.DeviceView },
      },
      {
        path: '/devices/segments',
        name: 'segments',
        component: () => import('@/features/devices/SegmentsPage.vue'),
        meta: { titleKey: 'pages.segments', permission: Permission.DeviceView },
      },
      {
        path: '/devices/segments/compare',
        name: 'segment-compare',
        component: () => import('@/features/devices/SegmentComparePage.vue'),
        meta: { titleKey: 'pages.segmentCompare', permission: Permission.DeviceView },
      },
      {
        // Eight digits, matching every TAC in the GSMA export. The constraint is real validation as
        // well as routing: a malformed code never reaches a query.
        path: '/devices/:tac(\\d{8})',
        name: 'device-detail',
        component: () => import('@/features/devices/DeviceDetailPage.vue'),
        meta: { titleKey: 'pages.device', permission: Permission.DeviceView },
      },
    ],
  },
  {
    // No identifiers in this route, by design: lookups and queries are POSTed, and drill-down is
    // page state. Only the mode (?mode=advanced) and the identifier type (?kind=…) are in it.
    // Simple mode is open to anyone who may look anything up; Advanced needs explorer.query.
    path: '/explorer',
    name: 'explorer',
    component: () => import('@/features/explorer/ExplorerPage.vue'),
    meta: {
      titleKey: 'nav.explorer',
      anyPermission: [Permission.ExplorerQuery, Permission.LookupSubscriber, Permission.LookupImsi, Permission.LookupImei],
    },
  },
  {
    // No identifiers in this route either: lists are POSTed, and drill-down is a panel.
    path: '/risk',
    name: 'risk',
    component: () => import('@/features/risk/RiskPage.vue'),
    meta: { titleKey: 'nav.risk', permission: Permission.RiskView },
  },
  {
    path: '/cases',
    name: 'cases',
    component: () => import('@/features/cases/CasesPage.vue'),
    meta: { titleKey: 'nav.cases', permission: Permission.CaseView },
  },
  {
    // The case's own number, which names nobody.
    path: '/cases/:id(\\d+)',
    name: 'case',
    component: () => import('@/features/cases/CasePage.vue'),
    meta: { titleKey: 'pages.case', permission: Permission.CaseView },
  },
  {
    path: '/cases/:id(\\d+)/evidence',
    name: 'case-evidence',
    component: () => import('@/features/cases/CaseEvidencePage.vue'),
    meta: { titleKey: 'pages.evidence', permission: Permission.CaseView, chrome: false },
  },
  {
    // An extract's own number: the identifier it is about is never in the address.
    path: '/extracts/:id(\\d+)',
    name: 'extract',
    component: () => import('@/features/extracts/ExtractPage.vue'),
    meta: { titleKey: 'pages.extract', permission: Permission.ExtractIssue, chrome: false },
  },
  {
    // The tab and the vendor/model/type filter are in the query; numbers never are - pages of them are POSTed.
    path: '/planning',
    name: 'planning',
    component: () => import('@/features/planning/PlanningPage.vue'),
    meta: { titleKey: 'pages.planning', permission: Permission.PlanningView },
  },
  {
    path: '/reports',
    name: 'reports',
    component: () => import('@/features/reports/ReportsPage.vue'),
    meta: { titleKey: 'nav.reports', permission: Permission.DashboardView },
  },
  {
    path: '/reports/:month(\\d{4}-\\d{2})',
    name: 'report',
    component: () => import('@/features/reports/ReportPage.vue'),
    meta: { titleKey: 'pages.report', permission: Permission.DashboardView, chrome: false },
  },
  {
    // Counts of two groups, never a number: whoever sees Planning sees what a campaign changed.
    path: '/planning/campaigns/:id(\\d+)',
    name: 'campaign',
    component: () => import('@/features/planning/CampaignPage.vue'),
    meta: { titleKey: 'pages.campaign', permission: Permission.PlanningView },
  },
  {
    // Counts and rates only: behind import.view, as the feed-quality figures it sits beside.
    path: '/quality',
    name: 'data-quality',
    component: () => import('@/features/quality/DataQualityPage.vue'),
    meta: { titleKey: 'nav.quality', permission: Permission.ImportView },
  },
  /*
    The three lookup pages the Explorer's Simple mode replaced. Their addresses and route names stay,
    as redirects with the identifier type preselected, so bookmarks and links keep working.
  */
  { path: '/lookup', name: 'lookup', redirect: { name: 'explorer', query: { kind: 'msisdn' } } },
  { path: '/lookup/imsi', name: 'imsi-search', redirect: { name: 'explorer', query: { kind: 'imsi' } } },
  { path: '/relationships', name: 'relationships', redirect: { name: 'explorer' } },
  {
    path: '/profile',
    name: 'profile',
    component: () => import('@/features/profile/ProfilePage.vue'),
    meta: { titleKey: 'userMenu.profile' },
  },
  { path: '/settings/audit', redirect: { name: 'audit' } },
  { path: '/settings/campaign-lists', redirect: { name: 'identifier-exports' } },
  {
    path: '/monitoring',
    component: () => import('@/features/monitoring/MonitoringLayout.vue'),
    meta: { titleKey: 'nav.monitoring', anyPermission: [Permission.SystemAdmin, Permission.AuditView] },
    children: [
      {
        path: '',
        name: 'monitoring',
        meta: { titleKey: 'nav.monitoring' },
        component: () => import('@/features/monitoring/MonitoringLayout.vue'),
        beforeEnter: () => {
          const user = queryClient.getQueryData<CurrentUser>(CURRENT_USER_KEY)
          const first = monitorSections.find(s => user?.permissions.includes(s.permission))
          return first ? '/monitoring/' + first.path : { name: 'no-access' }
        },
      },
      ...monitorSections.map(s => ({
        path: s.path,
        name: s.path === 'audit' ? 'audit' : 'monitoring-' + s.path,
        component: s.component,
        meta: { titleKey: s.title, permission: s.permission },
      })),
    ],
  },
  /*
    Settings: everything that configures the system rather than uses it, under one frame whose
    side menu lists the sections this user may open. Each page keeps its own permission; the
    frame itself needs none, because Appearance is for everybody.
  */
  {
    path: '/settings',
    component: () => import('@/features/settings/SettingsLayout.vue'),
    meta: { titleKey: 'nav.settings' },
    children: [
      {
        // Lands on the first section this user can open, not on one that would refuse them.
        // beforeEnter rather than a redirect: it runs after the global guard, so the user is
        // known even on a hard refresh.
        path: '',
        name: 'settings',
        component: () => import('@/features/settings/AppearanceSettings.vue'),
        beforeEnter: () => {
          const user = queryClient.getQueryData<CurrentUser>(CURRENT_USER_KEY)
          return firstSettingsSection(user?.permissions ?? [])
        },
      },
      {
        path: 'appearance',
        name: 'settings-appearance',
        component: () => import('@/features/settings/AppearanceSettings.vue'),
        meta: { titleKey: 'settings.sections.appearance' },
      },
      {
        path: 'notifications',
        name: 'settings-notifications',
        component: () => import('@/features/notifications/NotificationSettings.vue'),
        meta: { titleKey: 'settings.sections.notifications' },
      },
      {
        path: 'users',
        name: 'users',
        component: () => import('@/features/admin/users/UsersPage.vue'),
        meta: { titleKey: 'settings.sections.users', permission: Permission.UserView },
      },
      {
        path: 'users/:id(\\d+)',
        name: 'user-detail',
        component: () => import('@/features/admin/users/UserDetailPage.vue'),
        meta: { titleKey: 'pages.user', permission: Permission.UserView },
      },
      {
        path: 'roles',
        name: 'roles',
        component: () => import('@/features/admin/roles/RolesPage.vue'),
        meta: { titleKey: 'settings.sections.roles', permission: Permission.RoleView },
      },
      {
        path: 'roles/matrix',
        name: 'permission-matrix',
        component: () => import('@/features/admin/roles/PermissionMatrixPage.vue'),
        meta: { titleKey: 'pages.permissionMatrix', permission: Permission.RoleView },
      },
      {
        path: 'roles/:id(\\d+)',
        name: 'role-detail',
        component: () => import('@/features/admin/roles/RoleDetailPage.vue'),
        meta: { titleKey: 'pages.role', permission: Permission.RoleView },
      },
      {
        path: 'access-review',
        name: 'access-review',
        component: () => import('@/features/admin/users/AccessReviewPage.vue'),
        meta: { titleKey: 'settings.sections.accessReview', permission: Permission.UserManage },
      },
      {
        path: 'security',
        name: 'security',
        component: () => import('@/features/admin/security/SecurityPage.vue'),
        meta: { titleKey: 'settings.sections.security', permission: Permission.AuditView },
      },
      {
        path: 'identifier-exports',
        name: 'identifier-exports',
        component: () => import('@/features/exports/IdentifierExportsPage.vue'),
        meta: {
          titleKey: 'settings.sections.identifierExports',
          anyPermission: [Permission.DataExport, Permission.CampaignExport, Permission.CampaignApprove, Permission.ExtractIssue],
        },
      },
      {
        path: 'api-clients',
        name: 'api-clients',
        component: () => import('@/features/integration/IntegrationClientsPage.vue'),
        meta: { titleKey: 'settings.sections.apiClients', permission: Permission.IntegrationManage },
      },
      {
        path: 'device-images',
        name: 'device-image-review',
        component: () => import('@/features/devices/DeviceImageReviewPage.vue'),
        meta: { titleKey: 'settings.sections.deviceImages', permission: Permission.DeviceImageManage },
      },
      {
        path: 'model-tags',
        name: 'model-tags',
        component: () => import('@/features/devices/ModelTagsPage.vue'),
        meta: { titleKey: 'settings.sections.modelTags', permission: Permission.CatalogueManage },
      },
      {
        path: 'vendor-names',
        name: 'vendor-names',
        component: () => import('@/features/devices/VendorNamesPage.vue'),
        meta: { titleKey: 'settings.sections.vendorNames', permission: Permission.CatalogueManage },
      },
    ],
  },
  /*
    Help: guides, and the integration API's reference. No permission on any of it - everyone signed
    in may read how PI works and how a system calls it (the owner's choice, 2026-11-10 and -12).
  */
  {
    path: '/help',
    component: () => import('@/features/help/HelpLayout.vue'),
    meta: { titleKey: 'nav.help' },
    children: [
      { path: '', name: 'help', component: () => import('@/features/help/HelpCenterPage.vue'), meta: { titleKey: 'pages.helpCenter' } },
      { path: 'whats-new', name: 'whats-new', component: () => import('@/features/help/WhatsNewPage.vue'), meta: { titleKey: 'news.title' } },
      {
        path: 'api-reference',
        name: 'help-api-reference',
        component: () => import('@/features/help/ApiReference.vue'),
        meta: { titleKey: 'pages.helpApi' },
      },
      // Every article, the three guides and the articles of W5 to W9 among them, at the address it always had (W10).
      {
        path: ':id',
        name: 'help-article',
        component: () => import('@/features/help/HelpArticlePage.vue'),
        props: true,
        meta: { titleKey: 'pages.helpCenter' },
        beforeEnter: (to) => (isArticle(to.params['id']) ? true : { name: 'help' }),
      },
    ],
  },
  // Where these pages used to live. Bookmarks and links already sent keep working.
  { path: '/admin/users', redirect: (to) => ({ path: '/settings/users', query: to.query }) },
  { path: '/admin/users/:id(\\d+)', redirect: (to) => `/settings/users/${String(to.params['id'])}` },
  { path: '/admin/roles', redirect: '/settings/roles' },
  { path: '/admin/roles/matrix', redirect: '/settings/roles/matrix' },
  { path: '/admin/roles/:id(\\d+)', redirect: (to) => `/settings/roles/${String(to.params['id'])}` },
  { path: '/admin/audit', redirect: (to) => ({ path: '/settings/audit', query: to.query }) },
  { path: '/devices/image-review', redirect: (to) => ({ path: '/settings/device-images', query: to.query }) },
  {
    path: '/no-access',
    name: 'no-access',
    component: () => import('@/features/auth/NoAccessPage.vue'),
    meta: { titleKey: 'pages.noAccess' },
  },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]

export const router = createRouter({
  history: createWebHistory(),
  scrollBehavior,
  routes,
})

/**
 * Resolves the signed-in user once, and reuses the answer.
 *
 * `fetchQuery` rather than a bare request: the guard and the app share one cache, so the first
 * navigation populates what every component then reads, and a hard refresh does not fetch the
 * same thing twice.
 */
async function resolveUser(): Promise<CurrentUser | null> {
  const cached = queryClient.getQueryData<CurrentUser>(CURRENT_USER_KEY)
  if (cached) return cached

  try {
    return await queryClient.fetchQuery({
      queryKey: CURRENT_USER_KEY,
      queryFn: ({ signal }) => api.get<CurrentUser>('/api/v1/auth/me', undefined, signal),
      retry: false,
      staleTime: 60_000,
    })
  } catch (error) {
    // A 401 is the expected answer for a visitor who is not signed in, not a failure.
    if (error instanceof ApiError && error.status === 401) return null
    throw error
  }
}

/**
 * The navigation guard.
 *
 * <p>
 * This hides routes; it does not protect them. Every endpoint behind these pages checks the same
 * permission server-side, and an integration test asserts that none escapes it. The guard exists
 * so that a user is sent to the login page instead of watching a dashboard fail to load, and so
 * that a link to something they cannot reach explains itself rather than rendering an empty
 * shell full of 403s.
 * </p>
 */
router.beforeEach(async (to) => {
  if (to.meta['public']) return true

  const user = await resolveUser()

  if (!user) {
    // `next` so that an expired session returns the reader to the page they were on, rather than
    // silently dropping them on the dashboard.
    return { name: 'login', query: to.fullPath === '/' ? {} : { next: to.fullPath } }
  }

  // A forced password change outranks everything: the API refuses every other endpoint until it
  // is done, so any other route would render as a wall of access-denied messages.
  if (user.mustChangePassword && !to.meta['allowDuringPasswordChange']) {
    return { name: 'change-password' }
  }

  if (!user.mustChangePassword && to.name === 'change-password') {
    return { name: 'dashboard' }
  }

  // After the password: a role that demands a second step holds everything else back the same way.
  if (user.mustSetUpTwoStep && !to.meta['allowDuringTwoStepSetup']) {
    return { name: 'set-up-two-step' }
  }

  if (!user.mustSetUpTwoStep && to.name === 'set-up-two-step') {
    return { name: 'dashboard' }
  }

  const required = to.meta['permission'] as string | undefined
  if (required && !user.permissions.includes(required)) {
    // Not a silent redirect to the dashboard: a user sent somewhere they did not ask for, with
    // no explanation, reasonably concludes the link is broken.
    return { name: 'no-access', query: { permission: required, from: to.fullPath } }
  }

  // A page that several permissions open, each for its own part (the Explorer's two modes).
  const anyOf = to.meta['anyPermission'] as readonly string[] | undefined
  if (anyOf && !anyOf.some((p) => user.permissions.includes(p))) {
    return { name: 'no-access', query: { permission: anyOf.join(' or '), from: to.fullPath } }
  }

  return true
})

/**
 * Where to go when a request comes back 401 mid-session.
 *
 * Registered here rather than in the client so the fetch wrapper does not have to know the
 * router exists - the import would be circular, and a module that navigates from inside a
 * response handler is hard to follow when it misbehaves.
 */
setUnauthenticatedHandler(() => {
  // The address, not `currentRoute`: until the first navigation finishes that is the start
  // location, public or not. The shell's request for the current user comes back 401 for anyone
  // signed out, so a person opening /recover directly was sent to the sign-in page.
  const here = router.resolve(window.location.pathname + window.location.search)
  if (here.meta['public']) return

  forgetSession(queryClient)
  void router.replace({ name: 'login', query: here.fullPath === '/' ? {} : { next: here.fullPath } })
})

function nameTheTab() {
  const title = pageTitle(router.currentRoute.value)
  document.title = title ? `${title} · Quadrasense` : 'Quadrasense'
}

router.afterEach(nameTheTab)

// A person who changes the language stays on the page, and its tab is renamed with it.
watch(i18n.global.locale, nameTheTab)
// A page that names itself once its words load, such as an article (W10).
watch(ownTitle, nameTheTab)
