<script setup lang="ts">
import { I18nT, useI18n } from 'vue-i18n'
import { computed, ref } from 'vue'
import Button from '@/design-system/Button.vue'
import Card from '@/design-system/Card.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import DateText from '@/design-system/DateText.vue'
import { useTacVersions, useActivateTacVersion, type TacActivation, type TacVersion } from './useTacVersions'
import { formatFull } from '@/lib/format'
import { ApiError } from '@/api/client'

const { t, te } = useI18n()

/**
 * TAC versions, and the decision to activate one.
 *
 * The panel exists because activation is deliberately not automatic. An uploaded GSMA snapshot
 * is loaded, checked and diffed, and then stops — TAC decides the manufacturer and model shown
 * on every screen, so a bad file that activated itself would be wrong everywhere at once.
 *
 * What makes the decision possible rather than a leap of faith is the diff: how many TACs the
 * file adds, removes and changes, against a measured norm of 1,000–1,650 a month. A figure far
 * outside that is stated as such rather than left for the reader to notice.
 */
const versions = useTacVersions()
const activate = useActivateTacVersion()

const confirming = ref<number | null>(null)
const result = ref<TacActivation | null>(null)
const failure = ref<string | null>(null)

/** The observed monthly revision, from the only two data points the project has. */
const EXPECTED_MONTHLY_CHANGE = 1650

function changeTotal(version: TacVersion): number {
  return (version.tacsAdded ?? 0) + (version.tacsRemoved ?? 0) + (version.tacsUpdated ?? 0)
}

function isUnusual(version: TacVersion): boolean {
  return version.diffAgainstId !== null && changeTotal(version) > EXPECTED_MONTHLY_CHANGE * 6
}

const rows = computed(() => versions.data.value ?? [])

async function confirm(id: number) {
  failure.value = null
  result.value = null

  try {
    result.value = await activate.mutateAsync(id)
  } catch (error) {
    failure.value =
      error instanceof ApiError
        ? (error.problem?.detail ?? error.message)
        : t('screens.imports.theVersionCouldNotBeActivated')
  } finally {
    confirming.value = null
  }
}

function versionStatus(status: string) {
  const key = 'screens.imports.tac' + status
  return te(key) ? t(key) : status
}

const tone: Record<string, string> = {
  Active: 'var(--c-success-text)',
  Ready: 'var(--c-warning-text)',
  Superseded: 'var(--c-text-muted)',
  Failed: 'var(--c-danger-text)',
  Draft: 'var(--c-text-muted)',
  Processing: 'var(--c-accent)',
}
</script>

