<script setup lang="ts">
import CardFailure from './CardFailure.vue'
import { computed, inject } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import Button from './Button.vue'
import { ApiError } from '@/api/client'

/**
 * The four async states, as one component.
 *
 * Every data surface in the app has to handle loading, empty, error and loaded.
 * Left to individual components, three of those get forgotten and the fourth is
 * a bare spinner. Making it a single contract means a widget cannot be written
 * without deciding what each state looks like.
 *
 * The skeleton deliberately occupies the same height as the loaded content, so
 * the page does not jump when data arrives - measured aggregates take seconds,
 * which is long enough for a layout shift to be genuinely disorienting.
 *
 * What the API says of an error is isolated (`<bdi>`): it is English until step 5 of
 * docs/architecture/22-internationalization.md, and on a Persian page its full stop would jump to the front.
 */
const props = withDefaults(
  defineProps<{
    isLoading: boolean
    isError: boolean
    error?: unknown
    /** True when the request succeeded but returned nothing. */
    isEmpty?: boolean
    /** Left out, it says there is no data for the current filters. */
    emptyMessage?: string
    /** Height reserved for the skeleton, matching the loaded content. */
    minHeight?: string
    /**
     * Space between the blocks of the loaded content.
     *
     * The loaded slot is laid out here, not by the page: content rendered through one
     * `<template v-if>` arrives as several sibling blocks, and the page's own `gap` stops at this
     * component. That is how the Risk page's warning banner, tab bar and card grid came to touch -
     * and the user and role pages, and every other page with more than one block inside.
     */
    gap?: 'none' | 'sm' | 'md' | 'lg'
  }>(),
  {
    isEmpty: false,
    emptyMessage: undefined,
    minHeight: '8rem',
    gap: 'lg',
  },
)

/** Literal class names, so Tailwind finds them. lg is the pages' 20px rhythm. */
const GAPS = { none: '', sm: 'gap-2', md: 'gap-3', lg: 'gap-5' } as const

/**
 * The skeleton's height is reserved only while there is no content: once loaded, the content
 * decides. Reserving it always left a blank band under short content - under a card's pagination
 * bar, for one.
 */
const card = inject('dashboard-card', false)
const skeletonRows = inject('dashboard-skeleton-rows', 5)
const loaded = computed(() => !props.isLoading && !props.isError && !props.isEmpty)

defineEmits<{ retry: [] }>()

const { t } = useI18n()

function errorTitle(error: unknown): string {
  if (error instanceof ApiError) return error.problem?.title ?? t('states.requestFailed')
  return t('states.somethingWrong')
}

function errorDetail(error: unknown): string | null {
  if (error instanceof ApiError) {
    const fieldMessages = error.fieldErrors.map((e) => e.message)
    if (fieldMessages.length) return fieldMessages.join(' ')
    return error.problem?.detail ?? null
  }
  return null
}

/** Shown so a user can quote it to support. Never a stack trace. */
function correlationId(error: unknown): string | null {
  return error instanceof ApiError ? error.correlationId : null
}
</script>

<template>
  <div
    :style="{ minHeight: loaded ? undefined : props.minHeight }"
    :class="['relative flex flex-col', GAPS[props.gap]]"
  >
    <div v-if="card && isLoading" data-card-loading class="flex h-full animate-pulse flex-col justify-evenly gap-4 py-2" aria-busy="true">
      <div v-for="i in skeletonRows" :key="i" class="h-3 rounded bg-[var(--c-surface-sunken)]" />
      <span class="sr-only">{{ t('states.loading') }}</span>
    </div>
    <CardFailure v-else-if="card && isError" @retry="$emit('retry')" />

    <!-- Loading -->
    <div v-else-if="isLoading" class="animate-pulse space-y-2 p-1" aria-busy="true" aria-live="polite">
      <slot name="skeleton">
        <div class="h-3 w-1/3 rounded bg-[var(--c-surface-sunken)]" />
        <div class="h-3 w-2/3 rounded bg-[var(--c-surface-sunken)]" />
        <div class="h-3 w-1/2 rounded bg-[var(--c-surface-sunken)]" />
      </slot>
      <span class="sr-only">{{ t('states.loading') }}</span>
    </div>

    <!-- Error -->
    <div
      v-else-if="isError"
      class="flex flex-col items-start gap-2 rounded-[var(--radius-md)] border border-[var(--c-danger)] bg-[var(--c-danger-subtle)] p-4"
      role="alert"
    >
      <p class="text-sm font-semibold text-[var(--c-text)]">
        <bdi>{{ errorTitle(error) }}</bdi>
      </p>
      <p v-if="errorDetail(error)" class="text-xs text-[var(--c-text-secondary)]">
        <bdi>{{ errorDetail(error) }}</bdi>
      </p>
      <p v-if="correlationId(error)" class="font-mono text-2xs text-[var(--c-text-muted)]">
        <I18nT keypath="states.reference" scope="global"><template #id><bdi dir="ltr">{{ correlationId(error) }}</bdi></template></I18nT>
      </p>
      <!-- The design-system button: same radius, height and states as every other one. -->
      <Button size="sm" class="mt-1" @click="$emit('retry')">{{ t('states.tryAgain') }}</Button>
    </div>

    <!-- Empty -->
    <div
      v-else-if="isEmpty"
      class="flex h-full flex-col items-center justify-center gap-1 text-center"
      :class="card ? 'py-3' : 'py-8'"
    >
      <p class="text-sm text-[var(--c-text-secondary)]"><bdi>{{ emptyMessage ?? t('states.empty') }}</bdi></p>
      <slot name="empty-action" />
    </div>

    <!-- Loaded -->
    <slot v-else />
  </div>
</template>
