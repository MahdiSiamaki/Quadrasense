<script setup lang="ts">
import { roleDescription, roleName, serviceText } from '@/i18n/service'
import { formatFull } from '@/lib/format'
import { I18nT, useI18n } from 'vue-i18n'
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import Card from '@/design-system/Card.vue'
import Button from '@/design-system/Button.vue'
import Modal from '@/design-system/Modal.vue'
import TextField from '@/design-system/TextField.vue'
import Toggle from '@/design-system/Toggle.vue'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import DateText from '@/design-system/DateText.vue'
import {
  useDeleteRole,
  usePermissionCatalogue,
  useRole,
  useRoleMembers,
  useSetRolePermissions,
  useSetRoleTwoStep,
  useUpdateRole,
} from '@/api/admin'
import { useSignInOptions } from '@/api/auth'
import { useAuth, Permission } from '@/features/auth/useAuth'
import { ApiError } from '@/api/client'

const { t } = useI18n()

/**
 * One role: its permissions, and the people who hold it.
 *
 * Permissions are edited in place with a save button rather than saving on each click. A role
 * change affects everyone holding it at once, and an interface that commits on every checkbox
 * would apply five half-finished states to a dozen people while an administrator makes up their
 * mind.
 *
 * The count of affected members is stated next to the save button for the same reason: "Save"
 * means something different when eleven people are about to gain an ability.
 */
const route = useRoute()
const router = useRouter()
const { can } = useAuth()

const signInOptions = useSignInOptions()
const setTwoStep = useSetRoleTwoStep()

/** Asked before it applies: every member is held back until they have set it up. */
const requiringTwoStep = ref(false)

function changeTwoStep(required: boolean) {
  if (required) {
    requiringTwoStep.value = true
    return
  }

  if (roleId.value !== null) setTwoStep.mutate({ id: roleId.value, required: false })
}

async function confirmTwoStep() {
  if (roleId.value !== null) {
    await setTwoStep.mutateAsync({ id: roleId.value, required: true }).catch(() => undefined)
  }

  requiringTwoStep.value = false
}

const roleId = computed(() => {
  const raw = route.params['id']
  const parsed = Number(Array.isArray(raw) ? raw[0] : raw)
  return Number.isFinite(parsed) ? parsed : null
})

const role = useRole(roleId)
const members = useRoleMembers(roleId)
const catalogue = usePermissionCatalogue()

const savePermissions = useSetRolePermissions()
const saveDetails = useUpdateRole()
const remove = useDeleteRole()

const manage = computed(() => can(Permission.RoleManage))

// --------------------------------------------------------- permissions
const draft = ref<string[]>([])

watch(
  () => role.data.value,
  (value) => {
    if (value) draft.value = [...value.permissionCodes]
  },
  { immediate: true },
)

const dirty = computed(() => {
  const current = role.data.value?.permissionCodes ?? []
  if (current.length !== draft.value.length) return true
  const set = new Set(draft.value)
  return current.some((code) => !set.has(code))
})

const added = computed(() => {
  const current = new Set(role.data.value?.permissionCodes ?? [])
  return draft.value.filter((code) => !current.has(code))
})

const removed = computed(() => {
  const next = new Set(draft.value)
  return (role.data.value?.permissionCodes ?? []).filter((code) => !next.has(code))
})

const categories = computed(() => {
  const groups = new Map<string, NonNullable<typeof catalogue.data.value>>()
  for (const permission of catalogue.data.value ?? []) {
    const list = groups.get(permission.category) ?? []
    list.push(permission)
    groups.set(permission.category, list)
  }
  return [...groups.entries()]
})

function toggle(code: string) {
  draft.value = draft.value.includes(code)
    ? draft.value.filter((c) => c !== code)
    : [...draft.value, code]
}

function reset() {
  draft.value = [...(role.data.value?.permissionCodes ?? [])]
  savePermissions.reset()
}

async function submitPermissions() {
  if (roleId.value === null || !dirty.value) return
  try {
    await savePermissions.mutateAsync({ id: roleId.value, permissionCodes: draft.value })
  } catch {
    // Rendered below. The draft is deliberately kept so the edit is not lost.
  }
}

// ------------------------------------------------------------- details
const editingDetails = ref(false)
const displayName = ref('')
const description = ref('')

watch(editingDetails, (open) => {
  if (!open) return
  displayName.value = role.data.value?.displayName ?? ''
  description.value = role.data.value?.description ?? ''
  saveDetails.reset()
})

