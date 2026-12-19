import { expect, it } from 'vitest'
import { loadingHeights } from '@/features/dashboard/composables/loadingHeights'

it('reserves the last settled height only for this dashboard, card and width', () => {
  localStorage.clear()
  loadingHeights('demo').remember(new Map([['first', 47]]), new Map([['first', 360]]))
  const next = loadingHeights('demo')
  expect(next.read('first', 360, 12)).toBe(47)
  expect(next.read('first', 420, 12)).toBe(12)
  expect(next.read('second', 360, 12)).toBe(12)
  expect(loadingHeights('other').read('first', 360, 12)).toBe(12)
  localStorage.clear()
})
