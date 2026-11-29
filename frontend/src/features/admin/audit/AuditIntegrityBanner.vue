<script setup lang="ts">
import { computed } from 'vue'
import Button from '@/design-system/Button.vue'
import { useAuditIntegrity, useVerifyAuditIntegrity } from '@/api/admin'
import { formatDateTime, formatFull, formatRelative } from '@/lib/format'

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
          <p class="font-semibold">The audit trail has been altered.</p>
          <p class="mt-0.5">
            The chain first fails at seal {{ state.firstBrokenSeq }}: {{ state.problem }}
          </p>
          <p class="mt-0.5 text-xs">
            Checked {{ formatDateTime(checked) }}. Compare with the copy in the SIEM, which has every
            entry with its seal.
          </p>
        </div>
        <Button size="sm" :pending="verify.isPending.value" @click="verify.mutate()">Check again</Button>
      </div>
    </div>

    <div
      v-else
      class="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border px-3 py-2 text-[var(--c-text-secondary)]"
      role="status"
    >
      <p class="min-w-0">
        <template v-if="state.status === 'intact'">
          <span class="font-medium text-[var(--c-text)]">Sealed and intact.</span>
          Every one of {{ formatFull(state.sealed) }} entries still matches its seal, checked
          <time :datetime="checked ?? undefined" :title="formatDateTime(checked)">{{ formatRelative(checked) }}</time>.
          <template v-if="state.unsealed > 0">
            {{ formatFull(state.unsealed) }} waiting to be sealed.
          </template>
          <template v-if="state.unverifiable > 0">
            {{ formatFull(state.unverifiable) }} sealed under a key this server does not hold.
          </template>
        </template>
        <template v-else-if="state.status === 'unavailable'">
          <span class="font-medium text-[var(--c-text)]">Not sealed.</span>
          This server has no key, so entries are kept append-only but not chained.
        </template>
        <template v-else>
          <span class="font-medium text-[var(--c-text)]">Not checked yet.</span>
          The server checks the chain within a minute of starting, and hourly after that.
        </template>
      </p>
      <Button
        v-if="state.status !== 'unavailable'"
        size="sm"
        :pending="verify.isPending.value"
        @click="verify.mutate()"
      >
        Check now
      </Button>
    </div>

    <p
      v-if="verify.isError.value"
      class="mt-1 text-xs text-[var(--c-danger-text)]"
      role="alert"
    >
      The check could not run. Try again in a moment.
    </p>
  </div>
</template>
