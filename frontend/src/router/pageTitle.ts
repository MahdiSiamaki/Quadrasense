import { shallowRef } from 'vue'
import type { RouteLocationNormalized } from 'vue-router'
import { i18n } from '@/i18n'

/**
 * A name a page gives itself once its own words have loaded - an article's title - for the address it is at. Kept with
 * the address, so the next page's tab never carries it while the old page is still unmounting.
 */
export const ownTitle = shallowRef<{ path: string; title: string } | null>(null)

/** A page's name in the page's language: its tab's, and the last of its breadcrumbs. */
export function pageTitle(page: Pick<RouteLocationNormalized, 'meta'> & Partial<Pick<RouteLocationNormalized, 'path'>>): string | null {
  if (ownTitle.value && ownTitle.value.path === page.path) return ownTitle.value.title
  const key = page.meta['titleKey'] as string | undefined
  return key ? i18n.global.t(key) : null
}
