<script setup lang="ts">
import Notice from '@/design-system/Notice.vue'
import { serviceText } from '@/i18n/service'
import HelpTip from '@/design-system/HelpTip.vue'
import StatusBadge from '@/design-system/StatusBadge.vue'
import DataTable from '@/design-system/DataTable.vue'
import PageHeader from '@/design-system/PageHeader.vue'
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
    <PageHeader :title="t('settings.sections.apiClients')" :help="t('screens.integration.theSystemsThatCallPISIntegration')">
      <template #actions>
        <Button variant="primary" @click="editing = 'new'">{{ t('screens.integration.registerASystem') }}</Button>
      </template>
    </PageHeader>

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
          <DataTable
            :label="t('settings.sections.apiClients')"
            :rows="list"
            :row-key="client => client.id"
            compact
            two-lines
          >
            <template #headers>
              <th scope="col" class="font-medium">{{ t('appearance.theme.system') }}</th>
              <th scope="col" class="font-medium">{{ t('screens.integration.mayAskFor') }}</th>
              <th scope="col" class="font-medium">{{ t('dashboard.cards.risk.list.column.status') }}</th>
              <th scope="col" class="font-medium">{{ t('screens.integration.lastToken') }}</th>
              <th scope="col" class="font-medium"><span class="sr-only">{{ t('screens.explorer.actions') }}</span></th>
            </template>
            <template #cells="{ row: client }">
              <td>
                <p class="font-medium"><bdi>{{ client.displayName }}</bdi></p>
                <p class="font-mono text-2xs text-[var(--c-text-muted)]"><bdi>{{ client.clientId }}</bdi></p>
                <p v-if="client.description" class="mt-0.5 max-w-prose text-2xs text-[var(--c-text-secondary)]">
                  <bdi>{{ client.description }}</bdi>
                </p>
              </td>

              <td>
                <div class="flex flex-wrap gap-1">
                  <span v-for="scope in client.scopes" :key="scope" class="inline-flex items-center gap-1">
                    <StatusBadge compact :dot="false" class="font-mono">{{ scope }}</StatusBadge>
                    <HelpTip v-if="scopes.find((s) => s.scope === scope)?.description" :label="scope" :text="serviceText(scopes.find((s) => s.scope === scope)?.description ?? '')" />
                  </span>
                </div>
              </td>

              <td>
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

              <td class="tabular text-xs text-[var(--c-text-secondary)]">
                <DateText v-if="client.lastTokenAt" :value="client.lastTokenAt" as="relative" />
                <span v-else class="text-[var(--c-text-muted)]">{{ t('time.never') }}</span>
              </td>

              <td>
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
            </template>
          </DataTable>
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
      <Notice v-if="renewProblem" tone="danger">{{ renewProblem }}</Notice>
      <template #actions>
        <Button variant="ghost" :disabled="rotate.isPending.value" @click="renewing = null">{{ t('actions.cancel') }}</Button>
        <Button type="submit" variant="danger" :pending="rotate.isPending.value">{{ t('screens.integration.issueANewSecret') }}</Button>
      </template>
    </Modal>

    <IssuedSecretDialog :issued="issued" @close="issued = null" />
  </div>
</template>
