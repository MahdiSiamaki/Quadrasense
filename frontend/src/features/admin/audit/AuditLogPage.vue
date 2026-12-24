<script setup lang="ts">
import { parseDay } from '@/lib/jalali'
import { param, useFilterAddress, useFilterText } from '@/lib/useFilterAddress'
import { takePrefill } from '@/lib/prefill'
import FilterResults from '@/design-system/FilterResults.vue'
import FilterBar from '@/design-system/FilterBar.vue'
import MonitoringHeader from '@/features/monitoring/MonitoringHeader.vue'
import DataTable from '@/design-system/DataTable.vue'
import Field from '@/design-system/Field.vue'
import Search from '@/design-system/Search.vue'
import Select from '@/design-system/Select.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import StatusBadge from '@/design-system/StatusBadge.vue'
import { useI18n } from 'vue-i18n'
import { computed, reactive, ref, toRefs, watch } from 'vue'
import Button from '@/design-system/Button.vue'
import { Permission, useAuth } from '@/features/auth/useAuth'
import PeriodField from '@/design-system/PeriodField.vue'
import { recentDays, type PeriodSelection } from '@/lib/periods'
import LogDownload from '@/features/monitoring/LogDownload.vue'
import { dayRange, validIp } from '@/features/monitoring/logFilters'
import { RouterLink } from 'vue-router'
import Card from '@/design-system/Card.vue'
import DateText from '@/design-system/DateText.vue'
import Pagination from '@/design-system/Pagination.vue'
import { useAuditActions, useAuditLog, type AuditRecord, type AuditFilters } from '@/api/admin'
import AuditIntegrityBanner from './AuditIntegrityBanner.vue'
import { formatFull } from '@/lib/format'

const { t } = useI18n()
/** A page of the log, and as many rows held while one loads. */
const PAGE_SIZE = 50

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
const empty = () => ({
  search: '', action: '', outcome: '', category: '', actor: '', sourceIp: '', correlationId: '',
  start: '', end: '', actorUserId: undefined as number | undefined,
})
const categories: Record<string, string> = {
  authentication: 'screens.audit.authentication', user: 'settings.sections.users', role: 'settings.sections.roles',
  data: 'screens.audit.dataAccess', import: 'nav.imports', system: 'appearance.theme.system',
}
const applied = reactive(empty())
const page = ref(1)
const resetDetails = ref(0)
const actions = useAuditActions()
const periods = computed(() => [1, 7, 30].map(days =>
  recentDays(days, days === 1 ? t('logs.today') : t('logs.recent', { n: formatFull(days) }))))
const chosen = ref('')
const selected = computed<PeriodSelection>({
  get: () => ({ preset: chosen.value, from: applied.start, to: applied.end }),
  set: ({ preset, from, to }) => {
    chosen.value = preset
    applied.start = from
    applied.end = to
  },
})
const keys = toRefs(applied)
const validDay = (v: string) => parseDay(v) === v
useFilterAddress({
  action: param(keys.action),
  category: param(keys.category, Object.keys(categories)),
  outcome: param(keys.outcome, ['success', 'failure', 'denied']),
  request: param(keys.correlationId, undefined, 'correlationId'),
  from: param(keys.start, validDay),
  to: param(keys.end, validDay),
}, {
  page, privateFilters: [keys.search, keys.actor, keys.actorUserId, keys.sourceIp],
  restore() {
    chosen.value = ''
    // An old link may hold one end of a period, from before a new one needed both (W6): it reads as running from that
    // day to the latest, or from the first recorded day to that one (the owner, 2026-12-19). Only a reversed pair goes.
    if (applied.start && applied.end && applied.start > applied.end) applied.start = applied.end = ''
  },
})
/** Another page hands over the person it means: a person is never part of an address. */
applied.actorUserId = Number(takePrefill('audit-person')) || applied.actorUserId
const { draft: search } = useFilterText(keys.search)
const { draft: request, apply: commitRequest } = useFilterText(keys.correlationId, true)
const { draft: ip, apply: commitIp } = useFilterText(keys.sourceIp, true)
const { draft: actor, apply: commitActor } = useFilterText(keys.actor, true)
const actorId = ref(String(applied.actorUserId ?? ''))
watch(keys.actorUserId, id => { actorId.value = String(id ?? '') }, { flush: 'sync' })
const wrongIp = computed(() => !!ip.value.trim() && !validIp(ip.value.trim()))
const wrongId = computed(() => !!actorId.value.trim() && (!/^[1-9]\d*$/.test(actorId.value.trim()) || !Number.isSafeInteger(Number(actorId.value))))
function applyIp() {
  if (!wrongIp.value) commitIp()
}
function applyActor() {
  if (actor.value.trim()) {
    applied.actorUserId = undefined
    actorId.value = ''
  }
  commitActor()
}
function applyId() {
  if (wrongId.value) return
  if (actorId.value.trim()) actor.value = applied.actor = ''
  applied.actorUserId = Number(actorId.value) || undefined
}
const dirty = computed(() =>
  search.value.trim() !== applied.search || request.value.trim() !== applied.correlationId ||
  ip.value.trim() !== applied.sourceIp || actor.value.trim() !== applied.actor ||
  actorId.value.trim() !== String(applied.actorUserId ?? ''))