async function submitDetails() {
  if (roleId.value === null) return
  try {
    await saveDetails.mutateAsync({
      id: roleId.value,
      displayName: displayName.value.trim(),
      description: description.value.trim(),
    })
    editingDetails.value = false
  } catch {
    // Rendered in the dialog.
  }
}

// -------------------------------------------------------------- delete
const deleting = ref(false)

async function submitDelete() {
  if (roleId.value === null) return
  try {
    await remove.mutateAsync(roleId.value)
    deleting.value = false
    await router.push('/settings/roles')
  } catch {
    // Rendered in the dialog.
  }
}

function message(error: unknown): string | null {
  if (!error) return null
  if (error instanceof ApiError) {
    return error.problem?.detail ?? error.problem?.title ?? t('screens.roles.serverResponded', { v0: error.status })
  }
  return t('dashboard.errors.unreachable')
}

const permissionError = computed(() => message(savePermissions.error.value))
const deleteError = computed(() => message(remove.error.value))
</script>

<template>
  <div class="flex flex-col gap-5">
    <nav class="text-xs text-[var(--c-text-muted)]">
      <RouterLink to="/settings/roles" class="hover:text-[var(--c-text)] hover:underline">
        {{ t('settings.sections.roles') }}
      </RouterLink>
      <span aria-hidden="true"> / </span>
      <span>{{ role.data.value ? roleName(role.data.value) : '…' }}</span>
    </nav>

    <AsyncBoundary
      :is-loading="role.isPending.value"
      :is-error="role.isError.value"
      :error="role.error.value"
      min-height="20rem"
      @retry="role.refetch()"
    >
      <template v-if="role.data.value">
        <header class="flex flex-wrap items-start justify-between gap-4">
          <div class="min-w-0">
            <h2 class="flex items-center gap-2 text-lg font-semibold tracking-tight">
              <bdi>{{ roleName(role.data.value) }}</bdi>
              <span
                v-if="role.data.value.isSystem"
                class="rounded-full bg-[var(--c-surface-sunken)] px-2 py-0.5 text-xs text-[var(--c-text-muted)]"
              >
                {{ t('screens.roles.builtIn') }}
              </span>
            </h2>
            <p class="mt-0.5 text-sm text-[var(--c-text-secondary)]">
              <code dir="ltr" class="text-xs">{{ role.data.value.code }}</code>
              · {{ roleDescription(role.data.value) || t('screens.roles.noDescription') }}
            </p>
          </div>

          <div v-if="manage" class="flex items-center gap-2">
            <Button size="sm" @click="editingDetails = true">{{ t('actions.rename') }}</Button>
            <Button
              v-if="!role.data.value.isSystem"
              size="sm"
              variant="danger"
              @click="deleting = true"
            >
              {{ t('screens.roles.delete') }}
            </Button>
          </div>
        </header>

        <div class="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <Card
            :title="t('screens.roles.permissions')"
            :subtitle="t('screens.roles.ofSelected', { v0: formatFull(draft.length), v1: formatFull(catalogue.data.value?.length ?? 0) })"
            flush
          >
            <template v-if="manage" #actions>
              <div class="flex items-center gap-2">
                <Button v-if="dirty" size="sm" @click="reset">{{ t('actions.discard') }}</Button>
                <Button
                  size="sm"
                  variant="primary"
                  :disabled="!dirty"
                  :pending="savePermissions.isPending.value"
                  @click="submitPermissions"
                >
                  {{ t('actions.save') }}
                </Button>
              </div>
            </template>

            <!--
              What is about to change, and to how many people, before it happens. A permission
              grid gives no sense of scale on its own, and "Save" on a role held by eleven people
              is a different act from "Save" on an empty one.
            -->
            <p
              v-if="dirty"
              class="border-b px-4 py-2 text-xs"
              :style="{ backgroundColor: 'var(--c-warning-subtle)', color: 'var(--c-warning-text)' }"
            >
              <template v-if="added.length">+{{ formatFull(added.length) }} {{ t('charts.tooltip.added') }}</template>
              <template v-if="added.length && removed.length"> · </template>
              <template v-if="removed.length">−{{ formatFull(removed.length) }} {{ t('charts.tooltip.removed') }}</template>
              ·
              {{
                role.data.value.memberCount === 0
                  ? t('screens.roles.nobodyHoldsThisRoleYet')
                  : t('screens.roles.affectedImmediately', { n: formatFull(role.data.value.memberCount) }, role.data.value.memberCount)
              }}
            </p>

            <p
              v-if="permissionError"
              class="border-b px-4 py-2 text-xs"
              :style="{ backgroundColor: 'var(--c-danger-subtle)', color: 'var(--c-danger-text)' }"
              role="alert"
            >
              {{ permissionError }}
            </p>

            <div
              v-for="[category, permissions] in categories"
              :key="category"
              class="border-b last:border-b-0"
            >
              <h3
                class="bg-[var(--c-surface-sunken)] px-4 py-1.5 text-2xs font-medium tracking-wide text-[var(--c-text-muted)] uppercase"
              >
                {{ serviceText(category) }}
              </h3>

              <ul class="divide-y">
                <li v-for="permission in permissions" :key="permission.code">
                  <label
                    class="flex items-start gap-3 px-4 py-2.5"
                    :class="manage ? 'cursor-pointer hover:bg-[var(--c-surface-hover)]' : ''"
                  >
                    <input
                      type="checkbox"
                      class="mt-1"
                      :checked="draft.includes(permission.code)"
                      :disabled="!manage"
                      @change="toggle(permission.code)"
                    />
                    <span class="min-w-0 flex-1">
                      <span class="flex flex-wrap items-center gap-1.5 text-sm">
                        <span class="font-medium">{{ serviceText(permission.displayName) }}</span>
                        <code dir="ltr" class="text-2xs text-[var(--c-text-muted)]">
                          {{ permission.code }}
                        </code>
                        <span
                          v-if="permission.isDangerous"
                          class="rounded-full px-1.5 py-0.5 text-2xs font-medium"
                          :style="{
                            backgroundColor: 'var(--c-warning-subtle)',
                            color: 'var(--c-warning-text)',
                          }"
                        >
                          {{ t('screens.roles.sensitive2') }}
                        </span>
                      </span>
                      <span class="mt-0.5 block text-xs text-[var(--c-text-muted)]">
                        {{ serviceText(permission.description) }}
                      </span>
                    </span>
                  </label>
                </li>
              </ul>
            </div>
          </Card>

          <div class="flex flex-col gap-5">
            <Card
              v-if="signInOptions.data.value?.twoStepAvailable || role.data.value.twoStepRequired"
              :title="t('screens.roles.signingIn')"
            >
              <!-- Demanded of every account on this system (ADR-027): a role's own setting changes
                   nothing while that holds, so it is shown as on and cannot be changed here. -->
              <Toggle
                v-if="signInOptions.data.value?.twoStepRequiredForEveryone"
                :model-value="true"
                :label="t('screens.roles.requireTwoStepSignIn')"
                :description="t('screens.roles.everyAccountOnThisSystemMustSet')"
                on-label="Required for everyone"
                off-label="Optional"
                disabled
              />
              <Toggle
                v-else
                :model-value="role.data.value.twoStepRequired"
                :label="t('screens.roles.requireTwoStepSignIn')"
                :description="t('screens.roles.membersMustSetUpAnAuthenticatorApp')"
                on-label="Required"
                off-label="Optional"
                :disabled="!manage || setTwoStep.isPending.value"
                @update:model-value="changeTwoStep"
              />
            </Card>

            <Card :title="t('screens.roles.members', { v0: formatFull(role.data.value.memberCount) })" flush>
              <AsyncBoundary
                :is-loading="members.isPending.value"
                :is-error="members.isError.value"
                :error="members.error.value"
                :is-empty="(members.data.value?.length ?? 0) === 0"
                :empty-message="t('screens.roles.nobodyHoldsThisRole')"
                min-height="6rem"
                @retry="members.refetch()"
              >
                <ul class="divide-y">
                  <li v-for="member in members.data.value ?? []" :key="member.id">
                    <RouterLink
                      :to="`/settings/users/${member.id}`"
                      class="flex items-center justify-between gap-3 px-4 py-2 hover:bg-[var(--c-surface-hover)]"
                    >
                      <span class="min-w-0">
                        <bdi class="truncate-name text-sm"><bdi>{{ member.displayName }}</bdi></bdi>
                        <span class="block text-2xs text-[var(--c-text-muted)]">
                          <bdi>{{ member.username }}</bdi>
                        </span>
                      </span>
                      <span
                        v-if="!member.isActive"
                        class="shrink-0 text-2xs text-[var(--c-text-muted)]"
                      >
                        {{ t('screens.roles.deactivated') }}
                      </span>
                    </RouterLink>
                  </li>
                </ul>
              </AsyncBoundary>
            </Card>

            <Card :title="t('screens.roles.history')">
              <dl class="flex flex-col gap-2 text-xs">
                <div>
                  <dt class="text-[var(--c-text-muted)]">{{ t('screens.roles.created') }}</dt>
                  <dd class="tabular">
                    <I18nT v-if="role.data.value.createdBy" keypath="screens.roles.historyActor" scope="global">
                      <template #when><DateText :value="role.data.value.createdAt" as="datetime" /></template>
                      <template #actor><bdi>{{ role.data.value.createdBy }}</bdi></template>
                    </I18nT>
                    <DateText v-else :value="role.data.value.createdAt" as="datetime" />
                  </dd>
                </div>
                <div>
                  <dt class="text-[var(--c-text-muted)]">{{ t('screens.roles.lastChanged') }}</dt>
                  <dd class="tabular">
                    <I18nT v-if="role.data.value.updatedBy" keypath="screens.roles.historyActor" scope="global">
                      <template #when><DateText :value="role.data.value.updatedAt" as="datetime" /></template>
                      <template #actor><bdi>{{ role.data.value.updatedBy }}</bdi></template>
                    </I18nT>
                    <DateText v-else :value="role.data.value.updatedAt" as="datetime" />
                  </dd>
                </div>
              </dl>
              <p class="mt-3 border-t pt-2.5 text-xs text-[var(--c-text-muted)]">
                {{ t('screens.roles.everyChangeToThisRoleSPermissions') }}
              </p>
            </Card>
          </div>
        </div>
      </template>
    </AsyncBoundary>

    <Modal
      :open="editingDetails"
      :title="t('screens.roles.renameRole')"
      :description="t('screens.roles.theCodeCannotChangeAuditEntriesAnd')"
      :busy="saveDetails.isPending.value"
      @close="editingDetails = false"
      @submit="submitDetails"
    >
      <div class="flex flex-col gap-3.5">
        <TextField v-model="displayName" :label="t('dashboard.naming.name')" required autofocus />
        <TextField v-model="description" :label="t('dashboard.naming.description')" />
      </div>

      <template #actions>
        <Button variant="ghost" :disabled="saveDetails.isPending.value" @click="editingDetails = false">
          {{ t('actions.cancel') }}
        </Button>
        <Button
          type="submit"
          variant="primary"
          :pending="saveDetails.isPending.value"
          :disabled="!displayName.trim()"
        >
          {{ t('actions.save') }}
        </Button>
      </template>
    </Modal>

    <Modal
      :open="deleting"
      :title="t('screens.roles.delete2', { v0: role.data.value?.displayName ?? t('screens.roles.role') })"
      :description="t('screens.roles.thisCannotBeUndoneARoleWith')"
      size="sm"
      :busy="remove.isPending.value"
      @close="deleting = false"
    >
      <p class="text-sm">
        <template v-if="(role.data.value?.memberCount ?? 0) > 0">
          {{ t('screens.roles.stillHeld', { n: formatFull(role.data.value?.memberCount ?? 0) }, role.data.value?.memberCount ?? 0) }}
        </template>
        <template v-else> {{ t('screens.roles.nobodyHoldsThisRoleSoNobodyLoses') }} </template>
      </p>

      <p
        v-if="deleteError"
        class="mt-3 rounded-[var(--radius-md)] border px-2.5 py-2 text-xs"
        :style="{
          borderColor: 'var(--c-danger)',
          backgroundColor: 'var(--c-danger-subtle)',
          color: 'var(--c-danger-text)',
        }"
        role="alert"
      >
        {{ deleteError }}
      </p>

      <template #actions>
        <Button variant="ghost" :disabled="remove.isPending.value" @click="deleting = false">{{ t('actions.cancel') }}</Button>
        <Button
          variant="danger"
          :pending="remove.isPending.value"
          :disabled="(role.data.value?.memberCount ?? 0) > 0"
          @click="submitDelete"
        >
          {{ t('screens.roles.deleteRole') }}
        </Button>
      </template>
    </Modal>

    <Modal
      :open="requiringTwoStep"
      :title="t('screens.roles.requireTwoStepSignIn2')"
      size="sm"
      :description="t('screens.roles.twoStepMembers', { n: formatFull(role.data.value?.memberCount ?? 0) }, role.data.value?.memberCount ?? 0)"
      :busy="setTwoStep.isPending.value"
      @close="requiringTwoStep = false"
    >
      <template #actions>
        <Button variant="ghost" :disabled="setTwoStep.isPending.value" @click="requiringTwoStep = false">
          {{ t('actions.cancel') }}
        </Button>
        <Button variant="primary" :pending="setTwoStep.isPending.value" @click="confirmTwoStep">
          {{ t('screens.roles.requireIt') }}
        </Button>
      </template>
    </Modal>
  </div>
</template>
