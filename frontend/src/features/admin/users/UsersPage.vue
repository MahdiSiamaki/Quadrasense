<script setup lang="ts">
import { param, useFilterAddress, useFilterText } from '@/lib/useFilterAddress'
import Select from '@/design-system/Select.vue'
import Search from '@/design-system/Search.vue'
import Field from '@/design-system/Field.vue'
import FilterResults from '@/design-system/FilterResults.vue'
import FilterBar from '@/design-system/FilterBar.vue'
import PageHeader from '@/design-system/PageHeader.vue'
import { roleName } from '@/i18n/service'
import { useI18n } from 'vue-i18n'
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import Card from '@/design-system/Card.vue'
import Button from '@/design-system/Button.vue'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import DateText from '@/design-system/DateText.vue'
import Pagination from '@/design-system/Pagination.vue'
import CreateUserDialog from './CreateUserDialog.vue'
import { useAdministratorCount, useRoles, useUsers, type UserFilters } from '@/api/admin'
import { useAuth, Permission } from '@/features/auth/useAuth'
import { formatFull } from '@/lib/format'

const { t } = useI18n()

/**
 * The user list.
 *
 * Two facts get a column each because they answer different questions. "Active" is an
 * administrator's decision; "locked" is a consequence of failed sign-ins that clears itself. A
 * single status column would conflate a person who left the company with one who mistyped their
 * password five times.
 */
const { can } = useAuth()

const search = ref('')
const roleFilter = ref('')
const activeFilter = ref<'all' | 'active' | 'inactive'>('all')
const sort = ref<'displayName' | 'lastLogin' | 'created'>('displayName')
const page = ref(1)
const creating = ref(false)

const roles = useRoles()

const active = computed({
  get: () => activeFilter.value === 'all' ? '' : String(activeFilter.value === 'active'),
  set: (value: string) => { activeFilter.value = !value ? 'all' : value === 'true' ? 'active' : 'inactive' },
})
useFilterAddress({
  role: param(roleFilter, v => !roles.data.value || roles.data.value.some(r => r.code === v)),
  active: param(active, ['true', 'false']),
  sort: param(sort, ['displayName', 'lastLogin', 'created']),
}, { page, privateFilters: [search] })
watch(roles.data, values => {
  if (values && !values.some(r => r.code === roleFilter.value)) roleFilter.value = ''
})
const { draft } = useFilterText(search)
const chips = computed(() => {
  const role = roles.data.value?.find(r => r.code === roleFilter.value)
  return [
    search.value && { text: search.value, remove: () => { search.value = '' } },
    roleFilter.value && { text: role ? roleName(role) : roleFilter.value, remove: () => { roleFilter.value = '' } },
    activeFilter.value !== 'all' && {
      text: activeFilter.value === 'active' ? t('screens.users.activeOnly') : t('screens.users.deactivatedOnly'),
      remove: () => { activeFilter.value = 'all' },
    },
  ]
})

const filters = computed<UserFilters>(() => ({
  search: search.value.trim() || undefined,
  role: roleFilter.value || undefined,
  active: activeFilter.value === 'all' ? undefined : activeFilter.value === 'active',
  sort: sort.value,
  page: page.value,
  pageSize: 25,
}))

const users = useUsers(filters)

// Fewer than two accounts that can manage users and roles: the guard stops the last one being
// removed, but nothing in the application can help if that one person's password or phone is lost.
const administrators = useAdministratorCount()
const fewAdministrators = computed(() => {
  const count = administrators.data.value?.count
  return count !== undefined && count < 2 ? count : null
})

</script>