const chips = computed(() => {
  function chip(key: Exclude<keyof typeof applied, 'start' | 'end' | 'actorUserId'>, name: string, value: string, more = true) {
    return applied[key] && {
      text: t('filterBar.chip', { name: t(name), value }), more, remove: () => { applied[key] = '' },
    }
  }
  return [
    chip('search', 'screens.audit.search', applied.search, false),
    (applied.start || applied.end) && { text: t('analysis.window'), remove: () => { selected.value = { preset: '', from: '', to: '' } } },
    applied.outcome && chip('outcome', 'screens.audit.outcome', t(`logs.${applied.outcome}`), false),
    applied.category && chip('category', 'logs.category', t(categories[applied.category]!), false),
    chip('actor', 'logs.actor', applied.actor),
    applied.actorUserId != null && {
      text: t('filterBar.chip', { name: t('logs.exact'), value: String(applied.actorUserId) }), more: true,
      remove: () => { applied.actorUserId = undefined },
    },
    chip('action', 'screens.audit.action', applied.action),
    chip('sourceIp', 'logs.address', applied.sourceIp),
    chip('correlationId', 'logs.trace', applied.correlationId),
  ]
})
const filters = computed<AuditFilters>(() => {
  const { start, end, actorUserId, ...text } = applied
  return {
    ...Object.fromEntries(Object.entries(text).map(([k, v]) => [k, v.trim() || undefined])),
    ...dayRange(start, end), actorUserId: actorUserId || undefined, page: page.value, pageSize: PAGE_SIZE,
  }
})
const log = useAuditLog(filters)
const totals = computed(() => {
  const { total = 0, failures = 0, denials = 0 } = log.data.value ?? {}
  return { total, success: total - failures - denials, failure: failures, denied: denials }
})
function narrow(changes: Partial<ReturnType<typeof empty>>) {
  Object.assign(applied, changes)
}
watch(filters, () => { resetDetails.value++ })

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

/** Pretty-prints the JSON detail, or hands back the raw text if it will not parse. */
function detailText(record: AuditRecord): string {
  if (!record.detail) return ''
  try {
    return JSON.stringify(JSON.parse(record.detail), null, 2)
  } catch {
    return record.detail
  }
}

</script>

