<script setup lang="ts">
import StoredText from '@/i18n/StoredText.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import { I18nT, useI18n } from 'vue-i18n'
import { computed } from 'vue'
import Button from '@/design-system/Button.vue'
import DateText from '@/design-system/DateText.vue'
import { useAuditIntegrity, useVerifyAuditIntegrity } from '@/api/admin'
import { formatFull } from '@/lib/format'

const { t } = useI18n()

/**
 * Whether the audit trail is still what was written (ADR-028).
 *
 * Every entry is sealed with an HMAC that also covers the seal before it, under a key the database
 * never holds; the server walks the chain hourly. Intact is said quietly - it is the normal state and
 * a page that shouts it every time teaches people to stop reading. Broken is an alert, with where the
 * chain first fails and what was found there, because that is where an investigation starts.
 */
const integrity = useAuditIntegrity()
const verify = useVerifyAuditIntegrity()

const state = computed(() => integrity.data.value)
const checked = computed(() => state.value?.checkedAt ?? null)
</script>

<template>
  <div v-if="state" class="text-sm" data-testid="audit-integrity">
    <div
      v-if="state.status === 'broken'"
      class="rounded-[var(--radius-md)] border px-3 py-2"
      :style="{
        borderColor: 'var(--c-danger)',
        backgroundColor: 'var(--c-danger-subtle)',
        color: 'var(--c-danger-text)',
      }"
      role="alert"
    >
      <div class="flex flex-wrap items-start justify-between gap-2">
        <div class="min-w-0">
          <p class="font-semibold">{{ t('screens.audit.theAuditTrailHasBeenAltered') }}</p>
          <p class="mt-0.5">
            <I18nT keypath="screens.audit.chainFails" scope="global">
              <template #seal><IdentifierText :value="String(state.firstBrokenSeq ?? '')" /></template>
              <template #problem><StoredText source="chain" :text="state.problem ?? ''" /></template>
            </I18nT>
          </p>
          <p class="mt-0.5 text-xs">
            <I18nT keypath="screens.audit.verifyCopy" scope="global">
              <template #when><DateText :value="checked" as="datetime" /></template>
            </I18nT>
          </p>
        </div>
        <Button size="sm" :pending="verify.isPending.value" @click="verify.mutate()">{{ t('screens.audit.checkAgain') }}</Button>
      </div>
    </div>

    <div
      v-else
      class="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border px-3 py-2 text-[var(--c-text-secondary)]"
      role="status"
    >
      <p class="min-w-0">
        <template v-if="state.status === 'intact'">
          <span class="font-medium text-[var(--c-text)]">{{ t('screens.audit.sealedAndIntact') }}</span>
          <I18nT keypath="screens.audit.intact" scope="global" :plural="state.sealed">
            <template #n>{{ formatFull(state.sealed) }}</template>
            <template #when><DateText :value="checked" as="relative" /></template>
          </I18nT>
          <template v-if="state.unsealed > 0">
            {{ t('screens.audit.pending', { n: formatFull(state.unsealed) }) }}
          </template>
          <template v-if="state.unverifiable > 0">
            {{ t('screens.audit.unknownKey', { n: formatFull(state.unverifiable) }) }}
          </template>
        </template>
        <template v-else-if="state.status === 'unavailable'">
          <span class="font-medium text-[var(--c-text)]">{{ t('screens.audit.notSealed') }}</span>
          {{ t('screens.audit.thisServerHasNoKeySoEntries') }}
        </template>
        <template v-else>
          <span class="font-medium text-[var(--c-text)]">{{ t('screens.audit.notCheckedYet') }}</span>
          {{ t('screens.audit.theServerChecksTheChainWithinA') }}
        </template>
      </p>
      <Button
        v-if="state.status !== 'unavailable'"
        size="sm"
        :pending="verify.isPending.value"
        @click="verify.mutate()"
      >
        {{ t('screens.audit.checkNow') }}
      </Button>
    </div>

    <p
      v-if="verify.isError.value"
      class="mt-1 text-xs text-[var(--c-danger-text)]"
      role="alert"
    >
      {{ t('screens.audit.theCheckCouldNotRunTryAgain') }}
    </p>
  </div>
</template>
