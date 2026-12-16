import { expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import StatusBadge from '@/design-system/StatusBadge.vue'
import { statusLabel } from '@/api/imports'

it('keeps import wording, and omits the dot only on a category', async () => {
  const job = mount(StatusBadge, { props: { status: 'Failed' } })
  expect(job.text()).toBe(statusLabel('Failed'))
  expect(job.get('[aria-hidden=true]')).toBeDefined()
  const view = mount(StatusBadge, { props: { tone: 'accent' }, slots: { default: 'Template' } })
  expect(view.text()).toBe('Template')
  await view.setProps({ dot: false })
  expect(view.find('[aria-hidden=true]').exists()).toBe(false)
})
