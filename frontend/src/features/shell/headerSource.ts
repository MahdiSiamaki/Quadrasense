import { computed, type InjectionKey, type Ref } from 'vue'
import { Permission, useAuth } from '@/features/auth/useAuth'
import { useFreshness } from '@/features/imports/useImportQueries'

// One observer for the signed-in shell, even when a route swaps its header.
export const headerSource: InjectionKey<ReturnType<typeof useHeaderSource>> = Symbol('header source')
export function useHeaderSource(bare: Ref<boolean>) {
  const { can } = useAuth()
  const allowed = computed(() => !bare.value && can(Permission.ImportView))
  const freshness = useFreshness({ enabled: allowed })
  return computed(() => allowed.value
    ? freshness.data.value?.find(item => item.sourceCode === 'SQM') : undefined)
}