<template>
  <div class="flex flex-col gap-5">
    <MonitoringHeader :help="t('screens.audit.appendOnlySignInsAdministrativeChangesImports')">
      <Button :pending="log.isFetching.value" @click="log.refetch()">{{ t('monitor.refresh') }}</Button>
    </MonitoringHeader>

    <AuditIntegrityBanner />

    <FilterBar layout="audit" :chips="chips">
      <Field v-slot="{ control }" :label="t('screens.audit.search')" control-id="audit-search">
        <Search v-bind="control" v-model="search" :placeholder="t('dashboard.widget.options.any')" />
      </Field>
      <Field v-slot="{ control }" :label="t('analysis.window')">
        <PeriodField v-bind="control" v-model="selected" :presets="periods" />
      </Field>
      <Field v-slot="{ control }" :label="t('screens.audit.outcome')" control-id="audit-outcome">
          <Select v-bind="control" v-model="applied.outcome">
            <option value="">{{ t('screens.audit.everyOutcome') }}</option>
            <option v-for="k in ['success','failure','denied']" :key="k" :value="k">{{ t(`logs.${k}`) }}</option>
          </Select>
        </Field>
      <Field v-slot="{ control }" :label="t('logs.category')" control-id="audit-category">
          <Select v-bind="control" v-model="applied.category">
            <option value="">{{ t('screens.audit.allAreas') }}</option>
            <option v-for="(key, value) in categories" :key="value" :value="value">{{ t(key) }}</option>
          </Select>
        </Field>
      <template #more>
        <Field v-slot="{ control }" :label="t('logs.actor')" control-id="audit-actor">
          <Search v-bind="control" v-model="actor" dir="auto" @keydown.enter="applyActor" @blur="applyActor" @clear="applyActor" />
        </Field>
        <Field v-slot="{ control }" :label="t('logs.exact')" :error="wrongId ? t('filterBar.badAccount') : null">
          <Search v-bind="control" v-model="actorId" inputmode="numeric" dir="ltr" @keydown.enter="applyId" @blur="applyId" @clear="applyId" />
        </Field>
        <Field v-slot="{ control }" :label="t('screens.audit.action')" control-id="audit-action">
          <Select v-bind="control" v-model="applied.action">
            <option value="">{{ t('screens.audit.allActions') }}</option>
            <option v-for="code in actions.data.value ?? []" :key="code" :value="code" dir="ltr">{{ code }}</option>
          </Select>
        </Field>
        <Field v-slot="{ control }" :label="t('logs.address')" control-id="audit-ip" :error="wrongIp ? t('filterBar.badIp') : null">
          <Search v-bind="control" v-model="ip" dir="ltr" @keydown.enter="applyIp" @blur="applyIp" @clear="applyIp" />
        </Field>
        <Field v-slot="{ control }" :label="t('logs.trace')" control-id="audit-request">
          <Search v-bind="control" v-model="request" dir="ltr" @keydown.enter="commitRequest" @blur="commitRequest" @clear="commitRequest" />
        </Field>
      </template>
    </FilterBar>
    <FilterResults :count="log.data.value?.total" :pending="log.isPlaceholderData.value" :failed="log.isError.value" :revision="log.dataUpdatedAt.value" />
    <Card flush>
      <div class="flex flex-wrap items-center gap-3 border-b pe-4">
        <dl v-if="log.data.value" class="grid flex-1 grid-cols-4 divide-x py-3">
          <div v-for="(value, key) in totals" :key="key" class="flex items-center justify-between gap-2 px-4">
            <dt class="text-xs text-[var(--c-text-secondary)]">{{ t(`logs.${key}`) }}</dt>
            <dd class="tabular font-semibold" :style="{ color: tone[key] }">{{ formatFull(value) }}</dd>
          </div>
        </dl>
        <LogDownload class="ms-auto" :count="totals.total" :filters="filters" :disabled="dirty || log.isFetching.value || log.isPlaceholderData.value || log.isError.value" />
      </div>
      <DataTable :class="{ 'opacity-60': log.isPlaceholderData.value }"
        :label="t('settings.sections.audit')" :columns="columns" :rows="log.data.value?.items ?? []"
        :row-key="entry => entry.entryId" :detail-label="entry => t('logs.detail') + ' · ' + entry.entryId"
        :row-tone="rowTone" :reset-key="resetDetails" :loading="log.isPending.value" :loading-rows="PAGE_SIZE"
        :failed="log.isError.value" :error="log.error.value" :empty-message="t('screens.audit.nothingMatchesTheseFilters')"
        @retry="log.refetch()"
      >
        <template #cell="{ row: entry, column }">
          <DateText v-if="column.key === 'when'" :value="entry.occurredAt" as="datetime" />
          <template v-else-if="column.key === 'who'">
            <Button v-if="entry.actorUserId" wrap variant="link" size="sm" class="-ms-2" :disabled="dirty"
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
              <span v-if="entry.targetType" class="text-[var(--c-text-secondary)]">{{ ' ' }}({{ entry.targetType }})</span>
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
            :page-size="log.data.value?.pageSize ?? PAGE_SIZE"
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
