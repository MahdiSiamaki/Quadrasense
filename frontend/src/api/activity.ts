/**
 * Whether the person is here: what decides if a request counts as their activity (ADR-027).
 *
 * The server rolls a session's idle window forward on every request it is not told otherwise about.
 * A tab that polls - the import list, a dashboard's timed refresh, anything vue-query refetches on an
 * interval - would then keep a session alive to its absolute limit at a desk nobody has sat at for
 * hours, and the idle sign-out would never happen where it is for. So every request the page makes
 * while the tab is hidden, or a minute after the person last pressed, clicked, scrolled or touched,
 * says so, and the server leaves the window where it was.
 *
 * Deliberately not a list of which queries poll: a new polling query would have to remember to join
 * it, and the one that forgets would keep sessions alive again. Here every request is judged the
 * same way, by whether anybody is there.
 */

/** The header the server reads (Auth:Session:BackgroundHeaderName). */
export const BACKGROUND_HEADER = 'X-Background-Request'

/** How long after the last input a request still counts as the person's. */
export const PRESENCE_MS = 60_000

const INPUTS = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const

// Loading the page is the person's doing: what it fetches first counts.
let lastInput = Date.now()

/** Records that the person did something. */
export function markActivity(now: number = Date.now()): void {
  lastInput = now
}

/** Whether a request sent now was asked for by nobody. */
export function isBackground(now: number = Date.now()): boolean {
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return true
  return now - lastInput > PRESENCE_MS
}

/**
 * Starts listening for the person. Capture phase and passive: nothing a component does can hide an
 * input from it, and it never delays one. Returns the function that stops it.
 */
export function watchActivity(target: Window = window): () => void {
  const onInput = () => markActivity()
  // Coming back to the tab is presence too, and what vue-query refetches on focus is theirs.
  const onVisible = () => {
    if (document.visibilityState === 'visible') markActivity()
  }

  for (const type of INPUTS) target.addEventListener(type, onInput, { capture: true, passive: true })
  document.addEventListener('visibilitychange', onVisible)

  return () => {
    for (const type of INPUTS) target.removeEventListener(type, onInput, { capture: true })
    document.removeEventListener('visibilitychange', onVisible)
  }
}
