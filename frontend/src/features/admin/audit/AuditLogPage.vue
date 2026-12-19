<script setup lang="ts">
import MonitoringHeader from '@/features/monitoring/MonitoringHeader.vue'
import DataTable from '@/design-system/DataTable.vue'
import Field from '@/design-system/Field.vue'
import Search from '@/design-system/Search.vue'
import Select from '@/design-system/Select.vue'
import Notice from '@/design-system/Notice.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import StatusBadge from '@/design-system/StatusBadge.vue'
import TextField from '@/design-system/TextField.vue'
import { useI18n } from 'vue-i18n'
import { computed, ref, watch } from 'vue'
import Button from '@/design-system/Button.vue'
import { Permission, useAuth } from '@/features/auth/useAuth'
import PeriodField from '@/design-system/PeriodField.vue'
import { recentDays, type PeriodSelection } from '@/lib/periods'
import LogDownload from '@/features/monitoring/LogDownload.vue'
import { dayRange } from '@/features/monitoring/logFilters'
import { RouterLink, useRoute } from 'vue-router'
import Card from '@/design-system/Card.vue'
import DateText from '@/design-system/DateText.vue'
import Pagination from '@/design-system/Pagination.vue'
import { useAuditActions, useAuditLog, type AuditRecord, type AuditFilters } from '@/api/admin'
import AuditIntegrityBanner from './AuditIntegrityBanner.vue'
import { formatFull } from '@/lib/format'

const { t } = useI18n()

/**
 * The audit log.
 *
 * One stream, not two. Identity events live in `audit.event` and the import platform keeps its
 * own table; a database view merges them, so this page is one query and a reader does not have to
 * interleave two lists by timestamp in their head.
 *
 * Failures and denials are the entries anyone actually comes here for, so they are filterable in
 * one click and marked in the row. A log where a refused attempt looks like every other line is
 * a log nobody reads twice.
 *
 * The reader and the download use the same applied filters. Editing a draft
 * cannot silently export a previous or wider selection.
 */
const { can } = useAuth()
const route = useRoute()
const empty = () => ({
  search: '', action: '', outcome: '', category: '', actor: '', sourceIp: '', correlationId: '',
  start: '', end: '', actorUserId: undefined as number | undefined,
})
const initial = { ...empty(), correlationId: typeof route.query.request === 'string' ? route.query.request : '' }
const draft = ref({ ...initial })
const applied = ref({ ...initial })
const dirty = computed(() => JSON.stringify(draft.value) !== JSON.stringify(applied.value))
const page = ref(1)
const resetDetails = ref(0)
const actions = useAuditActions()
const periods = computed(() => [1, 7, 30].map(days =>
  recentDays(days, days === 1 ? t('logs.today') : t('logs.recent', { n: formatFull(days) }))))
const chosen = ref('')
const selected = computed<PeriodSelection>({
  get: () => ({ preset: chosen.value, from: draft.value.start, to: draft.value.end }),
  set: ({ preset, from: start, to: end }) => {
    chosen.value = preset
    // A period is committed by the picker. Do not send other unfinished edits with it.
    draft.value = { ...draft.value, start, end }
    applied.value = { ...applied.value, start, end }
    page.value = 1
    resetDetails.value++
  },
})
const filters = computed<AuditFilters>(() => {
  const { start, end, actorUserId, ...text } = applied.value
  return {
    ...Object.fromEntries(Object.entries(text).map(([k, v]) => [k, v.trim() || undefined])),
    ...dayRange(start, end), actorUserId: actorUserId || undefined, page: page.value, pageSize: 50,
  }
})
const log = useAuditLog(filters)
const totals = computed(() => {
  const { total = 0, failures = 0, denials = 0 } = log.data.value ?? {}
  return { total, success: total - failures - denials, failure: failures, denied: denials }
})
function apply() {
  if (draft.value.end && draft.value.start > draft.value.end) return
  applied.value = { ...draft.value }
  page.value = 1
  resetDetails.value++
}
function reset() {
  chosen.value = ''
  draft.value = empty()
  apply()
}
function narrow(changes: Partial<ReturnType<typeof empty>>) {
  draft.value = { ...applied.value, ...changes }
  apply()
}
watch(page, () => { resetDetails.value++ })

const columns = computed(() => [
  { key: 'when', label: t('screens.audit.when'), nowrap: true },
  { key: 'who', label: t('screens.audit.who') },
  { key: 'action', label: t('screens.audit.action') },
  { key: 'target', label: t('screens.audit.target') },
  { key: 'source', label: t('dashboard.catalogue.about.source') },
])
const tone: Record<string, string> = {
  success: 'var(--c-text-secondary)',
  failure: 'var(--c-warning-text)',
  denied: 'var(--c-danger-text)',
}
function rowTone(entry: AuditRecord) {
  return entry.outcome === 'failure' ? 'warning' : entry.outcome === 'denied' ? 'danger' : undefined
}

