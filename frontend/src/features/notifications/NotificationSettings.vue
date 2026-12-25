<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useNotificationChoices, useSaveNotificationChoices, type NotificationKind } from '@/api/notifications'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import Card from '@/design-system/Card.vue'
import Notice from '@/design-system/Notice.vue'
import PageHeader from '@/design-system/PageHeader.vue'
import Toggle from '@/design-system/Toggle.vue'
import FigureAlertList from './FigureAlertList.vue'

/**
 * What the bell tells this person. A choice applies at once, as on Appearance: no Save button.
 *
 * Only what their permissions let them be told is offered, so nobody is shown a switch for a page
 * they cannot open.
 */
const { t } = useI18n()
const choices = useNotificationChoices()
const save = useSaveNotificationChoices()

const GROUPS: { key: string; kinds: NotificationKind[] }[] = [
  { key: 'file', kinds: ['feedLate', 'feedMissing', 'importFailed', 'importHeld', 'dayFlagged'] },
  { key: 'runs', kinds: ['riskReady', 'planningReady', 'reportReady', 'figureReached'] },
  { key: 'cases', kinds: ['caseGiven', 'caseSecond', 'watchChanged'] },
  { key: 'approvals', kinds: ['exportWaiting', 'exportDecided'] },
  { key: 'system', kinds: ['backupOverdue', 'reviewDue'] },
]

const on = computed(() => new Map((choices.data.value?.kinds ?? []).map((k) => [k.kind, k.on])))
const groups = computed(() => GROUPS
  .map((group) => ({ ...group, kinds: group.kinds.filter((kind) => on.value.has(kind)) }))
  .filter((group) => group.kinds.length))

function choose(kind: NotificationKind, wanted: boolean) {
  const off = [...on.value].filter(([k, isOn]) => (k === kind ? !wanted : !isOn)).map(([k]) => k)
  save.mutate(off)
}
</script>

<template>
  <div class="flex flex-col gap-5">
    <PageHeader :title="t('settings.sections.notifications')" article="account" :help="t('notifications.help')" />
    <AsyncBoundary
      :is-loading="choices.isPending.value" :is-error="choices.isError.value" :error="choices.error.value"
      min-height="16rem" @retry="choices.refetch()"
    >
      <Notice v-if="save.isError.value" tone="danger">{{ t('notifications.notSaved') }}</Notice>
      <Card v-for="group in groups" :key="group.key" :title="t(`notifications.groups.${group.key}`)">
        <div class="flex max-w-[44rem] flex-col gap-4">
          <Toggle
            v-for="kind in group.kinds" :key="kind"
            :model-value="on.get(kind)!" :label="t(`notifications.kinds.${kind}.name`)"
            :description="t(`notifications.kinds.${kind}.when`)"
            @update:model-value="choose(kind, $event)"
          />
        </div>
      </Card>
    </AsyncBoundary>
    <FigureAlertList />
  </div>
</template>
