import { computed, ref } from 'vue'
import releases from './whats-new.json'

/** What's new (IM-24): written once for each release, in both languages, newest first. */
export interface NewsItem { to: string; en: { title: string; text: string }; fa: { title: string; text: string } }
export interface Release { day: string; items: NewsItem[] }

export const RELEASES: readonly Release[] = releases
const STORAGE_KEY = 'sqm.news'
const newest = RELEASES[0]?.day ?? ''

function read(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? ''
  } catch {
    // Storage can be refused; the mark then comes back with the next visit.
    return ''
  }
}
const seen = ref(read())

export function useNews() {
  return {
    /** A release this browser has not opened the page for. */
    unseen: computed(() => newest > seen.value),
    markSeen() {
      seen.value = newest
      try {
        localStorage.setItem(STORAGE_KEY, newest)
      } catch {
        // As above.
      }
    },
  }
}
