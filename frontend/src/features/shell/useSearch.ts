import { readonly, ref } from 'vue'

/** Search from anywhere (NF-19): one dialog for the whole app, opened from the sidebar or with Ctrl+K. */
const open = ref(false)

export function useSearch() {
  return { open: readonly(open), show: () => { open.value = true }, hide: () => { open.value = false } }
}
