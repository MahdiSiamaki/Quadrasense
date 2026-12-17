import { nextTick, ref, shallowRef, watch, type CSSProperties, type Ref } from 'vue'

// Nested panels own one key event at a time. Closing one cannot also dismiss its parent.
const stack: symbol[] = []
const targets = 'button, input, select, textarea, a[href], [tabindex]'

export function usePopover(
  anchor: Ref<HTMLElement | null>,
  panel: Ref<HTMLElement | null>,
  options: {
    align?: 'start' | 'end'
    first?: string
    restoreTo?: Ref<HTMLElement | null>
    dismissOffscreen?: boolean
    gap?: number
    preferBelow?: boolean
  } = {},
) {
  const identity = Symbol()
  const open = ref(false)
  const home = shallowRef<HTMLElement>(document.body)
  const place = shallowRef<CSSProperties>({ visibility: 'hidden' })
  const current = () => stack.at(-1) === identity

  function position() {
    if (!anchor.value || !panel.value) return
    const box = anchor.value.getBoundingClientRect()
    const width = document.documentElement.clientWidth || innerWidth
    const height = document.documentElement.clientHeight || innerHeight
    if (options.dismissOffscreen && (box.bottom < 0 || box.top > height || box.right < 0 || box.left > width)) {
      close(false)
      return
    }
    const rtl = (panel.value.dir || getComputedStyle(panel.value).direction) === 'rtl'
    const edge = 8
    const gap = options.gap ?? 6
    const w = panel.value.offsetWidth
    const h = panel.value.offsetHeight
    const start = rtl ? width - box.right : box.left
    const inline = options.align === 'end' ? start + box.width - w : start
    const below = height - edge - box.bottom - gap
    const above = box.top - edge - gap
    const flip = below < h && (options.preferBelow ? above >= h : above > below)
    const block = flip ? box.top - h - gap : box.bottom + gap
    const clamp = (n: number, max: number) => Math.max(edge, Math.min(n, max - edge)) + 'px'
    place.value = {
      insetInlineStart: clamp(inline, width - w),
      insetBlockStart: clamp(block, height - h),
      maxInlineSize: width - edge * 2 + 'px',
      maxBlockSize: height - edge * 2 + 'px',
    }
  }

  function close(restore = true) {
    if (!open.value) return
    open.value = false
    if (restore) (options.restoreTo?.value ?? anchor.value)?.focus({ preventScroll: true })
  }

  function press(event: PointerEvent) {
    if (!current() || !(event.target instanceof Node)) return
    if (!panel.value?.contains(event.target) && !anchor.value?.contains(event.target)) close()
  }

  function stops() {
    return [...(panel.value?.querySelectorAll<HTMLElement>(targets) ?? [])].filter(el =>
      el.tabIndex >= 0 && !el.matches(':disabled') && !el.closest('[hidden], [inert]') &&
      getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden',
    )
  }

  function key(event: KeyboardEvent) {
    if (!current() || event.defaultPrevented || event.isComposing) return
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopImmediatePropagation()
      close()
    } else if (event.key === 'Tab') {
      const items = stops()
      const index = items.findIndex(el => el === document.activeElement)
      if (index >= 0 && (event.shiftKey ? index > 0 : index < items.length - 1)) return
      event.preventDefault()
      const next = (event.shiftKey ? items.at(-1) : items[0]) ?? panel.value
      next?.focus()
    }
  }

  watch(open, (shown, _, cleanup) => {
    if (!shown) return
    home.value = anchor.value?.closest('dialog[open]') ?? document.body
    place.value = { visibility: 'hidden' }
    stack.push(identity)
    const observer = new ResizeObserver(position)
    document.addEventListener('keydown', key)
    document.addEventListener('pointerdown', press)
    window.addEventListener('resize', position)
    window.addEventListener('scroll', position, true)
    cleanup(() => {
      stack.splice(stack.indexOf(identity), 1)
      observer.disconnect()
      document.removeEventListener('keydown', key)
      document.removeEventListener('pointerdown', press)
      window.removeEventListener('resize', position)
      window.removeEventListener('scroll', position, true)
    })
    void nextTick(() => {
      if (!current() || !open.value || !panel.value) return
      if (anchor.value) observer.observe(anchor.value)
      observer.observe(panel.value)
      position()
      void nextTick(() => {
        if (!open.value || !panel.value || !current()) return
        const first = options.first ? panel.value.querySelector<HTMLElement>(options.first) : null
        const target = first ?? stops()[0] ?? panel.value
        target.focus({ preventScroll: true })
      })
    })
  })
  return { open, home, place, close, position }
}