function setActorId(value: string) {
  draft.value.actorUserId = value ? Number(value) : undefined
  draft.value.actor = ''
}

/** Pretty-prints the JSON detail, or hands back the raw text if it will not parse. */
function detailText(record: AuditRecord): string {
  if (!record.detail) return ''
  try {
    return JSON.stringify(JSON.parse(record.detail), null, 2)
  } catch {
    return record.detail
  }
}

const categories: Record<string, string> = {
  authentication: 'screens.audit.authentication', user: 'settings.sections.users', role: 'settings.sections.roles',
  data: 'screens.audit.dataAccess', import: 'nav.imports', system: 'appearance.theme.system',
}
</script>

<template>
  <div class="flex flex-col gap-5">
    <MonitoringHeader :help="t('screens.audit.appendOnlySignInsAdministrativeChangesImports')">
      <Button :pending="log.isFetching.value" @click="log.refetch()">{{ t('monitor.refresh') }}</Button>
    </MonitoringHeader>
    <div class="self-end"><LogDownload :count="totals.total" :filters="filters" :disabled="dirty || log.isFetching.value || log.isError.value" /></div>

    <AuditIntegrityBanner />

    <Card>
      <form class="grid grid-cols-4 gap-3 text-xs text-[var(--c-text-secondary)]" @submit.prevent="apply">
        <Field v-slot="{ control }" :label="t('screens.audit.search')" control-id="audit-search" class="col-span-2">
          <Search v-bind="control" v-model="draft.search" :placeholder="t('screens.audit.searchActorActionOrTarget')" />
        </Field>
        <Field v-slot="{ control }" :label="t('logs.actor')" control-id="audit-actor">
          <Search v-bind="control" v-model="draft.actor" dir="auto" @update:model-value="draft.actorUserId = undefined" />
        </Field>
        <TextField :label="t('logs.exact')" type="number" latin :min="1" :model-value="String(draft.actorUserId ?? '')"
          @update:model-value="setActorId" />
        <Field v-slot="{ control }" :label="t('screens.audit.outcome')" control-id="audit-outcome">
          <Select v-bind="control" v-model="draft.outcome">
            <option value="">{{ t('screens.audit.everyOutcome') }}</option>
            <option v-for="k in ['success','failure','denied']" :key="k" :value="k">{{ t(`logs.${k}`) }}</option>
          </Select>
        </Field>
        <Field v-slot="{ control }" :label="t('logs.category')" control-id="audit-category">
          <Select v-bind="control" v-model="draft.category">
            <option value="">{{ t('screens.audit.allAreas') }}</option>
            <option v-for="(key, value) in categories" :key="value" :value="value">{{ t(key) }}</option>
          </Select>
        </Field>
        <Field v-slot="{ control }" :label="t('screens.audit.action')" control-id="audit-action" class="col-span-2">
          <Select v-bind="control" v-model="draft.action">
            <option value="">{{ t('screens.audit.allActions') }}</option>
            <option v-for="code in actions.data.value ?? []" :key="code" :value="code" dir="ltr">{{ code }}</option>
          </Select>
        </Field>
        <Field v-slot="{ control }" :label="t('analysis.window')" class="col-span-2">
          <PeriodField v-bind="control" v-model="selected" :presets="periods" />
        </Field>
        <Field v-slot="{ control }" :label="t('logs.address')">
          <Search v-bind="control" v-model="draft.sourceIp" dir="ltr" />
        </Field>
        <Field v-slot="{ control }" :label="t('logs.trace')">
          <Search v-bind="control" v-model="draft.correlationId" dir="ltr" />
        </Field>
        <div class="col-span-full flex items-center justify-end gap-3">
          <Notice v-if="dirty">{{ t('logs.pending') }}</Notice>
          <Button variant="ghost" @click="reset">{{ t('logs.clear') }}</Button>
          <Button type="submit" variant="primary" :disabled="!!draft.end && draft.start > draft.end">{{ t('logs.apply') }}</Button>
        </div>
      </form>
    </Card>
    <Card flush>
      <dl v-if="log.data.value" class="grid grid-cols-4 divide-x border-b py-3">
        <div v-for="(value, key) in totals" :key="key" class="flex items-center justify-between gap-2 px-4">
          <dt class="text-xs text-[var(--c-text-secondary)]">{{ t(`logs.${key}`) }}</dt>
          <dd class="tabular font-semibold" :style="{ color: tone[key] }">{{ formatFull(value) }}</dd>
        </div>
      </dl>
      <DataTable
        :label="t('settings.sections.audit')" :columns="columns" :rows="log.data.value?.items ?? []"
        :row-key="entry => entry.entryId" :detail-label="entry => t('logs.detail') + ' · ' + entry.entryId"
        :row-tone="rowTone" :reset-key="resetDetails" :loading="log.isPending.value"
        :failed="log.isError.value" :error="log.error.value" :empty-message="t('screens.audit.nothingMatchesTheseFilters')"
        @retry="log.refetch()"
      >
        <template #cell="{ row: entry, column }">
          <DateText v-if="column.key === 'when'" :value="entry.occurredAt" as="datetime" />
          <template v-else-if="column.key === 'who'">
            <Button v-if="entry.actorUserId" wrap variant="link" size="sm" :disabled="dirty"
              :aria-label="t('logs.userOnly') + ' · ' + entry.actorName"
              @click.stop="narrow({ actorUserId: entry.actorUserId, actor: '' })">
              <bdi>{{ entry.actorName }}</bdi>
            </Button>
            <!-- Failed sign-ins can have a submitted name but no matching account. -->
            <bdi v-else class="text-[var(--c-text-secondary)]">{{ entry.actorName }}</bdi>
          </template>
          <template v-else-if="column.key === 'action'">
            <bdi dir="ltr" class="font-medium" :style="{ color: tone[entry.outcome] }">{{ entry.action }}</bdi>
            <StatusBadge v-if="entry.outcome !== 'success'" :tone="rowTone(entry)" class="ms-1.5">
              {{ t(`logs.${entry.outcome}`) }}
            </StatusBadge>
          </template>
          <template v-else-if="column.key === 'target'">
            <template v-if="entry.targetName || entry.targetId">
              <bdi v-if="entry.targetName">{{ entry.targetName }}</bdi>
              <IdentifierText v-else :value="entry.targetId ?? ''" />
              <span v-if="entry.targetType" class="text-[var(--c-text-secondary)]">({{ entry.targetType }})</span>
            </template>
            <span v-else class="text-[var(--c-text-secondary)]">—</span>
          </template>
          <IdentifierText v-else :value="entry.sourceIp ?? '—'" />
        </template>
        <template #detail="{ row: entry }">
          <div class="mb-3 flex flex-wrap items-center gap-4 text-xs">
            <span>{{ t(categories[entry.category] ?? 'logs.category') }}</span>
            <RouterLink v-if="entry.actorUserId && can(Permission.UserView)" class="text-[var(--c-accent)] hover:underline"
              :to="'/settings/users/' + entry.actorUserId">{{ t('logs.access') }}</RouterLink>
            <Button v-if="entry.correlationId" size="sm" :disabled="dirty" @click="narrow({ correlationId: entry.correlationId })">
              {{ t('logs.correlate') }}
            </Button>
            <DateText :value="entry.occurredAt" as="time" />
          </div>
          <dl class="mb-2 flex flex-wrap gap-x-6 gap-y-1 text-xs">
            <div>
              <dt class="me-1 inline text-[var(--c-text-muted)]">{{ t('screens.audit.exactTime') }}</dt>
              <dd class="tabular inline"> <DateText :value="entry.occurredAt" as="datetime" /></dd>
            </div>
            <div v-if="entry.correlationId">
              <dt class="me-1 inline text-[var(--c-text-muted)]">{{ t('screens.audit.correlation') }}</dt>
              <dd class="inline font-mono"> <IdentifierText :value="entry.correlationId" /></dd>
            </div>
            <div>
              <dt class="me-1 inline text-[var(--c-text-muted)]">{{ t('screens.audit.entry2') }}</dt>
              <dd class="inline font-mono"> <IdentifierText :value="entry.entryId" /></dd>
            </div>
          </dl>

          <pre dir="ltr"
            v-if="entry.detail"
            class="whitespace-pre-wrap [overflow-wrap:anywhere] rounded-[var(--radius-md)] border bg-[var(--c-surface)] p-2.5 font-mono text-2xs text-[var(--c-text-secondary)]"
            >{{ detailText(entry) }}</pre
          >
          <p v-else class="text-xs text-[var(--c-text-muted)]">
            {{ t('screens.audit.noAdditionalDetailRecorded') }}
          </p>
        </template>
        <template #foot>
          <Pagination
            :page="log.data.value?.page ?? 1"
            :page-size="log.data.value?.pageSize ?? 50"
            :total="log.data.value?.total ?? 0"
            :loading="log.isFetching.value"
            @update:page="(p) => (page = p)"
          />
        </template>
      </DataTable>
    </Card>

    <p class="text-xs text-[var(--c-text-muted)]">
      {{ t('screens.audit.subscriberNumbersAreNeverRecordedHereA') }}
    </p>
  </div>
</template>
