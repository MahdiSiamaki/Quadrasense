import { h, ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import FilterBar from '@/design-system/FilterBar.vue'
import FilterResults from '@/design-system/FilterResults.vue'

it('counts active extra choices, removes one or all and keeps the required period', async () => {
  const kind = ref(true)
  const search = ref(true)
  const period = vi.fn()
  const wrapper = mount({
    setup: () => () => h(FilterBar, {
      chips: [
        search.value && { text: 'sample', remove: () => { search.value = false } },
        kind.value && { text: 'POST', more: true, remove: () => { kind.value = false } },
      ],
    }, {
      default: () => h('button', { onClick: period }, 'Day'),
      more: () => h('select'),
    }),
  }, { attachTo: document.body })
  const toggle = wrapper.get('button[aria-expanded]')
  expect(toggle.text()).toContain('1')
  await toggle.trigger('click')
  expect(wrapper.get('select').isVisible()).toBe(true)
  expect(wrapper.get('[data-chips]').text()).not.toContain('Day')
  await wrapper.get('button[aria-label*="POST"]').trigger('click')
  expect(kind.value).toBe(false)
  expect(toggle.text()).not.toContain('1')
  await wrapper.get('[data-chips] > button').trigger('click')
  expect(search.value).toBe(false)
  expect(wrapper.find('[data-chips]').exists()).toBe(false)
  await flushPromises()
  expect(document.activeElement?.textContent).toBe('Day')
  expect(period).not.toHaveBeenCalled()
  wrapper.unmount()
})

it('leaves old rows visible and announces only the returned count', async () => {
  const wrapper = mount(FilterResults, { props: { count: 8, pending: true }, slots: { default: 'previous' } })
  expect(wrapper.text()).toBe('previous')
  expect(wrapper.get('[aria-busy=true]').classes()).toContain('opacity-60')
  await wrapper.setProps({ count: 12, pending: false })
  expect(wrapper.findAll('[role=status]')).toHaveLength(1)
  expect(wrapper.get('[role=status]').text()).toContain('12')
})
