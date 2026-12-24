import { computed, shallowRef } from 'vue'
import type { Router } from 'vue-router'

/**
 * Dashboards on a wall screen: shown one after the other, in full screen, until somebody presses Esc.
 *
 * Kept for this visit and nowhere else: a browser that opens the page tomorrow opens it as usual.
 */
interface Turning { stops: string[]; seconds: number; at: number }

const turning = shallowRef<Turning | null>(null)
let timer: ReturnType<typeof setInterval> | undefined

export const wall = computed(() => turning.value)

export function stopWall() {
  clearInterval(timer)
  timer = undefined
  turning.value = null
}

export function startWall(router: Router, stops: string[], seconds: number) {
  stopWall()
  if (!stops.length) return
  turning.value = { stops, seconds, at: 0 }
  void router.replace(stops[0]!)
  if (stops.length === 1) return
  timer = setInterval(() => {
    const now = turning.value
    if (!now) return
    const at = (now.at + 1) % now.stops.length
    turning.value = { ...now, at }
    void router.replace(now.stops[at]!)
  }, seconds * 1000)
}
