import { expect, it } from 'vitest'
import { h } from 'vue'
import { mount } from '@vue/test-utils'
import DataTable from '@/design-system/DataTable.vue'

function table() {
  return mount(DataTable<string>, {
    props: {
      label: 'Results', rows: ['alpha', 'beta'], rowKey: (row: string) => row,
      detailLabel: (row: string) => 'Details for ' + row,
      columns: [{ key: 'amount', label: 'Amount', numeric: true, sortable: true }],
    },
    slots: {
      cell: ({ row }) => h('a', { href: '#' }, row),
      detail: ({ row }) => h('strong', row),
      heading: 'Summary', foot: 'Totals',
    },
  })
}

it('opens several named rows without stealing links or selected text', async () => {
  const view = table()
  const rows = view.findAll('tbody tr')
  const buttons = view.findAll('[aria-expanded]')
  await view.setProps({ rowTone: row => row === 'beta' ? 'danger' : undefined })
  expect(rows[1]!.classes()).toContain('bg-[var(--c-danger-subtle)]')
  expect(buttons[0]!.attributes('aria-label')).toBe('Details for alpha')
  expect(buttons[0]!.classes()).toContain('size-[1.75rem]')
  expect(buttons[0]!.get('svg').attributes('width')).toBe('15')
  await view.get('a').trigger('click')
  expect(view.find('strong').exists()).toBe(false)
  const selection = window.getSelection()!
  selection.selectAllChildren(view.get('a').element)
  try {
    await rows[0]!.trigger('click')
    expect(view.find('strong').exists()).toBe(false)
  } finally { selection.removeAllRanges() }
  await rows[0]!.trigger('click')
  await buttons[1]!.trigger('click')
  expect(view.findAll('strong').map(item => item.text())).toEqual(['alpha', 'beta'])
  await buttons[0]!.trigger('click')
  expect(buttons[0]!.attributes('aria-expanded')).toBe('false')
  expect(buttons[1]!.attributes('aria-expanded')).toBe('true')
  await view.setProps({ rows: ['alpha'] })
  expect(view.find('strong').exists()).toBe(false)
})

it('announces the applied order and asks the page to change it', async () => {
  const view = table()
  const column = view.get('[scope=col]')
  expect(column.attributes('aria-sort')).toBe('none')
  expect(column.classes()).toContain('text-end')
  await column.get('button').trigger('click')
  await view.setProps({ sort: { key: 'amount', direction: 'ascending' } })
  expect(column.attributes('aria-sort')).toBe('ascending')
  await column.get('button').trigger('click')
  expect(view.emitted('sort')).toEqual([
    [{ key: 'amount', direction: 'ascending' }],
    [{ key: 'amount', direction: 'descending' }],
  ])
})

it('keeps the heading and replaces pending rows with an empty reason or a retry', async () => {
  const view = table()
  expect(view.text()).toContain('Totals')
  await view.setProps({ loading: true, rows: [] })
  expect(view.find('[aria-busy=true]').exists()).toBe(true)
  expect(view.text()).toContain('Summary')
  await view.setProps({ loading: false, emptyMessage: 'No rows' })
  expect(view.text()).toContain('No rows')
  await view.setProps({ failed: true })
  await view.get('[role=alert] button').trigger('click')
  expect(view.emitted('retry')).toHaveLength(1)
})
