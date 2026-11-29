<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Card from '@/design-system/Card.vue'
import Button from '@/design-system/Button.vue'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import { ApiError } from '@/api/client'
import { useSignInPolicy, useUpdateSignInPolicy, type SignInPolicy } from '@/api/admin'

/**
 * The sign-in policy (ADR-030): how long sessions last, when an account locks, what a password must be.
 *
 * Read by whoever reads the audit log; changed by an administrator, and every change is audited with
 * what it was and what it became. A change applies to sessions started after it; idle sign-out and the
 * lockout apply at once. Password expiry and history are here and off, as the owner decided: NIST SP
 * 800-63B advises against forced rotation, and switching them on needs no release.
 */
const props = defineProps<{ canChange: boolean }>()

const policy = useSignInPolicy()
const save = useUpdateSignInPolicy()

type Field = keyof SignInPolicy

interface Knob {
  field: Field
  label: string
  unit: string
  /** The unit for exactly one, where English says it differently: "1 minute", not "1 minutes". */
  one?: string
  /** How a value reads, where "<value> <unit>" would not. */
  reads?: (value: number) => string
  min: number
  max: number
  /** A value outside the range that means "off". */
  off?: number
  offLabel?: string
}

const groups: { title: string; knobs: Knob[] }[] = [
  {
    title: 'Sessions',
    knobs: [
      { field: 'sessionHours', label: 'A session lasts at most', unit: 'hours', one: 'hour', min: 1, max: 24 },
      { field: 'idleMinutes', label: 'Signed out after idling', unit: 'minutes', min: 5, max: 480, off: 0, offLabel: 'never' },
      { field: 'rememberDays', label: '"Remember me" lasts', unit: 'days', one: 'day', min: 1, max: 30, off: 0, offLabel: 'not offered' },
    ],
  },
  {
    title: 'Lockout',
    knobs: [
      { field: 'lockoutAttempts', label: 'Locked after', unit: 'failures in a row', min: 3, max: 10 },
      { field: 'lockoutFirstMinutes', label: 'First lock', unit: 'minutes, doubling', one: 'minute, doubling', min: 1, max: 60 },
      { field: 'lockoutLongestMinutes', label: 'Longest lock', unit: 'minutes', one: 'minute', min: 1, max: 60 },
    ],
  },
  {
    title: 'Passwords',
    knobs: [
      { field: 'passwordMinLength', label: 'At least', unit: 'characters', min: 10, max: 64 },
      { field: 'passwordMaxAgeDays', label: 'Must be changed after', unit: 'days', min: 30, max: 365, off: 0, offLabel: 'never' },
      {
        field: 'passwordHistory',
        label: 'Earlier passwords refused',
        unit: 'most recent',
        reads: (value) => (value === 1 ? 'the most recent one' : `the ${value} most recent`),
        min: 1,
        max: 12,
        off: 0,
        offLabel: 'none',
      },
    ],
  },
]

const draft = ref<SignInPolicy | null>(null)
const editing = ref(false)
const saved = ref(false)

watch(
  () => policy.data.value,
  (current) => {
    if (current && !editing.value) draft.value = { ...current }
  },
  { immediate: true },
)

const changed = computed(() => {
  const current = policy.data.value
  return !!current && !!draft.value && (Object.keys(current) as Field[]).some((k) => current[k] !== draft.value![k])
})

function inRange(knob: Knob, value: number): boolean {
  return (knob.off !== undefined && value === knob.off) || (Number.isInteger(value) && value >= knob.min && value <= knob.max)
}

const localProblems = computed(() => {
  const d = draft.value
  if (!d) return {} as Partial<Record<Field, string>>
  const problems: Partial<Record<Field, string>> = {}
  for (const knob of groups.flatMap((g) => g.knobs)) {
    if (!inRange(knob, d[knob.field])) {
      problems[knob.field] = knob.off !== undefined
        ? `${knob.min} to ${knob.max}, or ${knob.off} for ${knob.offLabel}.`
        : `${knob.min} to ${knob.max}.`
    }
  }
  if (!problems.lockoutLongestMinutes && d.lockoutLongestMinutes < d.lockoutFirstMinutes) {
    problems.lockoutLongestMinutes = 'Not shorter than the first lock.'
  }
  return problems
})

