import type { InjectionKey, Ref } from 'vue'

// The dashboard owns this map. A print or image must show the same rows even at
// a different paper width. CSV continues to use the untouched server result.
export const VISIBLE_ROWS: InjectionKey<Map<string, number>> = Symbol('visible-rows')
export const BAR_LIMIT: InjectionKey<Ref<number>> = Symbol('bar-limit')

/** Each entry is the height through that row, including any intervening group heading. */
export function wholeRows(ends: number[], available: number) {
  const first = Math.min(5, ends.length)
  let count = first
  while (count < ends.length && ends[count]! <= available) count++
  return count
}