<template>
  <Card
    :title="t('screens.imports.deviceDatabaseVersions')"
    :subtitle="t('screens.imports.anUploadedGSMASnapshotNeverChangesThe')"
    flush
  >
    <p
      v-if="result"
      class="mx-4 mt-3 rounded-[var(--radius-md)] bg-[var(--c-success-subtle)] px-3 py-2 text-xs text-[var(--c-success-text)]"
      role="status"
    >
      <I18nT v-if="result.messageCode === 'tac.activated'" keypath="screens.imports.tacActivated" scope="global">
        <template #version><IdentifierText :value="result.versionLabel" /></template>
      </I18nT>
      <I18nT v-else-if="result.messageCode === 'tac.replaced' && result.replacedVersionLabel" keypath="screens.imports.tacReplaced" scope="global">
        <template #version><IdentifierText :value="result.versionLabel" /></template>
        <template #previous><IdentifierText :value="result.replacedVersionLabel" /></template>
      </I18nT>
      <bdi v-else>{{ result.message }}</bdi>
    </p>
    <p
      v-if="failure"
      class="mx-4 mt-3 rounded-[var(--radius-md)] bg-[var(--c-danger-subtle)] px-3 py-2 text-xs text-[var(--c-danger-text)]"
      role="alert"
    >
      {{ failure }}
    </p>

    <ul>
      <li v-for="version in rows" :key="version.id" class="border-b px-4 py-3 last:border-0">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="min-w-0">
            <div class="flex items-center gap-2">
              <span class="text-sm font-semibold">{{ version.versionLabel }}</span>
              <span
                class="rounded-full px-2 py-0.5 text-2xs font-medium"
                :style="{ color: tone[version.status], backgroundColor: 'var(--c-surface-sunken)' }"
              >
                {{ versionStatus(version.status) }}
              </span>
            </div>
            <p class="mt-0.5 text-xs text-[var(--c-text-muted)]">
              {{ t('screens.imports.tacCount', { n: formatFull(version.rowCount ?? 0) }, version.rowCount ?? 0) }}
              <template v-if="version.datasetDate">
                · <I18nT keypath="screens.imports.datedFile" scope="global"><template #day><DateText :value="version.datasetDate" /></template></I18nT>
              </template>
              <template v-if="version.activatedAt">
                · <I18nT :keypath="version.activatedBy ? 'screens.imports.activationActor' : 'screens.imports.activationTime'" scope="global">
                  <template #when><DateText :value="version.activatedAt" as="relative" /></template>
                  <template #actor><bdi>{{ version.activatedBy }}</bdi></template>
                </I18nT>
              </template>
            </p>
          </div>

          <div class="flex shrink-0 items-center gap-2">
            <button
              v-if="version.status === 'Ready' || version.status === 'Superseded'"
              type="button"
              class="rounded-[var(--radius-md)] border px-3 py-1.5 text-xs font-medium hover:bg-[var(--c-surface-hover)] disabled:opacity-50"
              :disabled="activate.isPending.value"
              @click="confirming = version.id"
            >
              {{ version.status === 'Superseded' ? t('screens.imports.rollBackToThis') : t('screens.imports.activate') }}
            </button>
          </div>
        </div>

        <!-- The diff. Without it, activation is a leap of faith. -->
        <dl
          v-if="version.diffAgainstId !== null"
          class="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-xs"
        >
          <div class="flex gap-1.5">
            <dt class="text-[var(--c-text-muted)]">{{ t('charts.tooltip.added') }}</dt>
            <dd class="tabular font-medium text-[var(--c-success-text)]">
              +{{ formatFull(version.tacsAdded ?? 0) }}
            </dd>
          </div>
          <div class="flex gap-1.5">
            <dt class="text-[var(--c-text-muted)]">{{ t('charts.tooltip.removed') }}</dt>
            <dd class="tabular font-medium text-[var(--c-danger-text)]">
              −{{ formatFull(version.tacsRemoved ?? 0) }}
            </dd>
          </div>
          <div class="flex gap-1.5">
            <dt class="text-[var(--c-text-muted)]">{{ t('screens.imports.changed') }}</dt>
            <dd class="tabular font-medium text-[var(--c-warning-text)]">
              {{ formatFull(version.tacsUpdated ?? 0) }}
            </dd>
          </div>
          <div class="flex gap-1.5">
            <dt class="text-[var(--c-text-muted)]">{{ t('screens.imports.unchanged') }}</dt>
            <dd class="tabular text-[var(--c-text-secondary)]">
              {{ formatFull(version.tacsUnchanged ?? 0) }}
            </dd>
          </div>
        </dl>

        <p v-if="isUnusual(version)" class="mt-1.5 text-xs text-[var(--c-warning-text)]">
          {{ t('screens.imports.unusualChanges', { n: formatFull(changeTotal(version)) }, changeTotal(version)) }}
        </p>

        <!-- Confirmation is inline and states the consequence, not a generic "are you sure". -->
        <div
          v-if="confirming === version.id"
          class="mt-3 rounded-[var(--radius-md)] border border-[var(--c-warning)] bg-[var(--c-warning-subtle)] p-3"
        >
          <p class="text-xs">
            <I18nT keypath="screens.imports.activateVersion" scope="global">
              <template #version><strong><IdentifierText :value="version.versionLabel" /></strong></template>
            </I18nT>
          </p>
          <div class="mt-2 flex gap-2">
            <Button variant="primary" size="sm" :pending="activate.isPending.value" @click="confirm(version.id)">
              {{ activate.isPending.value ? t('screens.imports.activating2') : t('screens.imports.yesActivateIt') }}
            </Button>
            <Button size="sm" :disabled="activate.isPending.value" @click="confirming = null">{{ t('actions.cancel') }}</Button>
          </div>
        </div>
      </li>
    </ul>

    <p
      v-if="!rows.length"
      class="px-4 py-6 text-center text-sm text-[var(--c-text-muted)]"
    >
      {{ t('screens.imports.noTACVersionsRecordedYet') }}
    </p>
  </Card>
</template>
