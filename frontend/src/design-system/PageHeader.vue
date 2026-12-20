<script setup lang="ts">
import { inject, onBeforeUnmount, onMounted, onUpdated, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import AppTopBar from '@/features/shell/AppTopBar.vue'
import { returnToList } from '@/router/scroll'
import type { ArticleId } from '@/features/help/articles'
import HeaderActions from './HeaderActions.vue'
import Tabs, { type Tab } from './Tabs.vue'
import Icon from './Icon.vue'
import HelpTip from './HelpTip.vue'

defineProps<{
  title: string
  parent?: { label: string; to: string }
  fresh?: boolean
  help?: string | null
  article?: ArticleId
  tabs?: readonly Tab[]
  tab?: string
}>()
const { t } = useI18n()
const router = useRouter()
const host = inject('page-header-host', false)
const header = ref<HTMLElement>()
const name = ref<HTMLElement>()
const clipped = ref(false)

function measure() {
  const block = header.value
  if (name.value) clipped.value = name.value.scrollWidth > name.value.clientWidth
  if (block?.offsetHeight) document.documentElement.style.setProperty('--header-h', block.offsetHeight + 'px')
}
const size = new ResizeObserver(measure)
onMounted(() => {
  if (header.value) size.observe(header.value)
  if (name.value) size.observe(name.value)
  measure()
})
onUpdated(measure)
onBeforeUnmount(() => {
  size.disconnect()
  document.documentElement.style.removeProperty('--header-h')
})
</script>

<template>
  <Teleport defer :disabled="!host" :to="host ? '#page-header' : 'body'">
    <header ref="header" data-page-header class="relative">
      <div aria-hidden="true" class="absolute inset-0 -z-1 border-b bg-[var(--c-surface)]/90 backdrop-blur-sm" />
      <AppTopBar :fresh="fresh" :class="{ 'pt-[0.375rem]': tabs?.length }">
        <nav v-if="parent" :aria-label="t('shell.breadcrumb')" class="-me-1 hidden shrink-0 items-center gap-2 sm:flex">
          <RouterLink v-slot="{ href, navigate }" custom :to="parent.to">
            <a
              :href="href" class="inline-flex min-h-[1.5rem] items-center text-[length:var(--text-page)] text-[var(--c-text-secondary)] hover:text-[var(--c-accent)]"
              @click="returnToList($event, router, parent.to); if (!$event.defaultPrevented) navigate($event)"
            >{{ parent.label }}</a>
          </RouterLink>
          <Icon name="next" class="text-[var(--c-text-muted)]" />
        </nav>
        <div class="me-auto flex min-w-0 items-center gap-1.5">
          <h1 class="min-w-0 text-[length:var(--text-page)] font-semibold tracking-tight">
            <bdi ref="name" class="truncate-name" :title="clipped ? title : undefined">{{ title }}</bdi>
          </h1>
          <HelpTip v-if="(help || $slots.help) && article" :label="title" :text="help ?? ''" :article="article">
            <slot name="help">{{ help }}</slot>
          </HelpTip>
          <slot name="badge" />
        </div>
        <template #actions>
          <HeaderActions v-if="$slots.actions"><slot name="actions" /></HeaderActions>
        </template>
      </AppTopBar>
      <Tabs
        v-if="tabs?.length" :tabs="tabs" :model-value="tab ?? tabs[0]!.id" :label="title"
        class="mx-auto w-full max-w-[1600px] px-5"
      />
    </header>
  </Teleport>
</template>
