<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { useMarkRead, useNotifications, type Notification, type NotificationKind } from '@/api/notifications'
import Button from '@/design-system/Button.vue'
import DateText from '@/design-system/DateText.vue'
import Icon, { type IconName } from '@/design-system/Icon.vue'
import { usePopover } from '@/design-system/usePopover'
import { formatFull } from '@/lib/format'
import NotificationText from './NotificationText.vue'

/**
 * The bell in every page's header: what happened that this person asked to be told.
 *
 * A press on one opens the page it is about and marks it read. Opening the panel marks nothing: a
 * glance is not an answer, and the count is what brings somebody back.
 */
const { t } = useI18n()
const trigger = ref<HTMLButtonElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const id = useId()
const { open, home, place, close } = usePopover(trigger, panel, { align: 'end', dismissOffscreen: true })

const list = useNotifications()
const mark = useMarkRead()
const items = computed(() => list.data.value?.items ?? [])
const unread = computed(() => list.data.value?.unread ?? 0)
const label = computed(() => (unread.value
  ? t('notifications.unread', { n: formatFull(unread.value) }, unread.value)
  : t('notifications.title')))

const LOOK: Record<NotificationKind, { icon: IconName; colour: string }> = {
  feedLate: { icon: 'clock', colour: 'text-[var(--c-warning-text)]' },
  feedMissing: { icon: 'calendar', colour: 'text-[var(--c-warning-text)]' },
  importFailed: { icon: 'warning', colour: 'text-[var(--c-danger-text)]' },
  importHeld: { icon: 'warning', colour: 'text-[var(--c-warning-text)]' },
  dayFlagged: { icon: 'flag', colour: 'text-[var(--c-warning-text)]' },
  riskReady: { icon: 'check', colour: 'text-[var(--c-success-text)]' },
  planningReady: { icon: 'check', colour: 'text-[var(--c-success-text)]' },
  exportWaiting: { icon: 'download', colour: 'text-[var(--c-accent)]' },
  exportDecided: { icon: 'download', colour: 'text-[var(--c-accent)]' },
  backupOverdue: { icon: 'warning', colour: 'text-[var(--c-danger-text)]' },
  figureReached: { icon: 'bell', colour: 'text-[var(--c-accent)]' },
  reportReady: { icon: 'check', colour: 'text-[var(--c-success-text)]' },
  caseGiven: { icon: 'flag', colour: 'text-[var(--c-accent)]' },
  caseSecond: { icon: 'flag', colour: 'text-[var(--c-warning-text)]' },
  watchChanged: { icon: 'eye', colour: 'text-[var(--c-accent)]' },
  reviewDue: { icon: 'calendar', colour: 'text-[var(--c-warning-text)]' },
}

function follow(item: Notification) {
  if (!item.read) mark.mutate([item.id])
  close(false)
}
</script>

<template>
  <button
    ref="trigger" type="button"
    :aria-label="label" aria-haspopup="dialog" :aria-expanded="open" :aria-controls="open ? id : undefined"
    class="relative -me-1 grid size-[2rem] shrink-0 place-items-center rounded-[var(--radius-md)] text-[var(--c-text-secondary)] hover:bg-[var(--c-surface-hover)] hover:text-[var(--c-text)] aria-expanded:bg-[var(--c-surface-hover)] aria-expanded:text-[var(--c-text)]"
    @click="open = !open"
  >
    <Icon name="bell" :size="18" />
    <span
      v-if="unread"
      class="tabular absolute -end-0.5 -top-0.5 grid h-[1rem] min-w-[1rem] place-items-center rounded-full bg-[var(--c-accent)] px-1 text-2xs leading-none font-semibold text-[var(--c-accent-text)]"
      aria-hidden="true"
    >{{ unread > 9 ? t('notifications.many', { n: formatFull(9) }) : formatFull(unread) }}</span>
  </button>

  <Teleport :to="home">
    <div
      v-if="open" :id="id" ref="panel" role="dialog" tabindex="-1" :aria-label="t('notifications.title')" :style="place"
      class="fixed z-50 flex w-[25rem] flex-col overflow-hidden rounded-[var(--radius-lg)] border bg-[var(--c-surface)] text-base text-[var(--c-text)] shadow-[var(--shadow-md)] transition-[opacity,scale] duration-(--duration-popover) ease-out starting:opacity-0 motion-safe:starting:scale-[0.97]"
    >
      <header class="flex min-h-[2.75rem] items-center justify-between gap-3 border-b px-4 py-1.5">
        <h2 class="text-sm font-semibold">{{ t('notifications.title') }}</h2>
        <Button v-if="unread" variant="link" size="sm" class="-me-2" @click="mark.mutate(null)">{{ t('notifications.markAll') }}</Button>
      </header>

      <div class="max-h-[26rem] min-h-0 overflow-y-auto overscroll-contain">
        <div v-if="list.isPending.value" class="divide-y" aria-busy="true">
          <div v-for="i in 4" :key="i" class="flex h-[3.75rem] items-center px-4">
            <span class="h-3 w-full rounded-full bg-[var(--c-surface-sunken)] motion-safe:animate-pulse" />
          </div>
          <span class="sr-only">{{ t('states.loading') }}</span>
        </div>
        <div v-else-if="list.isError.value" class="flex flex-col items-start gap-2 px-4 py-6">
          <p>{{ t('notifications.failed') }}</p>
          <Button size="sm" @click="list.refetch()">{{ t('states.tryAgain') }}</Button>
        </div>
        <p v-else-if="!items.length" class="px-4 py-8 text-center text-[var(--c-text-secondary)]">{{ t('notifications.empty') }}</p>
        <ul v-else class="divide-y">
          <li v-for="item in items" :key="item.id">
            <RouterLink
              :to="item.to" class="flex gap-3 px-4 py-2.5 hover:bg-[var(--c-surface-hover)] focus-visible:-outline-offset-2"
              @click="follow(item)"
            >
              <Icon :name="LOOK[item.kind].icon" :size="16" class="mt-0.5" :class="LOOK[item.kind].colour" />
              <span class="min-w-0 flex-1">
                <span class="block text-pretty" :class="item.read ? 'text-[var(--c-text-secondary)]' : 'font-medium'">
                  <NotificationText :item="item" />
                </span>
                <span class="mt-0.5 block text-xs text-[var(--c-text-muted)]"><DateText :value="item.raisedAt" as="relative" /></span>
              </span>
              <span v-if="!item.read" class="mt-1.5 size-[0.5rem] shrink-0 rounded-full bg-[var(--c-accent)]">
                <span class="sr-only">{{ t('notifications.new') }}</span>
              </span>
            </RouterLink>
          </li>
        </ul>
      </div>

      <footer class="border-t px-4 py-1.5">
        <RouterLink
          to="/settings/notifications"
          class="inline-flex min-h-[1.5rem] items-center text-xs font-medium text-[var(--c-accent)] hover:underline"
          @click="close(false)"
        >{{ t('notifications.choose') }}</RouterLink>
      </footer>
    </div>
  </Teleport>
</template>
