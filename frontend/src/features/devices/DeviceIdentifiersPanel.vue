<script setup lang="ts">
import { I18nT, useI18n } from 'vue-i18n'
import { computed, ref, watch } from 'vue'
import Button from '@/design-system/Button.vue'
import Card from '@/design-system/Card.vue'
import DateField from '@/design-system/DateField.vue'
import DateText from '@/design-system/DateText.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import Pagination from '@/design-system/Pagination.vue'
import { useDeviceIdentifiers } from '@/api/devices'
import { ApiError } from '@/api/client'
import { formatFull } from '@/lib/format'
import DerivedIccid from '@/features/lookup/DerivedIccid.vue'

const { t } = useI18n()

/**
 * Every IMEI, SIM and number bound to one device model.
 *
 * **This is the sensitive panel on this page, and it behaves like it.** Resolving one IMEI exposes
 * one person's handset; listing a model's identifiers exposes everybody who owns that model, and
 * the most populous model here covers 208,895 handsets. So it sits behind its own permission
 * (`device.identifiers`, not the per-handset `lookup.imei`), every request is audited server-side
 * with the count it returned, and **it does not load until asked**. A page that fetches two
 * hundred thousand people's identifiers because somebody opened a device page is generating audit
 * entries for a question nobody asked.
 *
 * Masking is applied on the server: without `identifier.reveal` the complete value is never in the
 * response at all, so there is nothing here for a developer-tools panel to recover.
 */
const props = defineProps<{ tac: string }>()

const activeOnly = ref(false)
const from = ref('')
const to = ref('')
const page = ref(1)
const pageSize = 50

const query = useDeviceIdentifiers()
const data = computed(() => query.data.value ?? null)

/**
 * Whether the panel has been asked for, separately from whether it holds data.
 *
 * The filters and the "Load" button used to key off the data. A failed request clears it, so
 * a filter that made the server fail took the filters away with it and put the button back: the
 * error was never shown, and every retry re-sent the same bad filter.
 */
const opened = ref(false)

function load(toPage = 1) {
  opened.value = true
  page.value = toPage
  query.mutate({
    tac: props.tac,
    activeOnly: activeOnly.value,
    from: from.value || null,
    to: to.value || null,
    page: toPage,
    pageSize,
  })
}

// Filters only narrow a list that has already been asked for, so they re-run it. They do not
// start one: this panel stays closed until somebody opens it.
watch([activeOnly, from, to], () => {
  if (opened.value) load(1)
})

// A different device is a different question. Anything on screen belongs to the previous one.
watch(
  () => props.tac,
  () => {
    query.reset()
    opened.value = false
  },
)

const masked = computed(() => data.value?.identifiers === 'Masked')

const problem = computed(() => {
  const error = query.error.value
  if (!error) return null
  if (error instanceof ApiError) {
    return error.problem?.detail ?? error.problem?.title ?? t('screens.roles.serverResponded', { v0: error.status })
  }
  return t('dashboard.errors.unreachable')
})
</script>

