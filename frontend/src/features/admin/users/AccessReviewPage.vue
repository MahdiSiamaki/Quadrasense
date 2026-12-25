<script setup lang="ts">
import { computed, ref } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { useAccessReviews, useCloseReview, useKeepAccess, useUndoKeep, type PastReview, type ReviewDecision, type ReviewRow } from '@/api/accessReview'
import { usePermissionCatalogue, type RoleRef } from '@/api/admin'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import Button from '@/design-system/Button.vue'
import Card from '@/design-system/Card.vue'
import DataTable, { type DataColumn } from '@/design-system/DataTable.vue'
import DateText from '@/design-system/DateText.vue'
import Notice from '@/design-system/Notice.vue'
import PageHeader from '@/design-system/PageHeader.vue'
import StatusBadge from '@/design-system/StatusBadge.vue'
import ConfirmDialog from '@/features/dashboard/components/ConfirmDialog.vue'
import { useAuth } from '@/features/auth/useAuth'
import { roleName, serviceText } from '@/i18n/service'
import { formatConjunction, formatFull } from '@/lib/format'

/** Twice a year: does everybody still need what they hold? Last sign-in and unused permissions stand beside each. */
const { t } = useI18n()
const { user: me } = useAuth()
const reviews = useAccessReviews()
const catalogue = usePermissionCatalogue()
const keep = useKeepAccess()
const undo = useUndoKeep()
const close = useCloseReview()
const closing = ref(false)

const review = computed(() => reviews.data.value?.current ?? null)
const rows = computed(() => [...(review.value?.rows ?? [])].sort((a, b) => Number(a.decision !== null) - Number(b.decision !== null)))
const done = computed(() => rows.value.filter((r) => r.decision !== null).length)
const left = computed(() => rows.value.length - done.value)
const problem = computed(() => (keep.error.value ?? undo.error.value ?? close.error.value) as Error | null)

const columns = computed<DataColumn[]>(() => [
  { key: 'person', label: t('reading.person'), rowHeader: true },
  { key: 'roles', label: t('settings.sections.roles') },
  { key: 'last', label: t('screens.users.lastSignIn'), nowrap: true },
  { key: 'permissions', label: t('screens.roles.permissions') },
  { key: 'decision', label: t('review.decision') },
])
const past = computed<DataColumn[]>(() => [
  { key: 'closed', label: t('review.finished'), rowHeader: true, nowrap: true },
  { key: 'by', label: t('review.by') },
  { key: 'people', label: t('review.people'), numeric: true },
  { key: 'kept', label: t('review.kinds.kept'), numeric: true },
  { key: 'changed', label: t('review.kinds.changed'), numeric: true },
  { key: 'deactivated', label: t('review.kinds.deactivated'), numeric: true },
])
const pastCount = (r: PastReview, key: string) => formatFull(r[key as 'people' | ReviewDecision])
const names = (roles: RoleRef[]) => (roles.length ? formatConjunction(roles.map(roleName)) : t('review.noRole'))
const STALE = 90 * 24 * 60 * 60 * 1000
const stale = (r: ReviewRow) => r.lastLoginAt === null || Date.now() - Date.parse(r.lastLoginAt) > STALE
const permission = (code: string) => {
  const found = catalogue.data.value?.find((p) => p.code === code)
  return found ? serviceText(found.displayName) : code
}
async function finish() {
  if (!review.value) return
  try {
    await close.mutateAsync(review.value.id)
  } finally {
    closing.value = false
  }
}
</script>