const serverProblems = computed(() => {
  const e = save.error.value
  if (!(e instanceof ApiError)) return {} as Record<string, string>
  return Object.fromEntries(e.fieldErrors.map((f) => [f.field, f.message]))
})

function problem(field: Field): string | null {
  return localProblems.value[field] ?? serverProblems.value[field] ?? null
}

const canSave = computed(() => changed.value && Object.keys(localProblems.value).length === 0 && !save.isPending.value)

function describe(knob: Knob, value: number): string {
  if (knob.off !== undefined && value === knob.off) return knob.offLabel!
  if (knob.reads) return knob.reads(value)
  return `${value} ${value === 1 && knob.one ? knob.one : knob.unit}`
}

function start() {
  editing.value = true
  saved.value = false
  draft.value = policy.data.value ? { ...policy.data.value } : null
}

function cancel() {
  editing.value = false
  save.reset()
  draft.value = policy.data.value ? { ...policy.data.value } : null
}

async function submit() {
  if (!canSave.value || !draft.value) return
  try {
    await save.mutateAsync(draft.value)
    editing.value = false
    saved.value = true
  } catch {
    // Shown beside the fields, from the mutation's error.
  }
}

const inputClass =
  'w-20 rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-2 py-1 text-sm tabular text-right'
</script>

<template>
  <Card title="Sign-in policy" subtitle="Applies to every account">
    <template v-if="props.canChange && !editing" #actions>
      <Button size="sm" data-testid="change-policy" @click="start">Change</Button>
    </template>

    <AsyncBoundary
      :is-loading="policy.isPending.value"
      :is-error="policy.isError.value"
      :error="policy.error.value"
      min-height="8rem"
      @retry="policy.refetch()"
    >
      <form v-if="draft" class="grid gap-5 md:grid-cols-3" @submit.prevent="submit">
        <fieldset v-for="group in groups" :key="group.title" class="min-w-0">
          <legend class="text-xs font-semibold tracking-wide text-[var(--c-text-muted)] uppercase">{{ group.title }}</legend>
          <dl class="mt-2 flex flex-col gap-2.5">
            <div v-for="knob in group.knobs" :key="knob.field">
              <dt class="text-xs text-[var(--c-text-secondary)]">
                <label :for="`policy-${knob.field}`">{{ knob.label }}</label>
              </dt>
              <dd class="mt-0.5 text-sm">
                <template v-if="editing">
                  <span class="flex items-center gap-2">
                    <input
                      :id="`policy-${knob.field}`"
                      v-model.number="draft[knob.field]"
                      type="number"
                      :min="knob.off ?? knob.min"
                      :max="knob.max"
                      :class="inputClass"
                      :aria-invalid="problem(knob.field) ? 'true' : undefined"
                    />
                    <span class="text-xs text-[var(--c-text-muted)]">{{ knob.unit }}</span>
                  </span>
                  <span
                    v-if="problem(knob.field)"
                    class="mt-0.5 block text-xs text-[var(--c-danger-text)]"
                    role="alert"
                  >
                    {{ problem(knob.field) }}
                  </span>
                  <span v-else-if="knob.off !== undefined" class="mt-0.5 block text-2xs text-[var(--c-text-muted)]">
                    {{ knob.off }} for {{ knob.offLabel }}
                  </span>
                </template>
                <span v-else :data-testid="`policy-${knob.field}`">{{ describe(knob, draft[knob.field]) }}</span>
              </dd>
            </div>
          </dl>
        </fieldset>

        <div v-if="editing" class="flex flex-wrap items-center gap-2 border-t pt-3 md:col-span-3">
          <Button type="submit" variant="primary" :pending="save.isPending.value" :disabled="!canSave">Save policy</Button>
          <Button type="button" :disabled="save.isPending.value" @click="cancel">Cancel</Button>
          <p class="text-xs text-[var(--c-text-muted)]">
            Session lengths apply to sessions started after this; the lockout and idle sign-out, at once.
            Recorded in the audit log.
          </p>
        </div>
        <p v-else-if="saved" class="text-xs md:col-span-3" role="status">Saved, and recorded in the audit log.</p>
      </form>
    </AsyncBoundary>
  </Card>
</template>
