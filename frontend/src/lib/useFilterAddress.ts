import { computed, inject, ref, watch, type Ref, type WatchSource } from 'vue'
import { routeLocationKey, routerKey, type LocationQuery, type LocationQueryRaw } from 'vue-router'

type Value = string | boolean | number
interface Parameter {
  read: (query: LocationQuery, key: string) => void
  write: () => string | undefined
}

/** The supplied ref starts at the page default. Only declared parameters can leave the page. */
export function param<T extends Value>(
  field: Ref<T>,
  choices?: readonly T[] | ((value: T) => boolean),
  alias?: string,
): Parameter {
  const initial = field.value
  return {
    read(query, key) {
      const raw = query[key] ?? (alias ? query[alias] : undefined)
      if (typeof raw !== 'string' || !raw.trim()) { field.value = initial; return }
      let value: Value = raw.trim()
      if (typeof initial === 'boolean') {
        if (value !== 'false' && value !== 'true') { field.value = initial; return }
        value = value === 'true'
      } else if (typeof initial === 'number') {
        if (!/^[1-9]\d{0,8}$/.test(value)) { field.value = initial; return }
        value = Number(value)
      }
      const accepted = !choices || (typeof choices === 'function' ? choices(value as T) : choices.includes(value as T))
      field.value = accepted ? value as T : initial
    },
    write: () => field.value === initial ? undefined : String(field.value),
  }
}

interface Options {
  page?: Ref<number>
  privateFilters?: WatchSource[]
  keep?: string[]
  scope?: string
  restore?: () => void
}

/** One allowlist in both directions. Never spread a previous query into a filter change.
 * A route switch reaches watchers before unmount, so only write on the originating path.
 */
export function useFilterAddress(fields: Record<string, Parameter>, options: Options = {}) {
  const route = inject(routeLocationKey, null)
  const router = inject(routerKey, null)
  const path = route?.path
  const scope = options.scope && route?.query[options.scope]
  const active = () => route?.path === path && (!options.scope || route?.query[options.scope] === scope)
  const entries = Object.entries(fields)
  const page = options.page && param(options.page)
  const filters = computed(() => {
    const query: Record<string, string> = {}
    for (const [key, field] of entries) {
      const value = field.write()
      if (value !== undefined) query[key] = value
    }
    return query
  })
  const address = computed(() => {
    const query = { ...filters.value }
    const current = page?.write()
    if (current) query.page = current
    return query
  })
  let restoring = false
  if (options.page) {
    watch([filters, ...(options.privateFilters ?? [])], () => {
      if (!restoring) options.page!.value = 1
    }, { flush: 'sync' })
  }
  function navigate(query: LocationQueryRaw, push = false) {
    if (!route || !router || (entries.length && !active())) return
    const location = { query, hash: route.hash }
    if (push) void router.push(location)
    else void router.replace(location)
  }
  function matches(query: LocationQuery) {
    return route && Object.keys(query).length === Object.keys(route.query).length
      && Object.keys(query).every(k => query[k] === route.query[k])
  }
  function write() {
    if (!route || !active()) return
    const query: LocationQuery = { ...address.value }
    for (const key of options.keep ?? []) if (route.query[key] !== undefined) query[key] = route.query[key]
    if (!matches(query)) navigate(query)
  }
  if (route && entries.length) {
    watch(() => route.query, query => {
      if (!active() || matches(address.value)) return
      restoring = true
      try {
        for (const [key, field] of entries) field.read(query, key)
        options.restore?.()
        page?.read(query, 'page')
      } finally { restoring = false }
      write()
    }, { immediate: true })
    watch(address, write)
  }
  return { address, navigate }
}

/** Keep drafts out of requests, including when another field changes in the meantime. */
export function useFilterText(value: Ref<string>, exact = false) {
  const draft = ref(value.value)
  function apply() { value.value = draft.value.trim() }
  watch(value, text => { draft.value = text }, { flush: 'sync' })
  if (!exact) watch(draft, (_, __, clean) => {
    const timer = setTimeout(apply, 300)
    clean(() => clearTimeout(timer))
  })
  return { draft, apply }
}
