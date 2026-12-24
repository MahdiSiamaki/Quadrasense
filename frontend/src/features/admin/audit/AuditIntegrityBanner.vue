<script setup lang="ts">
import Notice from '@/design-system/Notice.vue'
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
    <Notice v-if="state.status === 'broken'" tone="danger">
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
      <template #action>
        <Button size="sm" :pending="verify.isPending.value" @click="verify.mutate()">{{ t('screens.audit.checkAgain') }}</Button>
      </template>
    </Notice>

    <Notice v-else>
      <p class="min-w-0">
        <template v-if="state.status === 'intact'">
          <span class="font-medium text-[var(--c-text)]">{{ t('screens.audit.sealedAndIntact') }}</span>{{ ' ' }}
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
      <template #action>
        <Button
          v-if="state.status !== 'unavailable'"
          size="sm"
          :pending="verify.isPending.value"
          @click="verify.mutate()"
        >
          {{ t('screens.audit.checkNow') }}
        </Button>
      </template>
    </Notice>

    <Notice v-if="verify.isError.value" class="mt-1" tone="danger">
      {{ t('screens.audit.theCheckCouldNotRunTryAgain') }}
    </Notice>
  </div>
  <!-- Held while the check loads, in the notice's shape, so the list under it does not drop when it comes (R43). -->
  <div
    v-else-if="integrity.isPending.value"
    class="flex h-[2.625rem] animate-pulse items-center rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-3"
    aria-hidden="true"
  >
    <span class="h-3 w-2/3 rounded bg-[var(--c-surface-sunken)]" />
  </div>
</template>
