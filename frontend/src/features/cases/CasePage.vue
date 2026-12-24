<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useAssignCase, useCase, useCaseMarks, useCaseNote, useCasePeople, useMoveCase, type CaseOutcome, type CaseStatus, type CaseSubject } from '@/api/cases'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import Button from '@/design-system/Button.vue'
import Card from '@/design-system/Card.vue'
import DateText from '@/design-system/DateText.vue'
import Field from '@/design-system/Field.vue'
import FieldInput from '@/design-system/FieldInput.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import Modal from '@/design-system/Modal.vue'
import Notice from '@/design-system/Notice.vue'
import PageHeader from '@/design-system/PageHeader.vue'
import Select from '@/design-system/Select.vue'
import SplitView from '@/design-system/SplitView.vue'
import { formatFull } from '@/lib/format'
import { handOver } from '@/lib/prefill'
import CaseEvidence from './CaseEvidence.vue'
import CaseLog from './CaseLog.vue'
import CaseStatusBadge from './CaseStatus.vue'
import WatchDialog from './WatchDialog.vue'
import { caseNumber, caseTitle } from './words'

/**
 * One case: what it rests on, what happened, and the next step.
 *
 * The buttons are the steps the server allows this person now (`can`). Confirming is never one person's step: whoever
 * proposes it cannot also confirm it, and the page says who the case waits for.
 */
const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const id = computed(() => Number(route.params['id']))
const one = useCase(id)
const data = computed(() => one.data.value)
const people = useCasePeople()

const note = ref('')
const addNote = useCaseNote()
const assign = useAssignCase()
const move = useMoveCase()
async function saveNote() {
  try {
    await addNote.mutateAsync({ id: id.value, text: note.value.trim() })
    note.value = ''
  } catch {
    // Said under the field, with what was typed still in it.
  }
}

/** A step that asks for something first: the outcome, a reason, or only a yes. */
type Step = 'propose' | 'confirm' | 'back' | 'dismiss' | 'close'
const step = ref<Step | null>(null)
const reason = ref('')
const outcome = ref<CaseOutcome>('corrected')
watch(step, (now) => { if (now) { reason.value = ''; outcome.value = 'corrected'; move.reset() } })
const NEEDS_REASON: Step[] = ['back', 'dismiss', 'close']
const TO: Record<Step, CaseStatus> = { propose: 'waiting', confirm: 'closed', back: 'working', dismiss: 'closed', close: 'closed' }
const result = (s: Step): CaseOutcome | null => (s === 'confirm' || s === 'propose' ? 'confirmed' : s === 'dismiss' ? 'dismissed' : s === 'close' ? outcome.value : null)
async function decide() {
  const now = step.value
  if (!now) return
  try {
    await move.mutateAsync({ id: id.value, to: TO[now], outcome: result(now), reason: reason.value.trim() || null })
    step.value = null
  } catch {
    // Said in the dialog, which stays open.
  }
}
const go = (to: CaseStatus) => move.mutate({ id: id.value, to })

const marks = useCaseMarks(() => data.value?.subjects ?? [])
const watching = (subject: CaseSubject) => marks.data.value?.marks.some((m) => m.subject.value === subject.value && m.watchId !== null)
const toWatch = ref<CaseSubject | null>(null)
function explore(value: string) {
  handOver('explorer', value)
  void router.push('/explorer')
}
const daysOpen = computed(() => (data.value ? Math.max(0, Math.floor((Date.now() - Date.parse(data.value.openedAt)) / 86_400_000)) : 0))
</script>

