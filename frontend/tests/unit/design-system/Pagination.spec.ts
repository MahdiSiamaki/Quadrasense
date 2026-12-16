import { expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import Pagination from '@/design-system/Pagination.vue'

it('uses small actions and preserves the page bounds', async () => {
  const view = mount(Pagination, { props: { total: 26, pageSize: 25, page: 1 } })
  const actions = view.findAll('button')
  expect(actions[0]!.attributes('disabled')).toBeDefined()
  expect(actions[1]!.classes()).toContain('h-(--control-h-sm)')
  await actions[1]!.trigger('click')
  expect(view.emitted('update:page')).toEqual([[2]])
})
