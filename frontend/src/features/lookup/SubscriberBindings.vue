<script setup lang="ts">
import { formatFull } from '@/lib/format'
import { I18nT, useI18n } from 'vue-i18n'
import { ref, watch } from 'vue'
import { lookupMsisdn, type LookupResult } from '@/api/dashboard'
import { ApiError } from '@/api/client'
import Card from '@/design-system/Card.vue'
import DateText from '@/design-system/DateText.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import DerivedIccid from './DerivedIccid.vue'

const { t } = useI18n()

/**
 * Every device-SIM binding for one subscriber number, active and historical.
 *
 * Was the Subscriber lookup page; it is the Explorer's details for a number now, and the number
 * comes from the Explorer's search box. The request is the same audited lookup, sent in the body,
 * once each time the number changes.
 */
const props = defineProps<{ msisdn: string }>()

const result = ref<LookupResult | null>(null)
const error = ref<unknown>(null)
const isLoading = ref(false)

/** Cancels an in-flight lookup when a new one starts. */
let controller: AbortController | null = null

async function search(value: string) {
  controller?.abort()
  controller = new AbortController()

  isLoading.value = true
  error.value = null

  try {
    result.value = await lookupMsisdn(value, controller.signal)
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return
    error.value = e
    result.value = null
  } finally {
    isLoading.value = false
  }
}

watch(() => props.msisdn, (value) => void search(value), { immediate: true })

function errorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    const fields = e.fieldErrors.map((f) => f.message)
    if (fields.length) return fields.join(' ')
    return e.problem?.title ?? t('screens.lookup.lookupFailed')
  }
  return t('screens.lookup.lookupFailed')
}

function correlationId(e: unknown): string | null {
  return e instanceof ApiError ? e.correlationId : null
}
</script>

<template>
  <div class="flex flex-col gap-5">
    <p v-if="isLoading && !result" class="text-sm text-[var(--c-text-muted)]" role="status">{{ t('screens.lookup.lookingUp') }}</p>

    <div
      v-if="error"
      class="rounded-[var(--radius-md)] border border-[var(--c-danger)] bg-[var(--c-danger-subtle)] p-4"
      role="alert"
    >
      <p class="text-sm font-semibold">{{ errorMessage(error) }}</p>
      <p v-if="correlationId(error)" class="mt-1 font-mono text-2xs text-[var(--c-text-muted)]">
        <I18nT keypath="screens.lookup.correlation" scope="global">
          <template #id><IdentifierText :value="correlationId(error) ?? ''" /></template>
        </I18nT>
      </p>
    </div>

    <Card
      v-if="result"
      :title="t('screens.devices.binding', { v0: formatFull(result.count) }, result.count)"
      flush
    >
      <template #subtitle>
        <IdentifierText :value="result.msisdn" :kind="result.wellFormed ? 'msisdn' : null" /><template v-if="!result.wellFormed"> — {{ t('screens.lookup.unusualLengthShownForReview') }}</template>
      </template>

      <!-- Masking is a server decision; the page reports it rather than performing it. -->
      <p
        v-if="result.identifiers === 'Masked'"
        class="mx-4 my-3 rounded-[var(--radius-md)] bg-[var(--c-warning-subtle)] px-3 py-2 text-xs"
      >
        <I18nT keypath="screens.lookup.maskedBindings" scope="global">
          <template #permission><code dir="ltr" class="font-mono">identifier.reveal</code></template>
        </I18nT>
      </p>

      <div v-if="result.count === 0" class="px-4 py-8 text-center text-sm text-[var(--c-text-secondary)]">
        {{ result.leftOut ? t('screens.lookup.thisNumberHoldsNoHandset') : t('screens.lookup.noBindingsFoundForThisNumber') }}
      </div>

      <div v-else class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead>
            <tr class="border-b text-start text-xs text-[var(--c-text-muted)]">
              <th class="px-4 py-2 font-medium">{{ t('dashboard.cards.risk.list.column.status') }}</th>
              <th class="px-4 py-2 font-medium">{{ t('dashboard.cards.risk.list.kind.imei') }}</th>
              <th class="px-4 py-2 font-medium">{{ t('pages.device') }}</th>
              <th class="px-4 py-2 font-medium">{{ t('screens.devices.type') }}</th>
              <th class="px-4 py-2 font-medium">{{ t('screens.devices.imsi') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="b in result.bindings"
              :key="`${b.imsi}-${b.imei}`"
              class="border-b last:border-0 hover:bg-[var(--c-surface-hover)]"
            >
              <td class="px-4 py-2.5">
                <span
                  class="inline-flex items-center rounded-full px-2 py-0.5 text-2xs font-medium"
                  :class="
                    b.isActive
                      ? 'bg-[var(--c-success-subtle)] text-[var(--c-success-text)]'
                      : 'bg-[var(--c-surface-sunken)] text-[var(--c-text-muted)]'
                  "
                >
                  {{ b.isActive ? t('screens.users.active2') : t('screens.lookup.inactive') }}
                </span>
                <!--
                  A binding no daily file has ever mentioned is active only because the initial
                  dump listed it and nothing has removed it. The dump covers a 30-day window, not
                  an instant, so it can list several handsets one subscriber used that month -
                  which is why one SIM can show more than one Active row. Saying so turns a row
                  that looks like broken data into one that is merely unconfirmed.
                -->
                <span
                  v-if="b.isActive && !b.lastChangeDate"
                  class="mt-0.5 block text-2xs text-[var(--c-text-muted)]"
                  :title="t('screens.lookup.listedInTheInitialDump202512')"
                >
                  {{ t('screens.lookup.fromInitialDumpUnconfirmed') }}
                </span>
                <span
                  v-else-if="b.lastChangeDate"
                  class="mt-0.5 block text-2xs text-[var(--c-text-muted)]"
                >
                  <I18nT :keypath="b.isActive ? 'screens.lookup.confirmedOn' : 'screens.lookup.removedOn'" scope="global">
                    <template #day><DateText :value="b.lastChangeDate" /></template>
                  </I18nT>
                </span>
              </td>
              <td class="px-4 py-2.5 font-mono text-xs tabular">
                <IdentifierText :value="b.imei" kind="imei" />
              </td>
              <td class="px-4 py-2.5">
                <span v-if="b.marketingName">{{ b.marketingName }}</span>
                <span v-else class="text-[var(--c-text-muted)] italic">{{ t('screens.lookup.unknownDevice') }}</span>
                <span v-if="b.manufacturer" class="ms-1.5 text-xs text-[var(--c-text-muted)]">
                  {{ b.manufacturer }}
                </span>
              </td>
              <td class="px-4 py-2.5 text-[var(--c-text-secondary)]">{{ b.deviceType ?? '—' }}</td>
              <td class="px-4 py-2.5 font-mono text-xs tabular text-[var(--c-text-secondary)]">
                <IdentifierText :value="b.imsi" />
                <DerivedIccid :imsi="b.imsi" />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </Card>
  </div>
</template>
