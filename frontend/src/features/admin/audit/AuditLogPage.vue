<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { computed, ref, watch } from 'vue'
import Button from '@/design-system/Button.vue'
import { Permission, useAuth } from '@/features/auth/useAuth'
import LogDates from '@/features/monitoring/LogDates.vue'
import LogDownload from '@/features/monitoring/LogDownload.vue'
import { dayRange, field } from '@/features/monitoring/logFilters'
import { RouterLink, useRoute } from 'vue-router'
import Card from '@/design-system/Card.vue'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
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
const expanded = ref<string | null>(null)
const actions = useAuditActions()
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
  expanded.value = null
}
function reset() {
  draft.value = empty()
  apply()
}
function narrow(changes: Partial<ReturnType<typeof empty>>) {
  draft.value = { ...applied.value, ...changes }
  apply()
}
watch(page, () => { expanded.value = null })

const tone: Record<string, { fg: string; bg: string }> = {
  success: { fg: 'var(--c-text-secondary)', bg: 'transparent' },
  failure: { fg: 'var(--c-warning-text)', bg: 'var(--c-warning-subtle)' },
  denied: { fg: 'var(--c-danger-text)', bg: 'var(--c-danger-subtle)' },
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
    <header class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 class="text-lg font-semibold tracking-tight">{{ t('settings.sections.audit') }}</h2>
        <p class="mt-0.5 text-sm text-[var(--c-text-secondary)]">
          {{ t('screens.audit.appendOnlySignInsAdministrativeChangesImports') }}
        </p>
      </div>
      <div class="flex flex-wrap gap-2">
        <Button size="sm" :pending="log.isFetching.value" @click="log.refetch()">{{ t('monitor.refresh') }}</Button>
        <LogDownload :count="totals.total" :filters="filters" :disabled="dirty || log.isFetching.value || log.isError.value" />
      </div>
    </header>

    <AuditIntegrityBanner />

    <Card>
      <form class="grid grid-cols-4 gap-3 text-xs text-[var(--c-text-secondary)]" @submit.prevent="apply">
        <label class="col-span-2">{{ t('screens.audit.search') }}
          <input id="audit-search" v-model="draft.search" type="search" :placeholder="t('screens.audit.searchActorActionOrTarget')" :class="field" />
        </label>
        <label>{{ t('logs.actor') }}
          <input id="audit-actor" v-model="draft.actor" type="search" dir="auto" :class="field" @input="draft.actorUserId = undefined" />
        </label>
        <label>{{ t('logs.exact') }}
          <input v-model.number="draft.actorUserId" type="number" dir="ltr" min="1" :class="field" @input="draft.actor = ''" />
        </label>
        <label>{{ t('screens.audit.outcome') }}
          <select id="audit-outcome" v-model="draft.outcome" :class="field">
            <option value="">{{ t('screens.audit.everyOutcome') }}</option>
            <option v-for="k in ['success','failure','denied']" :key="k" :value="k">{{ t(`logs.${k}`) }}</option>
          </select>
        </label>
        <label>{{ t('logs.category') }}
          <select id="audit-category" v-model="draft.category" :class="field">
            <option value="">{{ t('screens.audit.allAreas') }}</option>
            <option v-for="(key, value) in categories" :key="value" :value="value">{{ t(key) }}</option>
          </select>
        </label>
        <label class="col-span-2">{{ t('screens.audit.action') }}
          <select id="audit-action" v-model="draft.action" :class="field">
            <option value="">{{ t('screens.audit.allActions') }}</option>
            <option v-for="code in actions.data.value ?? []" :key="code" :value="code" dir="ltr">{{ code }}</option>
          </select>
        </label>
        <LogDates v-model:start="draft.start" v-model:end="draft.end" class="col-span-2" />
        <label>{{ t('logs.address') }}<input v-model="draft.sourceIp" dir="ltr" type="search" :class="field" /></label>
        <label>{{ t('logs.trace') }}<input v-model="draft.correlationId" dir="ltr" type="search" :class="field" /></label>
        <div class="col-span-full flex items-center justify-end gap-3">
          <span v-if="dirty" role="status">{{ t('logs.pending') }}</span>
          <Button variant="ghost" @click="reset">{{ t('logs.clear') }}</Button>
          <Button type="submit" variant="primary" :disabled="!!draft.end && draft.start > draft.end">{{ t('logs.apply') }}</Button>
        </div>
      </form>
    </Card>
    <Card flush>
      <dl v-if="log.data.value" class="grid grid-cols-4 divide-x border-b py-3">
        <div v-for="(value, key) in totals" :key="key" class="flex items-center justify-between gap-2 px-4">
          <dt class="text-xs text-[var(--c-text-secondary)]">{{ t(`logs.${key}`) }}</dt>
          <dd class="tabular font-semibold" :style="{ color: tone[key]?.fg }">{{ formatFull(value) }}</dd>
        </div>
      </dl>
      <AsyncBoundary
        :is-loading="log.isPending.value"
        :is-error="log.isError.value"
        :error="log.error.value"
        :is-empty="(log.data.value?.items.length ?? 0) === 0"
        :empty-message="t('screens.audit.nothingMatchesTheseFilters')"
        min-height="24rem"
        gap="none"
        @retry="log.refetch()"
      >
        <div class="relative overflow-x-auto">
          <table class="w-full text-start text-sm">
            <thead
              class="border-b text-2xs tracking-wide text-[var(--c-text-muted)] uppercase"
            >
              <tr>
                <th scope="col" class="px-4 py-2 font-medium">{{ t('screens.audit.when') }}</th>
                <th scope="col" class="px-4 py-2 font-medium">{{ t('screens.audit.who') }}</th>
                <th scope="col" class="px-4 py-2 font-medium">{{ t('screens.audit.action') }}</th>
                <th scope="col" class="px-4 py-2 font-medium">{{ t('screens.audit.target') }}</th>
                <th scope="col" class="px-4 py-2 font-medium">{{ t('dashboard.catalogue.about.source') }}</th>
              </tr>
            </thead>

            <tbody class="divide-y">
              <template v-for="entry in log.data.value?.items ?? []" :key="entry.entryId">
                <tr
                  class="cursor-pointer hover:bg-[var(--c-surface-hover)]"
                  :style="{ backgroundColor: tone[entry.outcome]?.bg }"
                  @click="expanded = expanded === entry.entryId ? null : entry.entryId"
                >
                  <td class="tabular px-4 py-2 whitespace-nowrap">
                    <button type="button" class="hover:underline" :aria-expanded="expanded === entry.entryId" :title="t('logs.detail')">
                      <DateText :value="entry.occurredAt" as="datetime" />
                    </button>
                  </td>

                  <td class="px-4 py-2">
                    <button v-if="entry.actorUserId" type="button" class="text-[var(--c-accent)] hover:underline"
                      :title="t('logs.userOnly')" :disabled="dirty"
                      @click.stop="narrow({ actorUserId: entry.actorUserId, actor: '' })"><bdi>{{ entry.actorName }}</bdi></button>
                    <!--
                      An actor with no account id is a failed sign-in against a username that does
                      not exist. Keeping those is what makes a password spray visible at all.
                    -->
                    <span v-else class="text-[var(--c-text-secondary)]">{{ entry.actorName }}</span>
                  </td>

                  <td class="px-4 py-2">
                    <span
                      class="font-medium"
                      :style="{ color: tone[entry.outcome]?.fg }"
                    >
                      <bdi dir="ltr">{{ entry.action }}</bdi>
                    </span>
                    <span
                      v-if="entry.outcome !== 'success'"
                      class="ms-1.5 rounded-full px-1.5 py-0.5 text-2xs font-medium"
                      :style="{
                        backgroundColor: 'var(--c-surface)',
                        color: tone[entry.outcome]?.fg,
                      }"
                    >
                      {{ t(`logs.${entry.outcome}`) }}
                    </span>
                  </td>

                  <td class="px-4 py-2 text-xs text-[var(--c-text-secondary)]">
                    <template v-if="entry.targetName || entry.targetId">
                      <bdi>{{ entry.targetName ?? entry.targetId }}</bdi>
                      <span v-if="entry.targetType" class="text-[var(--c-text-secondary)]">
                        ({{ entry.targetType }})
                      </span>
                    </template>
                    <span v-else class="text-[var(--c-text-secondary)]">—</span>
                  </td>

                  <td class="tabular px-4 py-2 text-xs text-[var(--c-text-secondary)]">
                    <bdi dir="ltr">{{ entry.sourceIp ?? '—' }}</bdi>
                  </td>
                </tr>

                <tr v-if="expanded === entry.entryId">
                  <td colspan="5" class="bg-[var(--c-surface-sunken)] px-4 py-3">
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
                        <dd dir="ltr" class="inline font-mono"> {{ entry.correlationId }}</dd>
                      </div>
                      <div>
                        <dt class="me-1 inline text-[var(--c-text-muted)]">{{ t('screens.audit.entry2') }}</dt>
                        <dd class="inline font-mono"> <bdi dir="ltr">{{ entry.entryId }}</bdi></dd>
                      </div>
                    </dl>

                    <pre dir="ltr"
                      v-if="entry.detail"
                      class="overflow-x-auto rounded-[var(--radius-md)] border bg-[var(--c-surface)] p-2.5 font-mono text-2xs text-[var(--c-text-secondary)]"
                      >{{ detailText(entry) }}</pre
                    >
                    <p v-else class="text-xs text-[var(--c-text-muted)]">
                      {{ t('screens.audit.noAdditionalDetailRecorded') }}
                    </p>
                  </td>
                </tr>
              </template>
            </tbody>
          </table>
        </div>

        <Pagination
          :page="log.data.value?.page ?? 1"
          :page-size="log.data.value?.pageSize ?? 50"
          :total="log.data.value?.total ?? 0"
          :loading="log.isFetching.value"
          @update:page="(p) => (page = p)"
        />
      </AsyncBoundary>
    </Card>

    <p class="text-xs text-[var(--c-text-muted)]">
      {{ t('screens.audit.subscriberNumbersAreNeverRecordedHereA') }}
    </p>
  </div>
</template>
