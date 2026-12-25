<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useCaseMarks, type CaseMarkOf, type CaseOrigin, type CaseSubject } from '@/api/cases'
import Button from '@/design-system/Button.vue'
import { Permission, useAuth } from '@/features/auth/useAuth'
import CaseMark from './CaseMark.vue'
import OpenCaseDialog from './OpenCaseDialog.vue'
import WatchDialog from './WatchDialog.vue'

/** What can be done about an identifier wherever it is shown: open a case, or go to the one it has; watch it. */
const props = defineProps<{ subject: CaseSubject; origin: CaseOrigin; /** Known already, from the marks of a whole list. */ mark?: CaseMarkOf | null }>()
const { t } = useI18n()
const { can } = useAuth()
const own = useCaseMarks(() => [props.subject], () => props.mark === undefined && can(Permission.CaseView))
const known = computed(() => props.mark ?? own.data.value?.marks.find((m) => m.subject.value === props.subject.value))
const opening = ref(false)
const watching = ref(false)
</script>

<template>
  <template v-if="can(Permission.CaseView)">
    <CaseMark :mark="known" />
    <template v-if="can(Permission.CaseWork)">
      <Button v-if="!known?.caseId || known.status === 'closed'" size="sm" @click="opening = true">{{ t('cases.open.short') }}</Button>
      <Button v-if="!known?.watchId" size="sm" variant="ghost" @click="watching = true">{{ t('watch.start') }}</Button>
      <OpenCaseDialog :origin="opening ? origin : null" :subjects="[subject]" @close="opening = false" />
      <WatchDialog :subject="watching ? subject : null" @close="watching = false" />
    </template>
  </template>
</template>
