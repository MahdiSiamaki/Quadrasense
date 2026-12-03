<script setup lang="ts">
import { computed } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { formatFull } from '@/lib/format'

/**
 * Paging for a table.
 *
 * States the range and the total in words - "1–25 of 312" - rather than only offering arrows.
 * On an access-review screen the total is itself information: "312 users" is the answer to a
 * question somebody is about to ask, and a bare pair of arrows hides it.
 *
 * Page numbers are not rendered as a strip of buttons. With a few hundred rows that strip is
 * either truncated with ellipses nobody reads or long enough to wrap, and neither beats
 * previous/next plus an honest range.
 */
const props = defineProps<{
  page: number
  pageSize: number
  total: number
  /** Dims the controls during a refetch without collapsing the layout. */
  loading?: boolean
}>()

const emit = defineEmits<{ 'update:page': [page: number] }>()

const { t } = useI18n()

const lastPage = computed(() => Math.max(1, Math.ceil(props.total / props.pageSize)))
const first = computed(() => (props.total === 0 ? 0 : (props.page - 1) * props.pageSize + 1))
const last = computed(() => Math.min(props.page * props.pageSize, props.total))

const buttonClass =
  'rounded-[var(--radius-md)] border px-2 py-1 text-xs font-medium ' +
  'transition-[background-color,scale] duration-(--duration-press) ease-out motion-safe:enabled:active:scale-[0.97] ' +
  'enabled:hover:bg-[var(--c-surface-hover)] disabled:cursor-not-allowed disabled:opacity-40'
</script>

<template>
  <div
    class="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-2.5 transition-opacity"
    :class="loading ? 'opacity-60' : ''"
  >
    <p class="tabular text-xs text-[var(--c-text-muted)]">
      <template v-if="total === 0">{{ t('pagination.none') }}</template>
      <!-- formatFull, not toLocaleString(): the language's grouping on every browser, not the browser's own. -->
      <I18nT v-else keypath="pagination.of" scope="global">
        <template #range><span class="font-medium text-[var(--c-text-secondary)]">{{ t('pagination.range', { first: formatFull(first), last: formatFull(last) }) }}</span></template>
        <template #total>{{ formatFull(total) }}</template>
      </I18nT>
    </p>

    <nav class="flex items-center gap-1.5" :aria-label="t('pagination.label')">
      <button
        type="button"
        :class="buttonClass"
        :disabled="page <= 1"
        @click="emit('update:page', page - 1)"
      >
        {{ t('pagination.previous') }}
      </button>
      <span class="tabular px-1 text-xs text-[var(--c-text-muted)]">
        {{ t('pagination.page', { page: formatFull(page), last: formatFull(lastPage) }) }}
      </span>
      <button
        type="button"
        :class="buttonClass"
        :disabled="page >= lastPage"
        @click="emit('update:page', page + 1)"
      >
        {{ t('pagination.next') }}
      </button>
    </nav>
  </div>
</template>
