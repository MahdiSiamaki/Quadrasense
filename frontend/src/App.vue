<script setup lang="ts">
import { headerSource, useHeaderSource } from '@/features/shell/headerSource'
import { RouterView, useRoute } from 'vue-router'
import { computed, defineAsyncComponent, provide, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAuth } from '@/features/auth/useAuth'
import { useNotes } from '@/api/notes'
import { adoptAppearance, releaseAppearance } from '@/lib/appearance'
import { setChartNotes } from '@/lib/chart-notes'
import AppSidebar from '@/features/shell/AppSidebar.vue'
import SearchDialog from '@/features/shell/SearchDialog.vue'
import { useSidebar } from '@/features/shell/useSidebar'
import { reading, closeArticle } from '@/features/help/articles'

const HelpPanel = defineAsyncComponent(() => import('@/design-system/HelpPanel.vue'))

provide('page-header-host', true)
const route = useRoute()
watch(() => route.path, () => closeArticle(false))
const { t } = useI18n()
const { user } = useAuth()
const { rail, drawerOpen, closeDrawer } = useSidebar()

/*
  The account's look, when the person is known. On the id and not the whole user: the user is
  fetched again every so often, and that must not put back a look that is being changed right now.
*/
watch(
  () => user.value?.id ?? null,
  (id) => {
    if (id === null) releaseAppearance()
    else adoptAppearance(id, user.value?.appearance ?? null)
  },
  { immediate: true },
)

/**
 * Routes that render themselves whole, without the application shell.
 *
 * Sign-in and the forced password change are both states in which the navigation would be
 * actively misleading: one has no session behind it, and the other has a session the API refuses
 * every request from until the password is changed.
 */
const bare = computed(() => route.meta['chrome'] === false)
provide(headerSource, useHeaderSource(bare))

// The notes on days, once for every chart (lib/chart-notes).
const notes = useNotes({ enabled: () => !bare.value && user.value !== null })
watch(notes.data, (list) => setChartNotes(list ?? []), { immediate: true })

/*
  The phone's drawer is a native <dialog>, as Modal is: showModal() gives focus trapping, the page
  behind made inert, Escape to close and focus returned to the menu button, for nothing. A click on
  the backdrop lands on the dialog itself, and closes it; going anywhere closes it too.
*/
const drawer = ref<HTMLDialogElement | null>(null)

watch(drawerOpen, (open) => {
  const element = drawer.value
  if (!element) return
  if (open && !element.open) element.showModal()
  if (!open && element.open) element.close()
})

watch(
  () => route.fullPath,
  () => closeDrawer(),
)

function onDrawerClick(event: MouseEvent) {
  if (event.target === drawer.value) closeDrawer()
}
</script>

<template>
  <!-- Login and the forced password change own the whole viewport. -->
  <RouterView v-if="bare" />

  <div v-else class="flex min-h-dvh">
    <a
      href="#main"
      class="sr-only z-50 rounded-[var(--radius-md)] bg-[var(--c-surface)] px-3 py-2 text-sm font-medium shadow-[var(--shadow-md)] focus:not-sr-only focus:fixed focus:start-3 focus:top-3"
    >
      {{ t('shell.skip') }}
    </a>

    <!--
      The sidebar (ADR-034, approved by the owner on 2026-12-02), in place of the single top bar.
      Docked from the large breakpoint up: full width at 1440 px and over, where it costs the page
      nothing because the page stops at 1600 px anyway, and the 72 px rail below, so the dense tables
      and wide charts keep their width. z-40: above any in-page sticky layer.

      Not overflow-hidden: the account menu opens beside the sidebar, past this edge. What could spill
      while the width changes clips itself instead - the brand row and the account button, and every
      label truncates.
    -->
    <aside
      class="sticky top-0 z-40 hidden h-dvh shrink-0 border-e lg:block motion-safe:transition-[width] motion-safe:duration-(--duration-dialog) motion-safe:ease-out"
      :class="rail ? 'w-18' : 'w-66'"
    >
      <AppSidebar mode="docked" />
    </aside>

    <dialog
      ref="drawer"
      class="m-0 me-auto h-dvh max-h-none w-[min(18.75rem,85vw)] max-w-none border-e bg-[var(--c-surface)] p-0 text-[var(--c-text)] backdrop:bg-black/40 backdrop:backdrop-blur-[1px] lg:hidden"
      :aria-label="t('nav.main')"
      @close="closeDrawer"
      @click="onDrawerClick"
    >
      <AppSidebar mode="drawer" @close="closeDrawer" />
    </dialog>

    <main id="main" tabindex="-1" class="min-w-0 flex-1 focus:outline-none fullscreen:overflow-auto fullscreen:bg-[var(--c-canvas)]">
      <div id="page-header" class="sticky top-0 z-30" />
      <div data-page-content class="mx-auto w-full max-w-[1600px] px-5 pt-[1.25rem] pb-[2rem]">
        <RouterView v-slot="{ Component }">
          <Suspense>
            <component :is="Component" />
          </Suspense>
        </RouterView>
      </div>
    </main>
    <HelpPanel v-if="reading" />
    <SearchDialog v-if="user" />
  </div>
</template>
