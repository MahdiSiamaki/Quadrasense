<script setup lang="ts">
import Notice from '@/design-system/Notice.vue'
import Field from '@/design-system/Field.vue'
import Search from '@/design-system/Search.vue'
import Select from '@/design-system/Select.vue'
/**
 * Who a dashboard is shared with (ADR-016 §9). Shown only to whoever may share it - its owner with
 * dashboard.share, or dashboard.manage - and every change is checked again by the server.
 *
 * What sharing is, said where it happens: a grant shares the arrangement, never data. Each person
 * sees each widget only with their own permissions; an editor grant edits only with dashboard.edit,
 * and nobody but the owner can widen access. A copied link is a link: it grants nothing.
 */
import { computed, ref, watch } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import {
  useAddGrant,
  useDashboardGrants,
  useRemoveGrant,
  useShareDirectory,
  useUpdateGrant,
  type DashboardDetail,
  type ShareSubject,
} from '@/api/dashboards'
import Button from '@/design-system/Button.vue'
import DateText from '@/design-system/DateText.vue'
import Modal from '@/design-system/Modal.vue'
import SegmentedControl from '@/design-system/SegmentedControl.vue'
import { formatFull } from '@/lib/format'
import { problemText } from './apiProblem'

const props = defineProps<{ open: boolean; dashboard: DashboardDetail }>()
const emit = defineEmits<{ close: [] }>()

const { t } = useI18n()

const grants = useDashboardGrants(() => props.dashboard.id, () => props.open)
const add = useAddGrant()
const update = useUpdateGrant()
const remove = useRemoveGrant()

const term = ref('')
const debounced = ref('')
let timer: ReturnType<typeof setTimeout> | null = null
watch(term, (value) => {
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => (debounced.value = value.trim()), 300)
})

const directory = useShareDirectory(debounced, () => props.open)
const level = ref<'viewer' | 'editor'>('viewer')
const error = ref<unknown>(null)
const copied = ref(false)

watch(
  () => props.open,
  (open) => {
    if (!open) return
    term.value = ''
    debounced.value = ''
    level.value = 'viewer'
    error.value = null
    copied.value = false
  },
)

const granted = computed(() => new Set((grants.data.value?.grants ?? []).map((g) => `${g.subjectType}:${g.subjectId}`)))

const candidates = computed<ShareSubject[]>(() => {
  const d = directory.data.value
  if (!d || !term.value.trim()) return []
  return [...d.users, ...d.roles].filter((s) => !granted.value.has(`${s.type}:${s.id}`))
})

const atLimit = computed(() => (grants.data.value?.grants.length ?? 0) >= (grants.data.value?.maxGrants ?? Infinity))
const busy = computed(() => add.isPending.value || update.isPending.value || remove.isPending.value)

async function share(subject: ShareSubject) {
  error.value = null
  try {
    await add.mutateAsync({ dashboardId: props.dashboard.id, subjectType: subject.type, subjectId: subject.id, level: level.value })
    term.value = ''
  } catch (e) {
    error.value = e
  }
}

async function changeLevel(grantId: number, next: 'viewer' | 'editor') {
  error.value = null
  try {
    await update.mutateAsync({ dashboardId: props.dashboard.id, grantId, level: next })
  } catch (e) {
    error.value = e
  }
}

async function revoke(grantId: number) {
  error.value = null
  try {
    await remove.mutateAsync({ dashboardId: props.dashboard.id, grantId })
  } catch (e) {
    error.value = e
  }
}

async function copyLink() {
  const url = `${window.location.origin}/dashboards/${props.dashboard.id}`
  try {
    await navigator.clipboard.writeText(url)
    copied.value = true
  } catch {
    copied.value = false
  }
}

const levels = computed(() => [
  { value: 'viewer' as const, label: t('dashboard.sharing.canView') },
  { value: 'editor' as const, label: t('dashboard.sharing.canEdit') },
])
</script>

