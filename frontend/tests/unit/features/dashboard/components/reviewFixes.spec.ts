import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { h } from 'vue'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { api } from '@/api/client'
import KpiCard from '@/design-system/KpiCard.vue'
import ConfigForm from '@/features/dashboard/components/ConfigForm.vue'
import DashboardSwitcher from '@/features/dashboard/components/DashboardSwitcher.vue'
import ViewBar from '@/features/dashboard/components/ViewBar.vue'
import WidgetFrame from '@/features/dashboard/components/WidgetFrame.vue'
import { getWidget } from '@/features/dashboard/registry'
import { CONTRACT, defaultConfig } from '@/features/dashboard/registry/contract'
import type { WidgetInstance } from '@/features/dashboard/types/definition'

/*
  The dashboard core's defects the branch review confirmed, each pinned so it cannot come back.
  Signed in with every permission: the form offers only the values a person may use.
*/
vi.mock('@/features/auth/useAuth', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/auth/useAuth')>()
  return { ...actual, useAuth: () => ({ can: () => true }) }
})

function instance(type: string, config = defaultConfig(type)): WidgetInstance {
  return {
    id: 'w_test0001',
    type,
    configVersion: CONTRACT.types[type]!.configVersion,
    title: null,
    subtitle: null,
    config,
    overrides: {},
    layout: { x: 0, y: 0, w: 6, h: 6 },
  } as WidgetInstance
}

describe('the dashboard switcher', () => {
  const props = { list: { mine: [], sharedWithMe: [], others: null, default: null, limits: {} } as never, currentId: null, currentTemplate: null, label: 'Device population' }

  it("offers an administrator everybody else's dashboards until they are loaded", async () => {
    const wrapper = mount(DashboardSwitcher, { props: { ...props, others: null, canManage: true }, attachTo: document.body })
    await wrapper.get('button[aria-expanded]').trigger('click')

    const load = wrapper.findAll('button').find((b) => b.text().includes('Show them (administrator)'))
    expect(load, 'the load button').toBeTruthy()
    await load!.trigger('click')
    expect(wrapper.emitted('loadOthers')).toHaveLength(1)
    wrapper.unmount()
  })

  it('leaves the heading to the page header: a button named for what it does, describing the dashboard', () => {
    // Since W5 the page header's only h1 names the dashboard (R3) and the switcher is the button beside it, never around
    // it: DashboardPage.spec.ts checks the two together.
    const wrapper = mount(DashboardSwitcher, { props: { ...props, others: null, canManage: false } })
    expect(wrapper.find('h1').exists()).toBe(false)
    const button = wrapper.get('button[aria-expanded]')
    expect(button.attributes('aria-label')).toBe('Choose another dashboard')
    expect(button.attributes('aria-description')).toBe('Device population')
  })
})

describe('the widget frame', () => {
  it("draws a bare card's menu in view mode with no badges, inside the KPI card: a KPI keeps Download CSV", () => {
    const kpi = { activeBindings: 1000, distinctSubscribers: 900, distinctSims: 900, distinctDevices: 950, unknownDeviceBindings: 50, malformedImeiBindings: 1, tacMatchedBindings: 900, tacCoveragePercent: 90 }
    const wrapper = mount(WidgetFrame, {
      props: { title: 'Active bindings', chrome: 'bare', editing: false, badges: [], menu: [{ key: 'export:csv', label: 'Download CSV' }] },
      slots: {
        default: () =>
          h(getWidget('metric.kpi')!.component, {
            instance: instance('metric.kpi'),
            lens: {},
            mode: 'view',
            active: true,
            snapshot: { id: 'w_test0001', type: 'metric.kpi', status: 'ok', reason: null, data: { kpi }, asOf: null, notes: [], effective: {} },
          }),
      },
      global: { plugins: [[VueQueryPlugin, { queryClient: new QueryClient() }]] as never },
    })
    const menu = wrapper.find('[aria-label="Actions for Active bindings"]')
    expect(menu.exists()).toBe(true)
    // Inside the card, top right like every card's menu - not beside it, narrowing it.
    expect(menu.element.closest('.kpi-value')).toBeNull()
    expect(wrapper.getComponent(KpiCard).element.contains(menu.element)).toBe(true)
  })
})

describe('the configure form', () => {
  beforeEach(() => {
    vi.spyOn(api, 'get').mockImplementation(() => new Promise(() => {}))
  })
  const global = { plugins: [[VueQueryPlugin, { queryClient: new QueryClient() }]] as never }

  it("draws a field placed in the general section: a quick lookup's target", () => {
    const wrapper = mount(ConfigForm, {
      props: {
        definition: getWidget('tools.quickLookup')!,
        config: defaultConfig('tools.quickLookup'),
        title: '',
        subtitle: '',
        overrides: {},
        dashboardView: {},
        errors: [],
        instance: instance('tools.quickLookup'),
      },
      global,
    })
    expect(wrapper.text()).toContain('Opens')
    expect(wrapper.text()).toContain('IMSI search')
  })

  it('lets a number box be emptied while a new number is typed, instead of writing the default back', async () => {
    const config = { ...defaultConfig('device.top'), limit: 5 }
    const wrapper = mount(ConfigForm, {
      props: {
        definition: getWidget('device.top')!,
        config,
        title: '',
        subtitle: '',
        overrides: {},
        dashboardView: {},
        errors: [],
        instance: instance('device.top', config),
      },
      global,
    })
    const input = wrapper.get('input[type="number"]')
    ;(input.element as HTMLInputElement).value = ''
    await input.trigger('input')

    const emitted = wrapper.emitted('update:config')!.at(-1)![0] as Record<string, unknown>
    expect(emitted.limit).toBe('')
  })
})

describe('the lens bar', () => {
  it("says what the unknown-devices choice does, by a check box whose mark is the view's state", async () => {
    // W7's view line: "Unknown devices" is a check box, so its state is its mark and no pressed button can contradict it.
    const wrapper = mount(ViewBar, {
      props: { widgets: [instance('device.top')], view: { includeUnknownDevice: false }, defaults: {} },
    })
    const box = wrapper.findAll('label').find((l) => l.text() === 'Unknown devices')!.get('input[type="checkbox"]')
    expect((box.element as HTMLInputElement).checked).toBe(false)
    expect(box.attributes('aria-pressed')).toBeUndefined()
    await wrapper.setProps({ view: { includeUnknownDevice: true } })
    expect((box.element as HTMLInputElement).checked).toBe(true)
  })
})
