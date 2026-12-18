<script setup lang="ts">
import { I18nT, useI18n } from 'vue-i18n'
import { computed, ref } from 'vue'
import Card from '@/design-system/Card.vue'
import Button from '@/design-system/Button.vue'
import Modal from '@/design-system/Modal.vue'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import DateText from '@/design-system/DateText.vue'
import IntegrationClientDialog from './IntegrationClientDialog.vue'
import IssuedSecretDialog from './IssuedSecretDialog.vue'
import { ApiError } from '@/api/client'
import {
  useIntegrationClients,
  useRotateIntegrationSecret,
  type IntegrationClient,
  type IssuedSecret,
} from '@/api/integration'
import { formatDateTimeBoth } from '@/lib/format'

const { t } = useI18n()

/**
 * The systems that call PI's integration API (ADR-024): who they are, what each may ask for, and
 * whether it still does.
 *
 * Until 2026-11-12 this was an API call only (`/api/v1/integration/clients`); the routes, their
 * checks and their audit are unchanged - this page is what an administrator reads and presses.
 *
 * "Last token" is the column worth looking at. A system that has not asked for a token in weeks
 * is an integration nobody noticed stopping, or a secret that should be withdrawn.
 */
const clients = useIntegrationClients()
const rotate = useRotateIntegrationSecret()

/** The dialog: null closed, 'new' registering, a client changing it. */
const editing = ref<IntegrationClient | 'new' | null>(null)
const renewing = ref<IntegrationClient | null>(null)
const issued = ref<IssuedSecret | null>(null)
const renewProblem = ref<string | null>(null)

const scopes = computed(() => clients.data.value?.scopes ?? [])
const list = computed(() =>
  [...(clients.data.value?.clients ?? [])].sort(
    (a, b) => Number(b.isActive) - Number(a.isActive) || a.displayName.localeCompare(b.displayName),
  ),
)

/** Two weeks' notice, as the administrators' notice gives (ADR-030). */
const WARN_MS = 14 * 24 * 60 * 60 * 1000

function expiry(client: IntegrationClient): 'ok' | 'soon' | 'expired' {
  if (!client.secretExpiresAt) return 'ok'
  const left = Date.parse(client.secretExpiresAt) - Date.now()
  return left <= 0 ? 'expired' : left < WARN_MS ? 'soon' : 'ok'
}

function onIssued(secret: IssuedSecret) {
  editing.value = null
  issued.value = secret
}

async function renew() {
  if (!renewing.value) return
  renewProblem.value = null

  try {
    const secret = await rotate.mutateAsync(renewing.value.id)
    renewing.value = null
    issued.value = secret
  } catch (error) {
    renewProblem.value =
      error instanceof ApiError ? (error.problem?.detail ?? error.problem?.title ?? null) : t('dashboard.errors.unreachable')
  }
}
</script>