<template>
  <Card :title="t('dashboard.widget.options.identifiers')" :subtitle="t('screens.devices.everyIMEISIMAndNumberBoundTo')">
    <template #actions>
      <div v-if="opened" class="flex flex-wrap items-end gap-2">
        <label
          class="flex items-center gap-1.5 text-xs text-[var(--c-text-secondary)]"
        >
          <input v-model="activeOnly" type="checkbox" />
          {{ t('screens.devices.activeOnly') }}
        </label>
        <DateField
          v-model="from"
          :label="t('screens.devices.changedFrom')"
          class="tabular rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-2 py-1 text-xs"
        />
        <DateField
          v-model="to"
          :label="t('screens.devices.changedTo')"
          class="tabular rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-2 py-1 text-xs"
        />
      </div>
    </template>

    <!-- Closed until asked. -->
    <div v-if="!opened" class="py-6 text-center">
      <Button variant="primary" size="lg" @click="load(1)">{{ t('screens.devices.loadIdentifiers') }}</Button>
      <p class="mx-auto mt-2 max-w-md text-2xs text-[var(--c-text-muted)]">
        {{ t('screens.devices.thisIsBulkPersonalDataAndEvery') }}
      </p>
    </div>

    <p v-else-if="query.isPending.value" class="py-6 text-center text-sm text-[var(--c-text-muted)]">
      {{ t('dashboard.sharing.loading') }}
    </p>

    <p
      v-else-if="problem"
      class="rounded-[var(--radius-md)] border border-[var(--c-danger)] px-3 py-2 text-sm"
    >
      {{ problem }}
    </p>

    <template v-else-if="data">
      <div
        v-if="masked"
        class="mb-3 rounded-[var(--radius-md)] border px-2.5 py-1.5 text-xs text-[var(--c-text-secondary)]"
      >
        <I18nT keypath="screens.devices.redacted" scope="global">
          <template #permission><code dir="ltr" class="text-2xs">identifier.reveal</code></template>
        </I18nT>
      </div>

      <div v-if="data.items.length === 0" class="py-8 text-center">
        <p class="text-sm text-[var(--c-text-secondary)]">
          {{ t('screens.devices.noBindingsMatch') }}
        </p>
        <p v-if="from || to" class="mt-1 text-2xs text-[var(--c-text-muted)]">
          {{ t('screens.devices.aDateRangeExcludesEveryBindingThe') }}
        </p>
      </div>

      <div v-else class="overflow-x-auto">
        <table class="w-full border-collapse text-sm">
          <thead class="border-b text-xs text-[var(--c-text-secondary)]">
            <tr>
              <th scope="col" class="px-2 py-1.5 text-start font-medium">{{ t('dashboard.cards.risk.list.kind.imei') }}</th>
              <th scope="col" class="px-2 py-1.5 text-start font-medium">{{ t('screens.devices.imsi') }}</th>
              <th scope="col" class="px-2 py-1.5 text-start font-medium">{{ t('screens.devices.number') }}</th>
              <th scope="col" class="px-2 py-1.5 text-start font-medium">{{ t('screens.security.state') }}</th>
              <th scope="col" class="px-2 py-1.5 text-end font-medium">{{ t('screens.devices.lastChange') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(row, i) in data.items"
              :key="`${row.imei}-${row.imsi}-${row.msisdn}-${i}`"
              class="border-b last:border-0"
            >
              <td class="tabular px-2 py-1.5"><IdentifierText :value="row.imei" /></td>
              <td class="tabular px-2 py-1.5">
                <IdentifierText :value="row.imsi" />
                <DerivedIccid :imsi="row.imsi" />
              </td>
              <td class="tabular px-2 py-1.5"><IdentifierText :value="row.msisdn" /></td>
              <td class="px-2 py-1.5">
                <span
                  class="rounded-[var(--radius-sm)] px-1.5 py-0.5 text-2xs font-medium"
                  :style="{ color: row.isActive ? 'var(--viz-3)' : 'var(--c-text-muted)' }"
                >
                  {{ row.isActive ? t('charts.tooltip.active') : t('charts.tooltip.removed') }}
                </span>
              </td>
              <td
                class="tabular px-2 py-1.5 text-end text-xs text-[var(--c-text-muted)]"
                :title="row.lastChangeDate ? undefined : t('screens.devices.noDailyFileHasEverNamedThis')"
              >
                <DateText :value="row.lastChangeDate" :empty="t('screens.devices.dumpOnly')" />
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <Pagination
        v-if="data.total > pageSize"
        class="mt-3 border-t pt-2"
        :page="data.page"
        :page-size="data.pageSize"
        :total="data.total"
        :loading="query.isPending.value"
        @update:page="load($event)"
      />

      <p class="mt-3 border-t pt-2 text-2xs text-[var(--c-text-muted)]">
        <I18nT keypath="screens.devices.bindingQuery" scope="global" :plural="data.total">
          <template #n><span class="tabular">{{ formatFull(data.total) }}</span></template>
          <template #ms>{{ formatFull(data.timing.elapsedMs) }}</template>
        </I18nT>
        · <I18nT keypath="screens.devices.queryRows" scope="global" :plural="data.timing.rowsExamined">
          <template #rows><span class="tabular">{{ formatFull(data.timing.rowsExamined) }}</span></template>
        </I18nT>
      </p>
    </template>
  </Card>
</template>
