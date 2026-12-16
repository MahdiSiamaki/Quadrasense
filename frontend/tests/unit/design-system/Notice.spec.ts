import { expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import Notice from '@/design-system/Notice.vue'

it('reserves an interrupting announcement for a failure', async () => {
  const view = mount(Notice, { slots: { default: 'Message', action: '<button>Retry</button>' } })
  expect(view.attributes('role')).toBe('status')
  await view.setProps({ tone: 'warning' })
  expect(view.attributes('role')).toBe('status')
  await view.setProps({ tone: 'danger' })
  expect(view.attributes('role')).toBe('alert')
  expect(view.get('button').text()).toBe('Retry')
})