<template>
  <div class="flex flex-col gap-5">
    <PageHeader :title="data ? `${caseNumber(data.id)} · ${caseTitle(data)}` : caseNumber(id)" :parent="{ label: t('nav.cases'), to: '/cases' }" article="cases">
      <template v-if="data" #badge><CaseStatusBadge :status="data.status" :outcome="data.outcome" /></template>
      <template v-if="data?.can.work || data?.can.confirm" #actions>
        <Button v-if="data.kind === 'defect'" size="sm" @click="router.push(`/cases/${data.id}/evidence`)">{{ t('cases.one.makeEvidence') }}</Button>
        <template v-if="data.status === 'waiting' && data.can.confirm">
          <Button size="sm" @click="step = 'back'">{{ t('cases.one.sendBack') }}</Button>
          <Button size="sm" variant="primary" @click="step = 'confirm'">{{ t('cases.one.confirm') }}</Button>
        </template>
        <Button v-if="data.status === 'closed' && data.can.work" size="sm" @click="go('working')">{{ t('cases.one.reopen') }}</Button>
        <template v-if="data.can.work && data.status !== 'closed' && data.status !== 'waiting'">
          <Button v-if="data.status === 'open'" size="sm" @click="go('working')">{{ t('cases.one.start') }}</Button>
          <template v-if="data.kind === 'investigation'">
            <Button size="sm" @click="step = 'dismiss'">{{ t('cases.one.dismiss') }}</Button>
            <Button size="sm" variant="primary" @click="step = 'propose'">{{ t('cases.one.propose') }}</Button>
          </template>
          <template v-else>
            <Button v-if="data.status === 'working'" size="sm" @click="go('sent')">{{ t('cases.one.sent') }}</Button>
            <Button size="sm" variant="primary" @click="step = 'close'">{{ t('cases.one.close') }}</Button>
          </template>
        </template>
      </template>
    </PageHeader>

    <AsyncBoundary :is-loading="one.isPending.value" :is-error="one.isError.value" :error="one.error.value" @retry="one.refetch()">
      <SplitView v-if="data" aside>
        <Notice v-if="data.status === 'waiting'" tone="warning">
          <bdi>{{ data.can.confirm ? t('cases.one.waitsOther', { person: data.proposedBy }) : t('cases.one.waitsMine') }}</bdi>
        </Notice>
        <Card :title="t('cases.one.evidence')">
          <template #subtitle><I18nT keypath="cases.one.evidenceHelp" scope="global"><template #day><DateText :value="data.evidence.asOf" /></template></I18nT></template>
          <CaseEvidence :evidence="data.evidence" />
        </Card>
        <Card :title="t('cases.one.happened')">
          <form v-if="data.can.work" class="mb-4 flex flex-col items-start gap-2 border-b pb-4" @submit.prevent="saveNote">
            <Field v-slot="{ control }" :label="t('cases.one.noteLabel')" :error="addNote.isError.value ? (addNote.error.value as Error | null)?.message : null" class="w-full">
              <FieldInput v-bind="control" v-model="note" dir="auto" :rows="2" maxlength="2000" />
            </Field>
            <Button type="submit" size="sm" :disabled="!note.trim()" :pending="addNote.isPending.value">{{ t('cases.one.save') }}</Button>
          </form>
          <CaseLog :entries="data.log" />
        </Card>

        <template #aside>
          <Card :title="t('cases.one.facts')">
            <dl class="flex flex-col gap-4 text-sm [&_dt]:mb-1 [&_dt]:text-xs [&_dt]:text-[var(--c-text-muted)]">
              <div v-if="data.subjects.length">
                <dt>{{ t('cases.one.about') }}</dt>
                <dd v-for="subject in data.subjects" :key="subject.value" class="flex flex-wrap items-center gap-x-3">
                  <span class="tabular font-medium"><IdentifierText :value="subject.value" :kind="subject.kind" /></span>
                  <Button variant="link" size="sm" @click="explore(subject.value)">{{ t('cases.one.explore') }}</Button>
                  <span v-if="watching(subject)" class="text-xs text-[var(--c-text-secondary)]">{{ t('watch.watching') }}</span>
                  <Button v-else-if="data.can.work && data.status !== 'closed'" variant="link" size="sm" @click="toWatch = subject">{{ t('watch.start') }}</Button>
                </dd>
              </div>
              <div v-if="data.period">
                <dt>{{ t('cases.one.about') }}</dt>
                <dd>
                  <DateText v-if="data.period.to" :value="data.period.from" :to="data.period.to" />
                  <I18nT v-else keypath="cases.since" scope="global"><template #day><DateText :value="data.period.from" /></template></I18nT>
                </dd>
              </div>
              <div>
                <dt id="case-who">{{ t('cases.one.who') }}</dt>
                <dd>
                  <Select
                    v-if="data.can.work && data.status !== 'closed'" aria-labelledby="case-who" :model-value="data.assignee?.id ?? null"
                    :disabled="assign.isPending.value" @update:model-value="assign.mutate({ id: data.id, assigneeId: $event ?? null })"
                  >
                    <option :value="null">{{ t('cases.nobody') }}</option>
                    <option v-for="person in people.data.value?.people ?? []" :key="person.id" :value="person.id">{{ person.name }}</option>
                  </Select>
                  <bdi v-else>{{ data.assignee?.name ?? t('cases.nobody') }}</bdi>
                </dd>
              </div>
              <div>
                <dt>{{ t('cases.one.openedBy') }}</dt>
                <dd><bdi>{{ data.openedBy }}</bdi> · <DateText :value="data.openedAt" /></dd>
              </div>
              <div v-if="data.status !== 'closed'">
                <dt>{{ t('cases.one.age') }}</dt>
                <dd>{{ t('cases.one.days', { n: formatFull(daysOpen) }, daysOpen) }}</dd>
              </div>
              <div v-if="data.reason">
                <dt>{{ t('cases.decide.reason') }}</dt>
                <dd class="text-pretty"><bdi>{{ data.reason }}</bdi></dd>
              </div>
              <div v-if="data.related.length">
                <dt>{{ t('cases.one.related') }}</dt>
                <dd v-for="other in data.related" :key="other.id" class="flex flex-wrap items-center gap-2">
                  <RouterLink :to="`/cases/${other.id}`" class="text-[var(--c-accent)] hover:underline"><bdi dir="ltr">{{ caseNumber(other.id) }}</bdi></RouterLink>
                  <CaseStatusBadge :status="other.status" :outcome="other.outcome" />
                  <span class="text-xs text-[var(--c-text-muted)]"><DateText :value="other.openedAt" /></span>
                </dd>
              </div>
            </dl>
          </Card>
        </template>
      </SplitView>
    </AsyncBoundary>

    <Modal :open="step !== null" :title="step ? t(`cases.decide.${step}Title`) : ''" :description="step ? t(`cases.decide.${step}Text`) : undefined" :busy="move.isPending.value" size="sm" @close="step = null" @submit="decide">
      <div v-if="step" class="flex flex-col gap-4 text-sm">
        <Field v-if="step === 'close'" v-slot="{ control }" :label="t('cases.decide.outcome')">
          <Select v-bind="control" v-model="outcome">
            <option v-for="o in ['corrected', 'accepted', 'notADefect'] as const" :key="o" :value="o">{{ t(`cases.outcome.${o}`) }}</option>
          </Select>
        </Field>
        <Field v-if="NEEDS_REASON.includes(step)" v-slot="{ control }" :label="t('cases.decide.reason')" required>
          <FieldInput v-bind="control" v-model="reason" dir="auto" :rows="3" maxlength="500" :placeholder="t('cases.decide.reasonExample')" />
        </Field>
        <Notice v-if="move.isError.value" tone="danger">{{ (move.error.value as Error | null)?.message }}</Notice>
      </div>
      <template #actions>
        <Button variant="ghost" :disabled="move.isPending.value" @click="step = null">{{ t('actions.cancel') }}</Button>
        <Button v-if="step" type="submit" variant="primary" :pending="move.isPending.value" :disabled="NEEDS_REASON.includes(step) && reason.trim().length < 3">
          {{ t(step === 'back' ? 'cases.one.sendBack' : `cases.one.${step}`) }}
        </Button>
      </template>
    </Modal>
    <WatchDialog :subject="toWatch" @close="toWatch = null" />
  </div>
</template>
