import { expect, it } from 'vitest'

// On an RTL line, truncate hides the start of an English file or model name.
// A name is a <bdi class="truncate-name"> so its own direction decides which
// end is cut. Plain truncate is for the page's words or an already directed box.
const templates = import.meta.glob('/src/**/*.vue', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>

const reviewed: Record<string, number> = {
  'admin/users/UserPermissionsPanel.vue': 1, // translated permission label
  'dashboard/components/DashboardSwitcher.vue': 3, // two bylines and a template title
  'dashboard/components/WidgetFrame.vue': 1, // badges
  'devices/DeviceListPage.vue': 1, // dir="auto" on the vendor
  'shell/AppSidebar.vue': 4, // navigation
  'timeline/TimelineChart.vue': 2, // the time axis and its labels are always LTR
}

it('flags new page-directed ellipses for review in both languages', () => {
  const found: Record<string, number> = {}
  for (const [file, source] of Object.entries(templates)) {
    const markup = source.replace(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1>/g, '')
    const count = markup.match(/(?<![\w-])truncate(?![\w-])/g)?.length ?? 0
    if (count) found[file.replace('/src/features/', '')] = count
  }
  expect(found).toEqual(reviewed)
})