<template>
  <div class="flex flex-col gap-5">
    <PageHeader :title="t('settings.sections.users')" :help="t('screens.users.whoCanSignInAndWhatEach')">
      <template #actions>
        <Button v-if="can(Permission.UserManage)" variant="primary" @click="creating = true">
          {{ t('screens.users.newUser') }}
        </Button>
      </template>
    </PageHeader>

    <div
      v-if="fewAdministrators !== null"
      class="rounded-[var(--radius-md)] border px-3 py-2 text-sm"
      :style="{
        borderColor: 'var(--c-warning)',
        backgroundColor: 'var(--c-warning-subtle)',
        color: 'var(--c-warning-text)',
      }"
      role="status"
      data-testid="few-administrators"
    >
      <p class="font-medium">
        {{
          fewAdministrators === 1
            ? t('screens.users.onlyOneActiveAccountCanManageUsers')
            : t('screens.users.noSingleActiveAccountCanManageBoth')
        }}
      </p>
      <p class="mt-0.5">
        {{ t('screens.users.ifThatPersonLosesTheirPasswordOr') }}
      </p>
    </div>

    <FilterBar :chips="chips">
      <Field v-slot="{ control }" control-id="user-search" :label="t('screens.users.searchUsers')">
        <Search v-bind="control" v-model="draft" :placeholder="t('dashboard.widget.options.any')" />
      </Field>
      <Field v-slot="{ control }" control-id="user-role" :label="t('pages.role')">
        <Select v-bind="control" v-model="roleFilter">
          <option value="">{{ t('screens.users.allRoles') }}</option>
          <option v-for="role in roles.data.value ?? []" :key="role.code" :value="role.code" dir="auto">
            {{ roleName(role) }}
          </option>
        </Select>
      </Field>
      <Field v-slot="{ control }" control-id="user-active" :label="t('dashboard.cards.risk.list.column.status')">
        <Select v-bind="control" v-model="activeFilter">
          <option value="all">{{ t('screens.users.activeAndInactive') }}</option>
          <option value="active">{{ t('screens.users.activeOnly') }}</option>
          <option value="inactive">{{ t('screens.users.deactivatedOnly') }}</option>
        </Select>
      </Field>
    </FilterBar>
    <Card flush>
      <template #actions>
        <div class="flex items-center gap-3">
          <span v-if="users.data.value" class="tabular text-xs text-[var(--c-text-muted)]">
            {{ t('screens.users.userCount', { n: formatFull(users.data.value.total) }, users.data.value.total) }}
          </span>
          <Field v-slot="{ control }" control-id="user-sort" hide-label :label="t('screens.users.sort')">
            <Select v-bind="control" v-model="sort" size="sm">
              <option value="displayName">{{ t('dashboard.naming.name') }}</option>
              <option value="lastLogin">{{ t('screens.users.lastSignIn') }}</option>
              <option value="created">{{ t('screens.users.newest') }}</option>
            </Select>
          </Field>
        </div>
      </template>
      <FilterResults :count="users.data.value?.total" :pending="users.isPlaceholderData.value" :failed="users.isError.value" :revision="users.dataUpdatedAt.value" />
      <AsyncBoundary
        :is-loading="users.isPending.value"
        :is-error="users.isError.value"
        :error="users.error.value"
        :is-empty="(users.data.value?.items.length ?? 0) === 0"
        :empty-message="t('screens.users.noUsersMatchTheseFilters')"
        min-height="20rem"
        gap="none"
        @retry="users.refetch()"
      >
        <div class="overflow-x-auto" :class="{ 'opacity-60': users.isPlaceholderData.value }">
          <table class="w-full text-start text-sm">
            <thead
              class="border-b text-2xs tracking-wide text-[var(--c-text-muted)] uppercase"
            >
              <tr>
                <th scope="col" class="px-4 py-2 font-medium">{{ t('pages.user') }}</th>
                <th scope="col" class="px-4 py-2 font-medium">{{ t('settings.sections.roles') }}</th>
                <th scope="col" class="px-4 py-2 font-medium">{{ t('dashboard.cards.risk.list.column.status') }}</th>
                <th scope="col" class="px-4 py-2 font-medium">{{ t('screens.users.lastSignIn') }}</th>
              </tr>
            </thead>
            <tbody class="divide-y">
              <tr
                v-for="user in users.data.value?.items ?? []"
                :key="user.id"
                class="hover:bg-[var(--c-surface-hover)]"
              >
                <td class="px-4 py-2.5">
                  <RouterLink
                    :to="`/settings/users/${user.id}`"
                    class="font-medium hover:text-[var(--c-accent)] hover:underline"
                  >
                    <bdi>{{ user.displayName }}</bdi>
                  </RouterLink>
                  <p class="text-2xs text-[var(--c-text-muted)]">
                    <bdi dir="ltr">{{ user.username }}</bdi><template v-if="user.jobTitle"> · <bdi>{{ user.jobTitle }}</bdi></template>
                  </p>
                </td>

                <td class="px-4 py-2.5">
                  <!--
                    Roles as chips, and "no role" spelled out. An empty cell reads as missing
                    data; an account with no role is a real and slightly alarming state, because
                    it can sign in and do nothing.
                  -->
                  <div v-if="user.roles.length" class="flex flex-wrap gap-1">
                    <span
                      v-for="role in user.roles"
                      :key="role.id"
                      class="rounded-full bg-[var(--c-surface-sunken)] px-1.5 py-0.5 text-2xs text-[var(--c-text-secondary)]"
                    >
                      <bdi>{{ roleName(role) }}</bdi>
                    </span>
                  </div>
                  <span v-else class="text-2xs text-[var(--c-warning-text)]">
                    {{ t('auth.noAccess.noRole') }}
                  </span>
                </td>

                <td class="px-4 py-2.5">
                  <span
                    class="inline-flex items-center gap-1.5 text-xs"
                    :style="{
                      color: user.isActive ? 'var(--c-text-secondary)' : 'var(--c-text-muted)',
                    }"
                  >
                    <span
                      class="size-1.5 rounded-full"
                      :style="{
                        backgroundColor: user.isActive
                          ? 'var(--c-success)'
                          : 'var(--c-text-muted)',
                      }"
                      aria-hidden="true"
                    />
                    {{ user.isActive ? t('screens.users.active2') : t('screens.users.deactivated') }}
                  </span>
                  <span
                    v-if="user.isLocked"
                    class="ms-1.5 rounded-full px-1.5 py-0.5 text-2xs font-medium"
                    :style="{
                      backgroundColor: 'var(--c-warning-subtle)',
                      color: 'var(--c-warning-text)',
                    }"
                    :title="t('screens.users.temporarilyLockedByFailedSignInAttempts')"
                  >
                    {{ t('screens.users.locked2') }}
                  </span>
                </td>

                <td class="tabular px-4 py-2.5 text-xs text-[var(--c-text-secondary)]">
                  <DateText v-if="user.lastLoginAt" :value="user.lastLoginAt" as="relative" />
                  <span v-else class="text-[var(--c-text-muted)]">{{ t('time.never') }}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <Pagination
          :page="users.data.value?.page ?? 1"
          :page-size="users.data.value?.pageSize ?? 25"
          :total="users.data.value?.total ?? 0"
          :loading="users.isFetching.value"
          @update:page="(p) => (page = p)"
        />
      </AsyncBoundary>
    </Card>

    <CreateUserDialog :open="creating" @close="creating = false" />
  </div>
</template>
