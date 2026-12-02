import { computed, readonly, ref } from 'vue'

/**
 * Whether the sidebar is open to its full width or collapsed to its rail, and whether the phone's drawer
 * is open (docs/adr/ADR-034-sidebar-navigation.md).
 *
 * Left to itself the sidebar is full width from 1440 px and the rail below, the owner's line: at 1920 px the
 * full sidebar costs the page nothing, because the page stops at 1600 px anyway, while at 1280 px it would
 * take a fifth of the width the dense tables and charts need, where the rail takes 72 px. A person who
 * chooses keeps their choice on this device - the device, not the account, because the right width depends
 * on the screen.
 */
type Preference = 'auto' | 'expanded' | 'rail'

const STORAGE_KEY = 'sqm.sidebar'
const WIDE = '(min-width: 1440px)'

function read(): Preference {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return stored === 'expanded' || stored === 'rail' ? stored : 'auto'
  } catch {
    // Storage can throw in a locked-down browser; the automatic width still works.
    return 'auto'
  }
}

const preference = ref<Preference>(read())

const wideQuery = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(WIDE) : null
const wide = ref(wideQuery?.matches ?? true)
wideQuery?.addEventListener('change', (event) => {
  wide.value = event.matches
})

const rail = computed(() => (preference.value === 'auto' ? !wide.value : preference.value === 'rail'))
const drawerOpen = ref(false)

export function useSidebar() {
  return {
    /** Collapsed to the rail: icons only, each named on hover and to a screen reader. */
    rail,
    drawerOpen: readonly(drawerOpen),
    toggleRail() {
      preference.value = rail.value ? 'expanded' : 'rail'
      try {
        localStorage.setItem(STORAGE_KEY, preference.value)
      } catch {
        // Best effort, as above.
      }
    },
    openDrawer() {
      drawerOpen.value = true
    },
    closeDrawer() {
      drawerOpen.value = false
    },
  }
}
