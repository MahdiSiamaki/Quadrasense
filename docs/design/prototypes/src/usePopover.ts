import { nextTick, onBeforeUnmount, ref, watch, type Ref } from 'vue'

/**
 * A panel that opens from a control: under it, or above where only there is room, wholly inside the window, its start
 * on the control's start (the right edge on a Persian page). Opening moves the focus into it, to the first of `first`
 * that it holds or to its first control, and Tab goes round inside. Escape and a press outside close it, and Escape
 * gives the focus back to the control.
 */
export function usePopover(anchor: Ref<HTMLElement | null>, panel: Ref<HTMLElement | null>, { align = 'start', first = [] }: { align?: 'start' | 'end'; first?: string[] } = {}) {
  const open = ref(false)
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
  const onPress = (event: PointerEvent) => {
    const target = event.target as Node
    if (!anchor.value?.contains(target) && !panel.value?.contains(target)) open.value = false
  }
  const controls = () =>
    [...(panel.value?.querySelectorAll<HTMLElement>('button,input,select,a[href],[tabindex]') ?? [])].filter((e) => e.tabIndex >= 0 && !e.matches(':disabled') && e.offsetParent)
  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape') return close()
    if (event.key !== 'Tab' || !panel.value?.contains(document.activeElement)) return
    const all = controls()
    const last = event.shiftKey ? all[0] : all.at(-1)
    if (document.activeElement !== last) return
    event.preventDefault()
    ;(event.shiftKey ? all.at(-1) : all[0])?.focus()
  }
  function listen(on: boolean) {
    const change = on ? 'addEventListener' : 'removeEventListener'
    document[change]('pointerdown', onPress as EventListener)
    document[change]('keydown', onKey as EventListener)
    window[change]('scroll', onScroll, true)
    window[change]('resize', position)
  }
  watch(open, async (isOpen) => {
    listen(isOpen)
    if (!isOpen) return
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
  return { open, place, position, close }
}
