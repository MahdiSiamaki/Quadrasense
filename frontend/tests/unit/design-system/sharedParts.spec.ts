import { parse } from 'vue/compiler-sfc'
import { describe, expect, it } from 'vitest'

/*
  No page writes a part by hand that the product has (roadmap W9b, proposal 9).

  What stays by hand is named below with its reason, and nothing else may write one: a new copy
  fails this test, and so does a reason left behind once its part has gone. A hover note (`title=`)
  counts wherever it reaches the page, through a component too: R26 keeps it for the date in the
  other calendar, which DateText writes, and for the whole of a cut name.
*/
const pages = import.meta.glob('/src/features/**/*.vue', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const components = import.meta.glob('/src/**/*.vue', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

type Kind = 'lists' | 'fields' | 'checkboxes' | 'buttons' | 'pageNames' | 'tables' | 'labels' | 'banners' | 'badges' | 'titles'

interface Node {
  type: number
  tag?: string
  props?: { type: number; name: string; arg?: { content?: string }; value?: { content?: string } }[]
  children?: Node[]
}

/** A component whose own prop is called title names a card or a dialog with it; any other hands title= to the page. */
const titledByProp = new Set(
  Object.entries(components)
    .filter(([, source]) => /defineProps<\{[\s\S]*?\btitle\??\s*:[\s\S]*?\}>\(/.test(source))
    .map(([file]) => file.slice(file.lastIndexOf('/') + 1, -'.vue'.length)),
)

function counts(source: string) {
  const found: Partial<Record<Kind, number>> = {}
  const count = (kind: Kind) => { found[kind] = (found[kind] ?? 0) + 1 }
  function visit(node: Node) {
    const tag = node.tag ?? ''
    if (node.type === 1 && tag !== 'template') {
      // A static attribute or a bound one; `#title` names a slot and is neither.
      const attr = (name: string) => node.props?.find((p) =>
        (p.type === 6 && p.name === name) || (p.type === 7 && p.name === 'bind' && p.arg?.content === name))
      const value = (name: string) => attr(name)?.value?.content ?? ''
      if (/^[a-z]/.test(tag) && !tag.includes('-')) {
        if (tag === 'select') count('lists')
        if (tag === 'input' || tag === 'textarea') count(value('type') === 'checkbox' ? 'checkboxes' : 'fields')
        if (tag === 'button') count('buttons')
        if (tag === 'h1') count('pageNames')
        if (tag === 'table') count('tables')
        if (tag === 'label') count('labels')
        if (/^(alert|status)$/.test(value('role'))) count('banners')
        if (tag === 'span' && /\brounded-full\b/.test(value('class')) && node.children?.length) count('badges')
        if (attr('title')) count('titles')
      } else if (attr('title') && !titledByProp.has(tag)) {
        count('titles')
      }
    }
    node.children?.forEach(visit)
  }
  const template = parse(source).descriptor.template
  if (template?.ast) visit(template.ast as unknown as Node)
  return found
}

const CUT_NAME = 'R26: the whole of a name where its line cuts it'

/** What stays by hand, file by file, and why. */
const EXCEPTIONS: Record<string, { parts: Partial<Record<Kind, number>>; why: string }> = {
  'admin/roles/PermissionMatrixPage.vue': { parts: { tables: 1 }, why: 'R33: the permission matrix, whose columns are the roles, scrolls in its own box' },
  'admin/security/SecurityPage.vue': { parts: { banners: 1 }, why: 'A state among the facts of a list, read out where it stands when it turns to failing' },
  'admin/users/CreateUserDialog.vue': { parts: { banners: 1 }, why: 'The error of a group of check boxes, under its legend: Field has no fieldset' },
  'auth/CaptchaField.vue': { parts: { labels: 1, fields: 1, buttons: 2 }, why: 'The Persian captcha and its keyboard (ADR-026), in the sign-in pages\' own frame' },
  'auth/ChangePasswordForm.vue': { parts: { banners: 1 }, why: 'A success message: Notice has no tone of success' },
  'auth/ForcedPasswordChangePage.vue': { parts: { pageNames: 1 }, why: 'R3: a page before sign-in keeps an h1 of its own' },
  'auth/ForcedTwoStepPage.vue': { parts: { pageNames: 1 }, why: 'R3: a page before sign-in keeps an h1 of its own' },
  'auth/LoginPage.vue': { parts: { pageNames: 1 }, why: 'R3: a page before sign-in keeps an h1 of its own' },
  'auth/NoAccessPage.vue': { parts: { pageNames: 1 }, why: 'R3: a page before sign-in keeps an h1 of its own' },
  'auth/RecoverPage.vue': { parts: { pageNames: 4, banners: 2 }, why: 'R3: each step of recovery keeps an h1 of its own, and the line under it is read out when the step changes' },
  'auth/RecoveryCodesList.vue': { parts: { banners: 1 }, why: '"Copied", read out beside the button that copied' },
  'auth/SecondStepForm.vue': { parts: { pageNames: 1 }, why: 'R3: a page before sign-in keeps an h1 of its own' },
  'auth/UserMenu.vue': { parts: { buttons: 2, titles: 1, badges: 2 }, why: 'The account menu (R30): its button, its rows and the initials; in the rail its title is the name the rail cuts (R26)' },
  'dashboard/components/ActionMenu.vue': { parts: { buttons: 2 }, why: 'The ⋯ menu itself (R30), which pages and cards use' },
  'dashboard/components/AddWidgetDialog.vue': { parts: { buttons: 3, banners: 1 }, why: 'The catalogue: its groups, the cards to choose, and the question asked before changes are thrown away (R42)' },
  'dashboard/components/ConfigForm.vue': { parts: { banners: 1 }, why: 'A card setting\'s error under its row, quiet while a date or range control says its own' },
  'dashboard/components/DashboardSwitcher.vue': { parts: { buttons: 6 }, why: 'The dashboard switcher (R2): the dashboards to open, star and manage' },
  'dashboard/components/ReportView.vue': { parts: { pageNames: 1 }, why: 'R3: the report an export draws keeps an h1 of its own' },
  'dashboard/components/WidgetFrame.vue': { parts: { titles: 1 }, why: CUT_NAME },
  'dashboard/DashboardPage.vue': { parts: { fields: 1 }, why: 'The hidden file picker that Import opens: no part picks files' },
  'dashboard/widgets/operations/RecentImportsWidget.vue': { parts: { titles: 2 }, why: CUT_NAME },
  'dashboard/widgets/quality/SignalsWidget.vue': { parts: { tables: 1 }, why: 'Rows in groups under headings of their own: DataTable has no groups' },
  'dashboard/widgets/tools/ModelNetworkAgeWidget.vue': { parts: { titles: 1 }, why: CUT_NAME },
  'devices/DeviceDetailPage.vue': { parts: { titles: 1 }, why: CUT_NAME },
  'devices/DeviceImageReviewPage.vue': { parts: { banners: 2, titles: 1 }, why: 'Two live regions only screen readers hear, always there so that a result is read out; and a cut name (R26)' },
  'devices/DeviceImageUpload.vue': { parts: { fields: 1 }, why: 'The file picker for a picture: no part picks files' },
  'devices/DeviceTimelineChart.vue': { parts: { titles: 1 }, why: 'A chart drawn by hand: each day says its figures under the pointer, as a chart\'s tooltip does (backlog)' },
  'devices/ImageCandidateCard.vue': { parts: { banners: 1 }, why: 'A picture\'s caption when it fails to load' },
  'explorer/ConditionRow.vue': { parts: { banners: 1 }, why: 'A condition\'s own problems, under it in the condition editor' },
  'explorer/ConditionTree.vue': { parts: { banners: 1 }, why: 'A group\'s own problems, under it in the condition editor' },
  'explorer/PlanSummary.vue': { parts: { banners: 1 }, why: 'R15: the plan\'s verdict, read out as the query changes' },
  'explorer/ResultGrid.vue': { parts: { banners: 1, tables: 1 }, why: 'R33: the advanced mode\'s results, whose columns come from the query; their count is read out (R15)' },
  'explorer/ShapeEditor.vue': { parts: { buttons: 2 }, why: 'The chips that choose columns and groups' },
  'explorer/SimpleExplorer.vue': { parts: { banners: 1 }, why: 'The search\'s live line: what the identifier typed so far would find' },
  'explorer/TemplatesPanel.vue': { parts: { buttons: 1 }, why: 'A template\'s card, which opens to show what it asks for' },
  'help/HelpCenterPage.vue': { parts: { banners: 1 }, why: 'The count of results, read out while a search is typed: a live line, as on the IMSI search' },
  'imports/FilePreview.vue': { parts: { tables: 1 }, why: 'R33: the preview of an uploaded file, whose columns come from the file' },
  'imports/ImportDetailPage.vue': { parts: { buttons: 1 }, why: 'A quarantine rule, which opens the rows it set aside' },
  'imports/ImportHistoryTable.vue': { parts: { titles: 1 }, why: CUT_NAME },
  'imports/ImportProgressPanel.vue': { parts: { badges: 1 }, why: 'A step\'s mark in an import\'s progress' },
  'imports/UploadDropzone.vue': { parts: { buttons: 1, fields: 1, titles: 2 }, why: 'The drop zone and its file picker; a file\'s cut name, with its link to the job and without (R26)' },
  'integration/IntegrationClientDialog.vue': { parts: { banners: 1 }, why: 'The error of a group of check boxes, under its legend: Field has no fieldset' },
  'lookup/ImsiSearchPanel.vue': { parts: { banners: 1 }, why: 'The search\'s live line: it counts the digits as they are typed' },
  'lookup/RelationshipGraph.vue': { parts: { buttons: 2 }, why: 'The graph\'s identifiers and pairs, each opening its own' },
  'notifications/NotificationBell.vue': { parts: { buttons: 1, badges: 2 }, why: 'The bell in the page\'s header (NF-13): the count on it, a row that opens its page, and the dot of one not read yet' },
  'planning/BrandsTable.vue': { parts: { badges: 1 }, why: 'The share of changes that stayed with the brand, drawn as a short bar beside its figure' },
  'planning/PlanningNtnView.vue': { parts: { buttons: 1 }, why: 'Planning\'s class tiles (R6), each choosing its class' },
  'planning/PlanningPage.vue': { parts: { buttons: 2 }, why: 'Planning\'s class tiles (R6), each choosing its class' },
  'planning/PlanningSlotsView.vue': { parts: { buttons: 1 }, why: 'Planning\'s class tiles (R6), each choosing its class' },
  'profile/ProfilePage.vue': { parts: { banners: 1 }, why: '"Saved", read out beside the button that saved' },
  'quality/DataQualityPage.vue': { parts: { badges: 1 }, why: 'A share drawn as a short bar' },
  'risk/RiskLevelBadge.vue': { parts: { badges: 1 }, why: 'The risk level\'s own badge, never red (R41)' },
  'settings/AppearanceSettings.vue': { parts: { labels: 3, fields: 3 }, why: 'Choices drawn as cards that show what they choose: a theme\'s miniature, a typeface, an accent' },
  'shell/AppSidebar.vue': { parts: { buttons: 2, titles: 4 }, why: 'The sidebar\'s own buttons; in the rail every name is cut to its icon and its title is the whole name (R26, ADR-034)' },
  'shell/AppTopBar.vue': { parts: { buttons: 1 }, why: 'The button that opens the sidebar below 1024 px' },
  'timeline/TimelineChart.vue': { parts: { titles: 2 }, why: 'The binding timeline (R33), drawn by hand: each period says its dates under the pointer, as a chart\'s tooltip does (backlog)' },
  'timeline/TimelineView.vue': { parts: { tables: 1 }, why: 'R33: the binding timeline' },
}

const actual = Object.fromEntries(Object.entries(pages)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([file, source]) => [file.replace('/src/features/', ''), counts(source)] as const)
  .filter(([, values]) => Object.keys(values).length))

describe('shared parts on product pages', () => {
  it('writes by hand only what is named, with its reason', () => {
    expect(actual).toEqual(Object.fromEntries(Object.entries(EXCEPTIONS).map(([file, e]) => [file, e.parts])))
  })

  it('gives every exception a reason', () => {
    expect(Object.entries(EXCEPTIONS).filter(([, e]) => e.why.split(' ').length < 4).map(([file]) => file)).toEqual([])
  })

  it('knows the parts that name a card or a dialog with their own title', () => {
    // A guard that matches nothing guards nothing.
    expect([...titledByProp]).toEqual(expect.arrayContaining(['Card', 'Modal', 'PageHeader']))
  })

  it('lets a bound list hear its own update, so that a refused change shows the real value again', () => {
    // A Select given :model-value and only @change keeps the choice to itself: the share dialog showed
    // "Editor" for a grant the server had refused to change (W9b review, 2026-12-19).
    const deaf = Object.entries(pages).flatMap(([file, source]) =>
      [...source.matchAll(/<Select\b[^>]*>/g)]
        .filter(([tag]) => tag.includes(':model-value=') && !tag.includes('@update:model-value'))
        .map(() => file))
    expect(deaf).toEqual([])
  })
})
