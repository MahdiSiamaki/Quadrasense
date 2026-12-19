import type { Router, RouterScrollBehavior } from 'vue-router'

// A child opened from a filtered list can return through the actual history entry.
// A shared link has no such entry and keeps the ordinary parent address.
export function returnToList(event: MouseEvent, router: Router, path: string) {
  if (event.defaultPrevented || event.button || event.altKey || event.ctrlKey || event.shiftKey || event.metaKey) return
  const previous = router.options.history.state.back
  if (typeof previous !== 'string' || router.resolve(previous).path !== path) return
  event.preventDefault()
  router.back()
}

let navigation = 0

export const scrollBehavior: RouterScrollBehavior = (to, from, saved) => {
  const turn = ++navigation
  if (!saved) {
    if (to.hash) {
      const target = document.getElementById(to.hash.slice(1))
      if (target) return { el: target, top: parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0 }
    }
    const sameTab = ['tab', 'part', 'mode'].every(key => to.query[key] === from.query[key])
    if (to.path === from.path && sameTab) return false
    return { top: 0 }
  }

  // The result may come from cache, or its rows may arrive after the router has finished.
  const destination = saved
  const fits = () => document.documentElement.scrollHeight >= destination.top + window.innerHeight
  if (!saved.top || fits()) return saved
  return new Promise(resolve => {
    const observer = new ResizeObserver(() => {
      if (turn !== navigation || fits()) finish()
    })
    const timer = window.setTimeout(finish, 1000)
    function finish() {
      observer.disconnect()
      window.clearTimeout(timer)
      resolve(turn === navigation ? destination : false)
    }
    observer.observe(document.body)
  })
}
