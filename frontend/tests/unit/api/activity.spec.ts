import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BACKGROUND_HEADER, PRESENCE_MS, isBackground, markActivity, watchActivity } from '@/api/activity'
import { api } from '@/api/client'

/*
  A request the person did not ask for must not keep their session awake (ADR-027). The server reads
  one header; these check the page sends it exactly when nobody is there - and only then, because a
  page that marked everything would sign people out while they worked.
*/

function setVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
}

let stop: (() => void) | null = null

beforeEach(() => {
  setVisibility('visible')
  markActivity()
})

afterEach(() => {
  stop?.()
  stop = null
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('whether anybody is there', () => {
  it('counts a request as the person\'s for a minute after their last input, then not', () => {
    const now = Date.now()
    markActivity(now)

    expect(isBackground(now + PRESENCE_MS - 1)).toBe(false)
    expect(isBackground(now + PRESENCE_MS + 1)).toBe(true)
  })

  it('counts nothing sent from a hidden tab as the person\'s', () => {
    markActivity()
    setVisibility('hidden')

    expect(isBackground()).toBe(true)
  })

  it('hears a key, a click, a scroll or a touch anywhere on the page, and a return to the tab', () => {
    vi.useFakeTimers()
    stop = watchActivity()

    for (const type of ['keydown', 'pointerdown', 'wheel', 'touchstart']) {
      vi.advanceTimersByTime(PRESENCE_MS + 1_000)
      expect(isBackground()).toBe(true)

      window.dispatchEvent(new Event(type))
      expect(isBackground()).toBe(false)
    }

    vi.advanceTimersByTime(PRESENCE_MS + 1_000)
    setVisibility('visible')
    document.dispatchEvent(new Event('visibilitychange'))
    expect(isBackground()).toBe(false)
  })
})

describe('what the server is told', () => {
  function sentHeaders(fetchMock: ReturnType<typeof vi.fn>): Record<string, string> {
    const init = fetchMock.mock.calls.at(-1)?.[1] as RequestInit
    return init.headers as Record<string, string>
  }

  it('marks a request sent while nobody is there, and leaves one the person made unmarked', async () => {
    const fetchMock = vi.fn(async () => new Response('{}', { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    markActivity()
    await api.get('/api/v1/auth/me')
    expect(sentHeaders(fetchMock)[BACKGROUND_HEADER]).toBeUndefined()

    markActivity(Date.now() - PRESENCE_MS - 5_000)
    await api.get('/api/v1/imports')
    expect(sentHeaders(fetchMock)[BACKGROUND_HEADER]).toBe('1')

    vi.unstubAllGlobals()
  })
})
