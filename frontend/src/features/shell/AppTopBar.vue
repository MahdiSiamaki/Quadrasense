<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useAuth, Permission } from '@/features/auth/useAuth'
import { useFreshness } from '@/features/imports/useImportQueries'
import UploadIndicator from '@/features/imports/UploadIndicator.vue'
import { SETTINGS_SECTIONS } from '@/features/settings/sections'
import BrandMark from '@/design-system/BrandMark.vue'
import NavIcon from '@/design-system/NavIcon.vue'
import { formatDate, gregorianTitle } from '@/lib/format'
import { FOOTER_ITEMS, NAV_GROUPS, isCurrent } from './navigation'
import { useSidebar } from './useSidebar'

/**
 * The slim bar above the page (ADR-034): where the person is, and what the system is doing.
 *
 * Breadcrumbs on the reading side - the section, and the page when it is deeper than the section - and on
 * the far side the two pieces of status that must be visible from every page: uploads still running, and
 * the latest day the data goes to. On a phone it also holds the button that opens the drawer, a finger's
 * size and its icon on the page's own edge.
 */
const route = useRoute()
const { t } = useI18n()
const { can } = useAuth()
const { drawerOpen, openDrawer } = useSidebar()

interface Crumb {
  label: string
  to?: string
}

const ITEMS = [...NAV_GROUPS.flatMap((group) => group.items), ...FOOTER_ITEMS]

/** The page's own name: its translated title, a settings section's, or the English one until translated. */
function pageTitle(): string | null {
  const key = route.meta['titleKey'] as string | undefined
  if (key) return t(key)
  const section = SETTINGS_SECTIONS.find((s) => route.path === s.to)
  if (section) return t(`settings.sections.${section.key}`)
  return (route.meta['title'] as string | undefined) ?? null
}

const crumbs = computed<Crumb[]>(() => {
  const section = ITEMS.find((item) => isCurrent(item, route.path))
  const title = pageTitle()
  if (!section) return title ? [{ label: title }] : []

  const sectionLabel = t(`nav.${section.key}`)
  if (route.path === section.to || !title || title === sectionLabel) return [{ label: sectionLabel }]
  return [{ label: sectionLabel, to: section.to }, { label: title }]
})

const freshness = useFreshness({ enabled: computed(() => can(Permission.ImportView)) })
const sqm = computed(() => freshness.data.value?.find((f) => f.sourceCode === 'SQM') ?? null)
const behind = computed(() =>
  sqm.value ? sqm.value.missingBusinessDates.length > 0 || (sqm.value.daysBehind ?? 0) > 45 : false,
)
</script>

<template>
  <!-- z-30: above any in-page sticky layer (z-10 table cells slid over the old top bar on the permission matrix). -->
  <header
    class="sticky top-0 z-30 flex min-h-14 items-center gap-3 border-b bg-[var(--c-surface)]/85 px-5 backdrop-blur-sm lg:min-h-13"
  >
    <button
      type="button"
      class="-ms-3 grid size-11 place-items-center rounded-[var(--radius-md)] text-[var(--c-text-secondary)] hover:bg-[var(--c-surface-hover)] hover:text-[var(--c-text)] lg:hidden"
      :aria-label="t('shell.openNav')"
      :aria-expanded="drawerOpen"
      @click="openDrawer"
    >
      <NavIcon name="menu" />
    </button>
    <RouterLink to="/" class="shrink-0 lg:hidden" :aria-label="t('nav.home')">
      <BrandMark :size="24" />
    </RouterLink>

    <nav :aria-label="t('shell.breadcrumb')" class="min-w-0">
      <ol class="flex min-w-0 items-center gap-1.5 text-sm">
        <li
          v-for="(crumb, index) in crumbs"
          :key="index"
          class="flex min-w-0 items-center gap-1.5"
          :class="index < crumbs.length - 1 ? 'hidden sm:flex' : ''"
        >
          <RouterLink
            v-if="crumb.to"
            :to="crumb.to"
            class="truncate text-[var(--c-text-secondary)] hover:text-[var(--c-text)]"
          >
            {{ crumb.label }}
          </RouterLink>
          <span v-else class="truncate font-medium" aria-current="page">{{ crumb.label }}</span>
          <svg
            v-if="index < crumbs.length - 1"
            viewBox="0 0 24 24"
            width="14"
            height="14"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="shrink-0 text-[var(--c-text-muted)] rtl:-scale-x-100"
            aria-hidden="true"
          >
            <path d="m9 18 6-6-6-6" />
          </svg>
        </li>
      </ol>
    </nav>

    <div class="ms-auto flex items-center gap-3">
      <UploadIndicator />

      <RouterLink
        v-if="sqm?.latestBusinessDate"
        to="/imports"
        class="inline-flex items-center gap-1.5 text-2xs text-[var(--c-text-muted)] hover:text-[var(--c-text-secondary)]"
        :title="`${t('shell.dataThroughTitle', sqm.missingBusinessDates.length)} ${gregorianTitle(sqm.latestBusinessDate)}`"
      >
        <span
          class="size-1.5 rounded-full"
          :style="{ backgroundColor: behind ? 'var(--c-warning)' : 'var(--c-success)' }"
          aria-hidden="true"
        />
        <!-- The words on a wide screen; on a phone the dot alone, its meaning in the title. -->
        <span class="sr-only lg:not-sr-only">{{ t('shell.dataThrough', { date: formatDate(sqm.latestBusinessDate) }) }}</span>
      </RouterLink>
    </div>
  </header>
</template>
