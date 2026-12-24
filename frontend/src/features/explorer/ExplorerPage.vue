<script setup lang="ts">
import PageHeader from '@/design-system/PageHeader.vue'
import { useI18n } from 'vue-i18n'
import { computed, useTemplateRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import SegmentedControl from '@/design-system/SegmentedControl.vue'
import { Permission, useAuth } from '@/features/auth/useAuth'
import AdvancedExplorer from './AdvancedExplorer.vue'
import CompareExplorer from './CompareExplorer.vue'
import ListExplorer from './ListExplorer.vue'
import SimpleExplorer from './SimpleExplorer.vue'
import { handOver } from '@/lib/prefill'

const { t } = useI18n()

/**
 * The Explorer, in two modes.
 *
 * Simple, the default, is one search box for a number, a SIM or a handset, and what is known about
 * it: its details, what it is bound to, and its history. It replaced three pages - Subscriber
 * lookup, IMSI search and the Relationship explorer - and calls their endpoints, so every lookup is
 * checked and audited exactly as it was. Anyone who could open one of those pages can open it, and
 * it offers only the searches the user may run. Its three tabs are the three ways to ask: about one
 * identifier, about two side by side (IM-12), or about a pasted list of them (IM-09).
 *
 * Advanced is the query builder that was the whole Explorer, unchanged, behind explorer.query.
 *
 * The mode and the tab are in the address (`?mode=advanced`, `?look=list`), so a link, Refresh and Back keep them. No identifier
 * ever is: lookups are POSTed, and what was looked up lives in the page.
 */
type Mode = 'simple' | 'advanced'

const route = useRoute()
const router = useRouter()
const { can, canAny } = useAuth()

const canSimple = computed(() => canAny(Permission.LookupSubscriber, Permission.LookupImsi, Permission.LookupImei))
const canAdvanced = computed(() => can(Permission.ExplorerQuery))

const mode = computed<Mode>({
  get: () => {
    if (!canSimple.value) return 'advanced'
    return route.query['mode'] === 'advanced' && canAdvanced.value ? 'advanced' : 'simple'
  },
  set: (value) => {
    // Replace, not push: switching mode is a choice within the page, and Back leaves the page.
    void router.replace({ query: { ...route.query, mode: value === 'advanced' ? 'advanced' : undefined, part: value === 'advanced' ? 'build' : undefined, look: undefined } })
  },
})

const advanced = useTemplateRef<{ savedCount?: number }>('advanced')
const part = computed(() => {
  const value = route.query['part']
  return value === 'templates' || value === 'saved' ? value : 'build'
})
const LOOKS = ['one', 'two', 'list'] as const
const look = computed(() => LOOKS.find((l) => l === route.query['look']) ?? 'one')
const tabs = computed(() => mode.value === 'simple' ? LOOKS.map((id) => ({ id, label: t(`looks.${id}`), to: { query: { look: id === 'one' ? undefined : id } } })) : [
  { id: 'build', label: t('screens.explorer.build') },
  { id: 'templates', label: t('dashboard.switcher.templates') },
  { id: 'saved', label: t('screens.explorer.myQueries'), count: advanced.value?.savedCount },
].map(item => ({ ...item, to: { query: { mode: 'advanced', part: item.id } } })))

/** From a list or a comparison to the whole answer about one of them; the identifier is handed over in memory. */
function openOne(identifier: string) {
  handOver('explorer', identifier)
  void router.push({ query: {} })
}
const help = computed(() => {
  if (mode.value === 'advanced') return t('screens.explorer.askQuestionsOfCurrentBindingsAndThe')
  return look.value === 'one' ? t('screens.explorer.findOneSubscriberNumberSIMOrHandset') : t(`looks.help.${look.value}`)
})

const modes = [
  { value: 'simple' as const, get label() { return t('screens.explorer.simple') }, get title() { return t('screens.explorer.searchForOneNumberSIMOrHandset') } },
  { value: 'advanced' as const, get label() { return t('dashboard.form.sections.advanced') }, get title() { return t('screens.explorer.buildAQueryOverAllBindingsAnd') } },
]
</script>

<template>
  <div class="flex flex-col gap-5">
    <PageHeader fresh :title="t('nav.explorer')" article="explorer" :tabs="tabs" :tab="mode === 'simple' ? look : part" :help="help">
      <template v-if="canSimple && canAdvanced" #actions>
        <SegmentedControl v-model="mode" :options="modes" :label="t('screens.explorer.explorerMode')" />
      </template>
    </PageHeader>

    <template v-if="mode === 'simple'">
      <SimpleExplorer v-if="look === 'one'" />
      <CompareExplorer v-else-if="look === 'two'" @open="openOne" />
      <ListExplorer v-else @open="openOne" />
    </template>
    <AdvancedExplorer v-else ref="advanced" :tab="part" @build="router.push({ query: { mode: 'advanced', part: 'build' } })" />
  </div>
</template>
