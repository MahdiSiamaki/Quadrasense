import { nextTick, onBeforeUnmount, ref, shallowRef, watch, type Ref } from 'vue'

/**
 * A panel that opens from a control: under it, or above where only there is room, wholly inside the window, its start
 * on the control's start (the right edge on a Persian page). Opening moves the focus into it, to the first of `first`
 * that it holds or to its first control, and Tab goes round inside. Escape and a press outside close it, and Escape
 * gives the focus back to the control.
 *
 * It is drawn at `home`: the dialog the control stands in, or the end of the page. A dialog lies over everything outside it,
 * so a panel left at the end of the page would open behind it.
 */

/** The open panels, the innermost last. Only that one hears Escape, Tab and a press outside. */
const opened: Array<{ press(target: Node): void; key(event: KeyboardEvent): void }> = []
document.addEventListener('pointerdown', (event) => opened.at(-1)?.press(event.target as Node))
document.addEventListener('keydown', (event) => opened.at(-1)?.key(event))

export function usePopover(anchor: Ref<HTMLElement | null>, panel: Ref<HTMLElement | null>, { align = 'start', first = [] }: { align?: 'start' | 'end'; first?: string[] } = {}) {
  const open = ref(false)
  const home = shallowRef<HTMLElement>(document.body)
  const place = ref<Record<string, string>>({ visibility: 'hidden' })
  const GAP = 6
  const EDGE = 8

  function position() {
    const at = anchor.value?.getBoundingClientRect()
    if (!at || !panel.value) return
    const { offsetWidth: width, offsetHeight: height } = panel.value
    const inside = (wanted: number, size: number, room: number) => Math.max(EDGE, Math.min(wanted, room - size - EDGE))
    const fromRight = (getComputedStyle(anchor.value!).direction === 'rtl') === (align === 'start')
    const under = at.bottom + GAP
    const fits = under + height + EDGE <= innerHeight || at.top - GAP - height < EDGE
    place.value = {
      left: `${inside(fromRight ? at.right - width : at.left, width, document.documentElement.clientWidth)}px`,
      top: `${inside(fits ? under : at.top - GAP - height, height, innerHeight)}px`,
      transformOrigin: `${fromRight ? 'right' : 'left'} ${fits ? 'top' : 'bottom'}`,
    }
  }
  const onScroll = (event: Event) => {
    if (!(event.target instanceof Node && panel.value?.contains(event.target))) position()
  }
  const controls = () =>
    [...(panel.value?.querySelectorAll<HTMLElement>('button,input,select,a[href],[tabindex]') ?? [])].filter((e) => e.tabIndex >= 0 && !e.matches(':disabled') && e.offsetParent)
  const me = {
    press(target: Node) {
      if (!anchor.value?.contains(target) && !panel.value?.contains(target)) open.value = false
    },
    key(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        // A search field with words in it has taken this Escape to empty itself.
        if (event.defaultPrevented) return
        // Taken here, so the dialog around this panel does not close with it.
        event.preventDefault()
        return close()
      }
      if (event.key !== 'Tab' || !panel.value?.contains(document.activeElement)) return
      const all = controls()
      const last = event.shiftKey ? all[0] : all.at(-1)
      if (document.activeElement !== last) return
      event.preventDefault()
      ;(event.shiftKey ? all.at(-1) : all[0])?.focus()
    },
  }
  function listen(on: boolean) {
    const at = opened.indexOf(me)
    if (at >= 0) opened.splice(at, 1)
    if (on) opened.push(me)
    const change = on ? 'addEventListener' : 'removeEventListener'
    window[change]('scroll', onScroll, true)
    window[change]('resize', position)
  }
  watch(open, async (isOpen) => {
    listen(isOpen)
    if (!isOpen) return
    home.value = anchor.value?.closest('dialog') ?? document.body
    place.value = { visibility: 'hidden' }
    await nextTick()
    position()
    // A hidden element cannot take the focus, and until it has a place the panel is hidden.
    await nextTick()
    const wanted = first.map((selector) => panel.value?.querySelector<HTMLElement>(selector)).find(Boolean)
    ;(wanted ?? controls()[0])?.focus({ preventScroll: true })
  })
  onBeforeUnmount(() => listen(false))

  function close(focus = true) {
    if (!open.value) return
    open.value = false
    if (focus) (anchor.value?.matches('button,input') ? anchor.value : anchor.value?.querySelector<HTMLElement>('button'))?.focus()
  }
  return { open, home, place, position, close }
}
