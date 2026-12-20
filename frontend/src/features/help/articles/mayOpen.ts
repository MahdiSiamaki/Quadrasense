import { useRouter } from 'vue-router'
import { useAuth } from '@/features/auth/useAuth'

/**
 * Whether this person may open a page, as the router's guard decides: every route on the way to it lets them in. An
 * article names a page as a link only for those who may (W10, item 8); anyone else reads the name.
 */
export function useMayOpen() {
  const router = useRouter()
  const { can } = useAuth()
  return (to: string): boolean => {
    const route = router.resolve(to)
    if (!route.matched.length || route.matched.some((r) => r.path.includes(':pathMatch'))) return false
    return route.matched.every((r) => {
      const one = r.meta['permission'] as string | undefined
      const any = r.meta['anyPermission'] as readonly string[] | undefined
      return (!one || can(one)) && (!any || any.some((p) => can(p)))
    })
  }
}