<template>
  <Modal :open="open" size="lg" :title="t('dashboard.sharing.title', { name: dashboard.name })" :busy="false" @close="emit('close')">
    <div class="flex flex-col gap-4 text-sm">
      <I18nT keypath="dashboard.sharing.what" tag="p" class="text-xs text-[var(--c-text-secondary)]" scope="global">
        <template #canEdit><strong>{{ t('dashboard.sharing.canEdit') }}</strong></template>
      </I18nT>

      <div class="flex flex-col gap-2">
        <Field :label="t('dashboard.sharing.add')" control-id="share-search">
          <div class="flex flex-wrap items-center gap-2">
            <Search
              id="share-search"
              v-model="term"
              :placeholder="t('dashboard.sharing.placeholder')"
              :dir="term ? 'auto' : undefined"
              :disabled="atLimit"
              @keydown.enter.prevent
              outer-class="min-w-[min(18rem,100%)] flex-1"
            />
            <SegmentedControl v-model="level" :options="levels" :label="t('dashboard.sharing.newLevel')" />
          </div>
        </Field>
        <p v-if="atLimit" class="text-xs text-[var(--c-warning-text)]">
          {{ t('dashboard.sharing.full', { max: formatFull(grants.data.value?.maxGrants ?? 0) }) }}
        </p>
        <p v-else-if="term.trim().length === 1" class="text-2xs text-[var(--c-text-muted)]">{{ t('dashboard.sharing.typeMore') }}</p>

        <ul v-if="candidates.length" class="max-h-48 overflow-y-auto overscroll-contain rounded-[var(--radius-md)] border" :aria-label="t('dashboard.sharing.matches')">
          <li v-for="s in candidates" :key="`${s.type}:${s.id}`" class="flex items-center gap-2 border-b px-3 py-1.5 last:border-b-0">
            <span class="min-w-0 flex-1">
              <span class="block"><bdi class="truncate-name">{{ s.name }}</bdi></span>
              <span class="block text-2xs text-[var(--c-text-muted)]">
                <template v-if="s.type === 'role'">{{ t('dashboard.sharing.roleNote') }}</template>
                <bdi v-else>{{ s.detail }}</bdi>
              </span>
            </span>
            <Button size="sm" :pending="add.isPending.value" :disabled="busy" @click="share(s)">{{ t('actions.share') }}</Button>
          </li>
        </ul>
        <p v-else-if="debounced && directory.isFetched.value && !directory.isFetching.value" class="text-xs text-[var(--c-text-muted)]">
          {{ t('dashboard.sharing.noMatch', { query: debounced }) }}
        </p>
      </div>

      <div class="flex flex-col gap-2">
        <h3 class="text-xs font-medium text-[var(--c-text-secondary)]">{{ t('dashboard.sharing.sharedWith') }}</h3>
        <p v-if="grants.isPending.value" class="text-xs text-[var(--c-text-muted)]">{{ t('dashboard.sharing.loading') }}</p>
        <p v-else-if="!grants.data.value?.grants.length" class="text-xs text-[var(--c-text-muted)]">{{ t('dashboard.sharing.nobody') }}</p>
        <ul v-else class="rounded-[var(--radius-md)] border" :aria-label="t('dashboard.sharing.grants')">
          <li v-for="g in grants.data.value.grants" :key="g.id" class="flex flex-wrap items-center gap-2 border-b px-3 py-2 last:border-b-0">
            <span class="min-w-0 flex-1">
              <span class="block"><bdi class="truncate-name">{{ g.subjectName }}</bdi></span>
              <span class="block text-2xs text-[var(--c-text-muted)]">
                <template v-if="g.subjectType === 'role'">{{ t('dashboard.sharing.role') }}</template>
                <bdi v-else>{{ g.subjectDetail }}</bdi>
                ·
                <I18nT :keypath="g.grantedBy ? 'dashboard.sharing.sinceBy' : 'dashboard.sharing.since'" scope="global">
                  <template #when><DateText :value="g.grantedAt" as="datetime" /></template>
                  <template #who><bdi>{{ g.grantedBy }}</bdi></template>
                </I18nT>
              </span>
            </span>
            <Field
              :label="t('dashboard.sharing.levelFor', { name: g.subjectName })"
              :control-id="`grant-level-${g.id}`"
              hide-label
            >
              <Select
                :id="`grant-level-${g.id}`"
                :model-value="g.level"
                :disabled="busy"
                @change="changeLevel(g.id, ($event.target as HTMLSelectElement).value as 'viewer' | 'editor')"
                size="sm"
              >
                <option v-for="l in levels" :key="l.value" :value="l.value">{{ l.label }}</option>
              </Select>
            </Field>
            <Button size="sm" variant="ghost" :disabled="busy" @click="revoke(g.id)">{{ t('actions.remove') }}</Button>
          </li>
        </ul>
      </div>

      <div class="flex flex-wrap items-center gap-2 rounded-[var(--radius-md)] bg-[var(--c-surface-sunken)] px-3 py-2">
        <span class="min-w-0 flex-1 text-xs text-[var(--c-text-secondary)]">
          {{ t('dashboard.sharing.linkNote') }}
        </span>
        <Button size="sm" @click="copyLink">{{ copied ? t('dashboard.sharing.linkCopied') : t('dashboard.sharing.copyLink') }}</Button>
      </div>

      <Notice v-if="error" tone="danger"><bdi>{{ problemText(error) }}</bdi></Notice>
    </div>
    <template #actions>
      <Button variant="primary" @click="emit('close')">{{ t('actions.done') }}</Button>
    </template>
  </Modal>
</template>
