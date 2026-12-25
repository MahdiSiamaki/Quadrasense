<script setup lang="ts">
import Notice from '@/design-system/Notice.vue'
import { serviceText } from '@/i18n/service'
import HelpTip from '@/design-system/HelpTip.vue'
import StatusBadge from '@/design-system/StatusBadge.vue'
import DataTable, { type DataColumn } from '@/design-system/DataTable.vue'
import Sparkline from '@/design-system/Sparkline.vue'
import { formatFull } from '@/lib/format'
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
  useClientUse,
  useIntegrationClients,
  useRotateIntegrationSecret,
  type IntegrationClient,
  type IssuedSecret,
} from '@/api/integration'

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
/** Counted from the audit log, and asked for apart: the list is there before the counts are. */
const use = useClientUse()
const useOf = (client: IntegrationClient) => use.data.value?.find((u) => u.id === client.id)
const columns = computed<DataColumn[]>(() => [
  { key: 'system', label: t('appearance.theme.system') },
  { key: 'scopes', label: t('screens.integration.mayAskFor') },
  { key: 'status', label: t('dashboard.cards.risk.list.column.status') },
  { key: 'calls', label: t('clientUse.calls') },
  { key: 'last', label: t('clientUse.lastCall'), nowrap: true },
  { key: 'actions', label: t('screens.explorer.actions') },
])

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
    <PageHeader :title="t('settings.sections.apiClients')" article="api" :help="t('screens.integration.theSystemsThatCallPISIntegration')">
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
            :columns="columns"
            :rows="list"
            :row-key="client => client.id"
            :detail-label="client => t('clientUse.detail', { name: client.displayName })"
            compact
            two-lines
          >
            <template #cell="{ row: client, column }">
              <template v-if="column.key === 'system'">
                <p class="pt-1.5 font-medium"><bdi>{{ client.displayName }}</bdi></p>
                <p class="font-mono text-2xs text-[var(--c-text-muted)]"><bdi>{{ client.clientId }}</bdi></p>
                <p v-if="client.description" class="mt-0.5 max-w-prose pb-1.5 text-2xs text-[var(--c-text-secondary)]">
                  <bdi>{{ client.description }}</bdi>
                </p>
              </template>
              <template v-else-if="column.key === 'scopes'">
                <div class="flex flex-wrap gap-1 pt-1.5">
                  <span v-for="scope in client.scopes" :key="scope" class="inline-flex items-center gap-1">
                    <StatusBadge compact :dot="false" class="font-mono">{{ scope }}</StatusBadge>
                    <HelpTip article="api" v-if="scopes.find((s) => s.scope === scope)?.description" :label="scope" :text="serviceText(scopes.find((s) => s.scope === scope)?.description ?? '')" />
                  </span>
                </div>
                <p v-if="client.allowedNetworks.length" class="mt-1 pb-1.5 font-mono text-2xs text-[var(--c-text-muted)]">
                  <I18nT keypath="screens.integration.fromNetworks" scope="global">
                    <template #networks><bdi dir="ltr">{{ client.allowedNetworks.join(', ') }}</bdi></template>
                  </I18nT>
                </p>
              </template>
              <template v-else-if="column.key === 'status'">
                <span
                  class="inline-flex items-center gap-1.5 text-xs whitespace-nowrap"
                  :style="{ color: client.isActive ? 'var(--c-text-secondary)' : 'var(--c-text-muted)' }"
              >
                  <span
                    class="size-1.5 rounded-full"
                    :style="{ backgroundColor: client.isActive ? 'var(--c-success)' : 'var(--c-text-muted)' }"
                    aria-hidden="true"
                  />
                  {{ client.isActive ? t('screens.users.active2') : t('screens.users.deactivated') }}
                </span>
                <p
                  v-if="client.secretExpiresAt"
                  class="mt-0.5 text-2xs"
                  :class="expiry(client) === 'ok' ? 'text-[var(--c-text-muted)]' : 'font-medium text-[var(--c-warning-text)]'"
                  :data-testid="`expiry-${client.clientId}`"
              >
                  <I18nT :keypath="expiry(client) === 'expired' ? 'screens.integration.expiredAt' : 'screens.integration.expiresAt'" scope="global">
                    <template #when><DateText :value="client.secretExpiresAt" as="relative" /></template>
                  </I18nT>
                </p>
              </template>
              <template v-else-if="column.key === 'calls'">
                <div v-if="useOf(client)?.calls" class="tabular whitespace-nowrap">
                  {{ formatFull(useOf(client)!.calls) }}
                  <p class="text-2xs" :class="useOf(client)!.refused ? 'text-[var(--c-warning-text)]' : 'text-[var(--c-text-muted)]'">
                    {{ t('clientUse.refused', { n: formatFull(useOf(client)!.refused) }, useOf(client)!.refused) }}
                  </p>
                </div>
                <span v-else class="text-[var(--c-text-muted)]">{{ use.isPending.value ? '…' : t('clientUse.none') }}</span>
              </template>
              <template v-else-if="column.key === 'last'">
                <DateText v-if="useOf(client)?.lastCallAt" :value="useOf(client)!.lastCallAt" as="relative" />
                <span v-else class="text-[var(--c-text-muted)]">{{ t('time.never') }}</span>
              </template>
              <template v-else>
                <div class="flex justify-end gap-1.5">
                  <Button size="sm" :aria-label="t('screens.integration.change', { v0: client.displayName })" @click="editing = client">
                    {{ t('dashboard.cards.vendorMovement.column.change') }}
                  </Button>
                  <Button
                    size="sm"
                    :disabled="!client.isActive"
                    :aria-label="t('screens.integration.issueANewSecretFor', { v0: client.displayName })"
                    @click="(renewing = client), (renewProblem = null)"
              >
                    {{ t('screens.integration.newSecret') }}
                  </Button>
                  <HelpTip article="api"
                    v-if="!client.isActive"
                    :label="t('screens.integration.newSecret')"
                    :text="t('screens.integration.activateItFirstADeactivatedSystemObtains')"
                  />
                </div>
              </template>
            </template>
            <template #detail="{ row: client }">
              <div class="grid gap-6 lg:grid-cols-3">
                <div>
                  <h3 class="font-medium">{{ t('clientUse.questions') }}</h3>
                  <p v-if="!useOf(client)?.questions.length" class="mt-1 text-[var(--c-text-secondary)]">{{ t('clientUse.none') }}</p>
                  <dl v-else class="tabular mt-1 grid grid-cols-[1fr_auto_auto] gap-x-4 gap-y-1 text-[var(--c-text-secondary)]">
                    <template v-for="q in useOf(client)!.questions" :key="q.scope">
                      <dt><bdi dir="ltr" class="font-mono">{{ q.scope }}</bdi></dt>
                      <dd class="text-end">{{ formatFull(q.calls) }}</dd>
                      <dd class="text-end">{{ t('clientUse.refused', { n: formatFull(q.refused) }, q.refused) }}</dd>
                    </template>
                  </dl>
                </div>
                <div>
                  <h3 class="font-medium">{{ t('clientUse.reasons') }}</h3>
                  <p v-if="!useOf(client)?.reasons.length" class="mt-1 text-[var(--c-text-secondary)]">{{ t('clientUse.noRefusal') }}</p>
                  <dl v-else class="tabular mt-1 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-[var(--c-text-secondary)]">
                    <template v-for="r in useOf(client)!.reasons" :key="r.reason">
                      <dt>{{ t(`clientUse.why.${r.reason}`) }}</dt>
                      <dd class="text-end">{{ formatFull(r.count) }}</dd>
                    </template>
                  </dl>
                </div>
                <div>
                  <template v-if="useOf(client)?.trend.length">
                    <h3 class="font-medium">{{ t('reading.trend') }}</h3>
                    <Sparkline class="mt-1 mb-3" :values="useOf(client)!.trend" :label="t('clientUse.trend', { name: client.displayName })" />
                  </template>
                  <h3 class="font-medium">{{ t('screens.integration.lastToken') }}</h3>
                  <p class="mt-1 text-[var(--c-text-secondary)]">
                    <DateText v-if="client.lastTokenAt" :value="client.lastTokenAt" as="datetime" />
                    <template v-else>{{ t('time.never') }}</template>
                  </p>
                  <p class="mt-1 text-[var(--c-text-secondary)]">
                    <I18nT keypath="screens.integration.setAt" scope="global">
                      <template #when><DateText :value="client.secretSetAt" as="relative" /></template>
                    </I18nT>
                  </p>
                </div>
              </div>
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
