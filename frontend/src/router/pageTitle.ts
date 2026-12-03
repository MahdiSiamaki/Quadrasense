import type { RouteLocationNormalized } from 'vue-router'
import { i18n } from '@/i18n'

/** A page's name in the page's language: its tab's, and the last of its breadcrumbs. */
export function pageTitle(page: Pick<RouteLocationNormalized, 'meta'>): string | null {
  const key = page.meta['titleKey'] as string | undefined
  return key ? i18n.global.t(key) : null
}