<template>
  <div class="flex flex-col gap-5">
    <PageHeader :title="t('settings.sections.accessReview')" article="administration" :help="t('review.help')">
      <template v-if="review" #badge>
        <StatusBadge compact :tone="left ? 'accent' : 'success'">{{ left ? t('review.left', { n: formatFull(left) }, left) : t('review.allDone') }}</StatusBadge>
      </template>
      <template v-if="review" #actions>
        <Button variant="primary" :disabled="left > 0" @click="closing = true">{{ t('review.finish') }}</Button>
      </template>
    </PageHeader>
    <Notice v-if="problem" tone="danger">{{ problem.message }}</Notice>

    <AsyncBoundary :is-loading="reviews.isPending.value" :is-error="reviews.isError.value" :error="reviews.error.value" min-height="16rem" @retry="reviews.refetch()">
      <Card v-if="review" :title="t('review.title')" flush>
        <template #subtitle>
          <I18nT keypath="review.until" scope="global">
            <template #day><DateText :value="review.due" /></template>
            <template #done>{{ formatFull(done) }}</template>
            <template #all>{{ formatFull(rows.length) }}</template>
          </I18nT>
        </template>
        <DataTable :columns="columns" :rows="rows" :row-key="(r) => r.id" :label="t('review.title')" :detail-label="(r) => t('review.detail', { name: r.name })" two-lines>
          <template #cell="{ row: r, column }">
            <template v-if="column.key === 'person'">
              <RouterLink :to="`/settings/users/${r.id}`" class="text-[var(--c-accent)] hover:underline"><bdi>{{ r.name }}</bdi></RouterLink>
              <p v-if="r.jobTitle" class="text-xs font-normal text-[var(--c-text-secondary)]"><bdi>{{ r.jobTitle }}</bdi></p>
            </template>
            <bdi v-else-if="column.key === 'roles'">{{ names(r.roles) }}</bdi>
            <span v-else-if="column.key === 'last'" :class="{ 'text-[var(--c-warning-text)]': stale(r) }">
              <DateText v-if="r.lastLoginAt" :value="r.lastLoginAt" as="relative" />
              <template v-else>{{ t('time.never') }}</template>
            </span>
            <template v-else-if="column.key === 'permissions'">
              {{ t('review.held', { n: formatFull(r.held) }, r.held) }}
              <p v-if="r.unused.length" class="text-xs text-[var(--c-warning-text)]">{{ t('review.unused', { n: formatFull(r.unused.length) }, r.unused.length) }}</p>
            </template>
            <template v-else>
              <div v-if="r.decision" class="flex items-center justify-between gap-2 py-1.5">
                <div>
                  <span class="font-medium">{{ t(`review.kinds.${r.decision.kind}`) }}</span>
                  <p class="text-xs text-[var(--c-text-secondary)]"><bdi>{{ r.decision.by }}</bdi>{{ ' · ' }}<DateText :value="r.decision.at" /></p>
                  <p v-if="r.decision.before" class="text-xs text-[var(--c-text-secondary)]">{{ t('review.before', { roles: names(r.decision.before) }) }}</p>
                </div>
                <Button v-if="r.decision.kind === 'kept'" size="sm" variant="ghost" @click="undo.mutate(r.id)">{{ t('review.undo') }}</Button>
              </div>
              <span v-else-if="r.id === me?.id" class="text-[var(--c-text-secondary)]">{{ t('review.notYourself') }}</span>
              <div v-else class="flex items-center gap-1.5">
                <Button size="sm" :disabled="keep.isPending.value" :aria-label="t('review.keepName', { name: r.name })" @click="keep.mutate(r.id)">{{ t('review.keep') }}</Button>
                <RouterLink :to="`/settings/users/${r.id}`" class="px-2 text-xs font-medium text-[var(--c-accent)] hover:underline">{{ t('review.change') }}</RouterLink>
              </div>
            </template>
          </template>
          <template #detail="{ row: r }">
            <dl class="grid gap-4 lg:grid-cols-3">
              <div>
                <dt class="font-medium"><I18nT keypath="review.unusedSince" scope="global"><template #day><DateText :value="review.since" /></template></I18nT></dt>
                <dd class="mt-1 text-[var(--c-text-secondary)]">
                  <ul v-if="r.unused.length" class="list-disc ps-4"><li v-for="code in r.unused" :key="code">{{ permission(code) }}</li></ul>
                  <template v-else>{{ t('review.none') }}</template>
                  <p v-if="r.unrecorded" class="mt-1.5">{{ t('review.unrecorded', { n: formatFull(r.unrecorded) }, r.unrecorded) }}</p>
                </dd>
              </div>
              <div>
                <dt class="font-medium">{{ t('review.sensitive') }}</dt>
                <dd class="mt-1 text-[var(--c-text-secondary)]">
                  <ul v-if="r.sensitive.length" class="list-disc ps-4"><li v-for="code in r.sensitive" :key="code">{{ permission(code) }}</li></ul>
                  <template v-else>{{ t('review.none') }}</template>
                </dd>
              </div>
              <div>
                <dt class="font-medium">{{ t('review.exceptions') }}</dt>
                <dd class="mt-1 text-[var(--c-text-secondary)]">
                  <ul v-if="r.exceptions.length" class="list-disc ps-4">
                    <li v-for="e in r.exceptions" :key="e.code">{{ t(`review.effect.${e.effect}`, { permission: permission(e.code) }) }}<template v-if="e.reason">{{ ' - ' }}<bdi>{{ e.reason }}</bdi></template></li>
                  </ul>
                  <template v-else>{{ t('review.none') }}</template>
                </dd>
              </div>
            </dl>
          </template>
        </DataTable>
      </Card>
      <Notice v-else-if="reviews.data.value"><I18nT keypath="review.next" scope="global"><template #day><DateText :value="reviews.data.value.next" /></template></I18nT></Notice>

      <Card v-if="reviews.data.value?.past.length" :title="t('review.past')" flush>
        <DataTable :columns="past" :rows="reviews.data.value.past" :row-key="(r) => r.id" :label="t('review.past')">
          <template #cell="{ row: r, column }">
            <DateText v-if="column.key === 'closed'" :value="r.closed" />
            <bdi v-else-if="column.key === 'by'">{{ formatConjunction(r.by) }}</bdi>
            <template v-else>{{ pastCount(r, column.key) }}</template>
          </template>
        </DataTable>
      </Card>
    </AsyncBoundary>

    <ConfirmDialog
      :open="closing" :title="t('review.finish')" :message="t('review.finishText')" :confirm-label="t('review.finish')" :cancel-label="t('actions.cancel')"
      @close="closing = false" @confirm="finish"
    />
  </div>
</template>