<template>
  <div class="flex flex-col gap-5">
    <header class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 class="text-lg font-semibold tracking-tight">{{ t('settings.sections.apiClients') }}</h2>
        <p class="mt-0.5 text-sm text-[var(--c-text-secondary)]">
          {{ t('screens.integration.theSystemsThatCallPISIntegration') }}
        </p>
      </div>
      <Button variant="primary" @click="editing = 'new'">{{ t('screens.integration.registerASystem') }}</Button>
    </header>

    <Card flush>
      <AsyncBoundary
        :is-loading="clients.isPending.value"
        :is-error="clients.isError.value"
        :error="clients.error.value"
        :is-empty="list.length === 0"
        :empty-message="t('screens.integration.noSystemIsRegisteredYetASystem')"
        min-height="14rem"
        gap="none"
        @retry="clients.refetch()"
      >
        <!--
          relative: the visually hidden "Actions" label is absolutely positioned, and a scroll box that
          is not positioned does not contain it - at phone width it sat past the table's end and widened
          the whole page by 81px (measured, 2026-11-12).
        -->
        <div class="relative overflow-x-auto">
          <table class="w-full text-start text-sm">
            <thead class="border-b text-2xs tracking-wide whitespace-nowrap text-[var(--c-text-muted)] uppercase">
              <tr>
                <th scope="col" class="px-4 py-2 font-medium">{{ t('appearance.theme.system') }}</th>
                <th scope="col" class="px-4 py-2 font-medium">{{ t('screens.integration.mayAskFor') }}</th>
                <th scope="col" class="px-4 py-2 font-medium">{{ t('dashboard.cards.risk.list.column.status') }}</th>
                <th scope="col" class="px-4 py-2 font-medium">{{ t('screens.integration.lastToken') }}</th>
                <th scope="col" class="px-4 py-2 font-medium"><span class="sr-only">{{ t('screens.explorer.actions') }}</span></th>
              </tr>
            </thead>
            <tbody class="divide-y">
              <tr v-for="client in list" :key="client.id" class="align-top hover:bg-[var(--c-surface-hover)]">
                <td class="px-4 py-2.5">
                  <p class="font-medium"><bdi>{{ client.displayName }}</bdi></p>
                  <p class="font-mono text-2xs text-[var(--c-text-muted)]"><bdi>{{ client.clientId }}</bdi></p>
                  <p v-if="client.description" class="mt-0.5 max-w-prose text-2xs text-[var(--c-text-secondary)]">
                    <bdi>{{ client.description }}</bdi>
                  </p>
                </td>

                <td class="px-4 py-2.5">
                  <div class="flex flex-wrap gap-1">
                    <span
                      v-for="scope in client.scopes"
                      :key="scope"
                      class="rounded-full bg-[var(--c-surface-sunken)] px-1.5 py-0.5 font-mono text-2xs text-[var(--c-text-secondary)]"
                      :title="scopes.find((s) => s.scope === scope)?.description"
                    >
                      {{ scope }}
                    </span>
                  </div>
                </td>

                <td class="px-4 py-2.5">
                  <span
                    class="inline-flex items-center gap-1.5 text-xs"
                    :style="{ color: client.isActive ? 'var(--c-text-secondary)' : 'var(--c-text-muted)' }"
                  >
                    <span
                      class="size-1.5 rounded-full"
                      :style="{ backgroundColor: client.isActive ? 'var(--c-success)' : 'var(--c-text-muted)' }"
                      aria-hidden="true"
                    />
                    {{ client.isActive ? t('screens.users.active2') : t('screens.users.deactivated') }}
                  </span>
                  <p class="mt-0.5 text-2xs text-[var(--c-text-muted)]" :title="formatDateTimeBoth(client.secretSetAt)">
                    <I18nT keypath="screens.integration.setAt" scope="global">
                      <template #when><DateText :value="client.secretSetAt" as="relative" /></template>
                    </I18nT>
                  </p>
                  <p
                    v-if="client.secretExpiresAt"
                    class="mt-0.5 text-2xs"
                    :class="expiry(client) === 'ok' ? 'text-[var(--c-text-muted)]' : 'font-medium text-[var(--c-warning-text)]'"
                    :title="formatDateTimeBoth(client.secretExpiresAt)"
                    :data-testid="`expiry-${client.clientId}`"
                  >
                    <I18nT :keypath="expiry(client) === 'expired' ? 'screens.integration.expiredAt' : 'screens.integration.expiresAt'" scope="global">
                      <template #when><DateText :value="client.secretExpiresAt" as="relative" /></template>
                    </I18nT>
                  </p>
                  <p v-if="client.allowedNetworks.length" class="mt-0.5 font-mono text-2xs text-[var(--c-text-muted)]">
                    <I18nT keypath="screens.integration.fromNetworks" scope="global">
                      <template #networks><bdi dir="ltr">{{ client.allowedNetworks.join(', ') }}</bdi></template>
                    </I18nT>
                  </p>
                </td>

                <td class="tabular px-4 py-2.5 text-xs text-[var(--c-text-secondary)]">
                  <DateText v-if="client.lastTokenAt" :value="client.lastTokenAt" as="relative" />
                  <span v-else class="text-[var(--c-text-muted)]">{{ t('time.never') }}</span>
                </td>

                <td class="px-4 py-2.5">
                  <div class="flex justify-end gap-1.5">
                    <Button size="sm" :aria-label="t('screens.integration.change', { v0: client.displayName })" @click="editing = client">
                      {{ t('dashboard.cards.vendorMovement.column.change') }}
                    </Button>
                    <Button
                      size="sm"
                      :disabled="!client.isActive"
                      :aria-label="t('screens.integration.issueANewSecretFor', { v0: client.displayName })"
                      :title="client.isActive ? undefined : t('screens.integration.activateItFirstADeactivatedSystemObtains')"
                      @click="(renewing = client), (renewProblem = null)"
                    >
                      {{ t('screens.integration.newSecret') }}
                    </Button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </AsyncBoundary>
    </Card>

    <IntegrationClientDialog
      :open="editing !== null"
      :client="editing === 'new' ? null : editing"
      :scopes="scopes"
      @close="editing = null"
      @issued="onIssued"
    />

    <!-- Withdrawing a secret breaks the system until it is given the new one: asked, not assumed. -->
    <Modal
      :open="renewing !== null"
      size="sm"
      :title="t('screens.integration.aNewSecretFor', { v0: renewing?.displayName ?? '' })"
      :description="t('screens.integration.theCurrentSecretStopsWorkingNowAnd')"
      :busy="rotate.isPending.value"
      @close="renewing = null"
      @submit="renew"
    >
      <p v-if="renewProblem" class="text-xs text-[var(--c-danger-text)]" role="alert">{{ renewProblem }}</p>
      <template #actions>
        <Button variant="ghost" :disabled="rotate.isPending.value" @click="renewing = null">{{ t('actions.cancel') }}</Button>
        <Button type="submit" variant="danger" :pending="rotate.isPending.value">{{ t('screens.integration.issueANewSecret') }}</Button>
      </template>
    </Modal>

    <IssuedSecretDialog :issued="issued" @close="issued = null" />
  </div>
</template>
