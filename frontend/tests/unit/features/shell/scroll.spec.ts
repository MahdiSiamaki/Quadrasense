import { describe, expect, it, vi } from 'vitest'
import type { RouteLocationNormalized, Router } from 'vue-router'
import { returnToList, scrollBehavior } from '@/router/scroll'

const list = (query: Record<string, string>) => ({ path: '/devices', query }) as RouteLocationNormalized

describe('list position', () => {
  it('uses the previous filtered page only for a normal click from that list', () => {
    const back = vi.fn()
    const history = { state: { back: '/devices?manufacturer=Sample&page=3' } }
    const router = { options: { history }, resolve: (value: string) => ({ path: value.split('?')[0] }), back } as unknown as Router
    returnToList(new MouseEvent('click', { ctrlKey: true }), router, '/devices')
    expect(back).not.toHaveBeenCalled()
    const click = new MouseEvent('click', { cancelable: true })
    returnToList(click, router, '/devices')
    expect(click.defaultPrevented).toBe(true)
    history.state.back = '/devices/new-models'
    returnToList(new MouseEvent('click'), router, '/devices')
    expect(back).toHaveBeenCalledTimes(1)
  })

  it('keeps filters in place, starts another tab at the top and restores saved coordinates', async () => {
    const page3 = list({ page: '3', manufacturer: 'Sample' })
    expect(await scrollBehavior(page3, list({}), null)).toBe(false)
    expect(await scrollBehavior(list({ tab: 'sim' }), list({ tab: 'imei' }), null)).toEqual({ top: 0 })
    expect(await scrollBehavior(list({ part: 'saved' }), list({ part: 'build' }), null)).toEqual({ top: 0 })
    vi.useFakeTimers()
    try {
      const position = { left: 0, top: 1800 }
      const restore = scrollBehavior(page3, list({}), position)
      expect(restore).toBeInstanceOf(Promise)
      await vi.advanceTimersByTimeAsync(1000)
      expect(await restore).toEqual(position)
      const stale = scrollBehavior(page3, list({}), position)
      scrollBehavior(list({}), page3, null)
      await vi.advanceTimersByTimeAsync(1000)
      expect(await stale).toBe(false)
    } finally { vi.useRealTimers() }
  })
})
