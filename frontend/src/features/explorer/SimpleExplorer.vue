<script setup lang="ts">
import Field from '@/design-system/Field.vue'
import FieldInput from '@/design-system/FieldInput.vue'
import { I18nT, useI18n } from 'vue-i18n'
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import Button from '@/design-system/Button.vue'
import Card from '@/design-system/Card.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import Tabs, { tabId, type Tab } from '@/design-system/Tabs.vue'
import SegmentedControl, { type SegmentOption } from '@/design-system/SegmentedControl.vue'
import { iccidNote } from '@/api/iccid'
import { Permission, useAuth } from '@/features/auth/useAuth'
import ImsiSearchPanel from '@/features/lookup/ImsiSearchPanel.vue'
import RelationshipGraph from '@/features/lookup/RelationshipGraph.vue'
import SubscriberBindings from '@/features/lookup/SubscriberBindings.vue'
import TimelineView from '@/features/timeline/TimelineView.vue'
import { handedOver, takePrefill } from '@/lib/prefill'
import EntityPanel from './EntityPanel.vue'
import ExtractDialog from '@/features/extracts/ExtractDialog.vue'
import { KIND_NAME, KIND_PERMISSION, readIdentifier, type KindChoice, type Resolved } from './identifier'

const { t } = useI18n()

/**
 * The Explorer's Simple mode: one search box, and what is known about what it finds.
 *
 * Each view is the page it replaced, calling the same endpoint: Details is Subscriber lookup for a
 * number, IMSI search for a SIM and the entity summary for a handset; Relationships is the
 * Relationship explorer, dual-SIM pairs included; History is the timeline. A view sends its request
 * when it is first opened for an identifier, not before - each is an audited lookup, and the audit
 * log should say what somebody looked at, not what a page prefetched.
 *
 * Following a link - a neighbour, a SIM in a prefix list, a binding in the timeline - opens that
 * identifier here and keeps a Back trail. The trail is page state: identifiers never reach the
 * address bar, the history or a Referer.
 */
const route = useRoute()
const router = useRouter()
const { can } = useAuth()

type View = 'details' | 'relationships' | 'history'

const permitted = (kind: Resolved['kind']) => can(KIND_PERMISSION[kind])

/**
 * The types offered: only those this user may look up. An ICCID is searched as the IMSI it was
 * derived from, so it is offered with the IMSI's permission (it was listed and disabled until
 * 2026-10-26, when the owner gave the operator's numbering).
 */
const kinds = computed<SegmentOption<KindChoice>[]>(() => [
  { value: 'auto', get label() { return t('screens.explorer.auto') }, get title() { return t('screens.explorer.tellTheTypeFromTheLength') } },
  ...(permitted('msisdn') ? [{ value: 'msisdn' as const, get label() { return t('screens.explorer.msisdn') }, get title() { return t('dashboard.cards.quickLookup.msisdn.label') } }] : []),
  ...(permitted('imsi') ? [{ value: 'imsi' as const, get label() { return t('screens.devices.imsi') }, get title() { return t('screens.explorer.simCompleteOrByPrefix') } }] : []),
  ...(permitted('imsi') ? [{ value: 'iccid' as const, get label() { return t('screens.explorer.iccid') }, get title() { return iccidNote() } }] : []),
  ...(permitted('imei') ? [{ value: 'imei' as const, get label() { return t('dashboard.cards.risk.list.kind.imei') }, get title() { return t('screens.explorer.handset') } }] : []),
])

/** The type named in the address - from an old /lookup link, or this page's own last choice. */
function kindFromRoute(): KindChoice {
  const named = route.query['kind']
  return kinds.value.some((k) => k.value === named && !k.disabled) ? (named as KindChoice) : 'auto'
}

const choice = ref<KindChoice>(kindFromRoute())
const input = ref('')

// The type, not the identifier, is kept in the address, so Refresh and Back keep it.
watch(choice, (value) => {
  const kind = value === 'auto' ? undefined : value
  if (route.query['kind'] !== kind) void router.replace({ query: { ...route.query, kind } })
})
watch(
  () => route.query['kind'],
  () => {
    choice.value = kindFromRoute()
  },
)

const reading = computed(() => readIdentifier(input.value, choice.value))

/** Why the search cannot run, or null when it can. */
const problem = computed<string | null>(() => {
  const r = reading.value
  if (!r.ok) return r.problem
  return permitted(r.resolved.kind)
    ? null
    : t('screens.explorer.lookingUpANeedsThePermission', { v0: KIND_NAME[r.resolved.kind], v1: KIND_PERMISSION[r.resolved.kind] })
})

const tac = computed(() => {
  const r = reading.value
  return !r.ok && r.tac && can(Permission.DeviceView) ? r.tac : null
})

/** Identifiers opened, most recent last. Page state only - never the URL. */
const trail = ref<Resolved[]>([])
const current = computed(() => trail.value[trail.value.length - 1] ?? null)
const previous = computed(() => trail.value[trail.value.length - 2] ?? null)

const view = ref<View>('details')
/** The views opened for the current identifier: each loads once, when first shown. */
const opened = ref(new Set<View>(['details']))
/** The view a new identifier opens on: Details, unless it was handed over for another. */
let startOn: View = 'details'

watch(current, () => {
  view.value = complete.value ? startOn : 'details'
  opened.value = new Set([view.value])
  startOn = 'details'
})
watch(view, (v) => {
  if (!opened.value.has(v)) opened.value = new Set([...opened.value, v])
})

/** Links as a list or as a picture: kept while one identifier leads to the next. */
const linksAs = ref<'list' | 'picture'>('list')
const extracting = ref(false)

const same = (a: Resolved, b: Resolved) => a.kind === b.kind && a.value === b.value

function search() {
  const r = reading.value
  if (!r.ok || problem.value) return
  // The same search again does nothing: the views already show it, and each would be audited twice.
  if (current.value && same(current.value, r.resolved)) return
  trail.value = [r.resolved]
}

/** Opens an identifier reached from a view: a neighbour, a SIM of a prefix, a binding's member. */
function follow(identifier: string, on: View = 'details') {
  const r = readIdentifier(identifier, 'auto')
  if (!r.ok || !permitted(r.resolved.kind)) return
  if (current.value && same(current.value, r.resolved)) return
  startOn = on
  trail.value = [...trail.value, r.resolved]
  show(r.resolved)
}

function back() {
  trail.value = trail.value.slice(0, -1)
  if (current.value) show(current.value)
}

/** Puts an identifier in the search box, as its own type, so the box always says what is shown. */
function show(resolved: Resolved) {
  input.value = resolved.value
  choice.value = permitted(resolved.kind) ? resolved.kind : 'auto'
}

/** A prefix goes on: "43211…". */
function label(resolved: Resolved): string {
  return resolved.prefix ? `${resolved.value}…` : resolved.value
}

const TITLE: Record<Resolved['kind'], string> = { get msisdn() { return t('dashboard.cards.quickLookup.msisdn.label') }, get imsi() { return t('dashboard.cards.risk.list.kind.imsi') }, get imei() { return t('screens.explorer.handsetIMEI') } }

/** A 16- or 17-digit IMSI is shown for review, and is not an identifier the other views accept. */
const complete = computed(() => {
  const c = current.value
  return c !== null && !c.prefix && (c.kind !== 'imsi' || c.value.length === 15)
})

const views = computed<Tab<View>[]>(() => [
  { id: 'details', label: t('screens.explorer.details') },
  { id: 'relationships', label: t('screens.explorer.relationships'), quiet: !complete.value },
  { id: 'history', label: t('screens.roles.history'), quiet: !complete.value },
])

// An identifier handed over by a dashboard's quick lookup: in memory, never the URL or history.
// Its relationships target lands on Relationships, as it did when that was a page of its own.
function takeHanded() {
  const forRelationships = takePrefill('explorer:relationships')
  const prefill = forRelationships ?? takePrefill('explorer')
  if (prefill === null) return
  if (forRelationships !== null) startOn = 'relationships'
  choice.value = 'auto'
  input.value = prefill
  search()
}
onMounted(takeHanded)
// The search box in the sidebar can hand one over while this page is open.
watch(handedOver, takeHanded, { flush: 'post' })
</script>

<template>
  <div class="flex flex-col gap-5">
    <Card>
      <form class="flex flex-col gap-3" @submit.prevent="search">
        <SegmentedControl v-model="choice" class="w-fit max-w-full" :options="kinds" :label="t('screens.explorer.identifierType')" />

        <div class="flex flex-wrap items-end gap-3">
          <div class="min-w-[min(18rem,100%)] flex-1">
            <Field :label="t('screens.explorer.subscriberNumberIMSIICCIDOrIMEI')" control-id="simple-identifier">
              <FieldInput
                id="simple-identifier"
                v-model="input"
                dir="ltr"
                inputmode="tel"
                autocomplete="off"
                spellcheck="false"
                placeholder="0913 123 4567 · 43211… · 8998… · 35004012…"
                aria-describedby="simple-identifier-help"
                :aria-invalid="input.trim() && problem ? 'true' : undefined"
                class="tabular font-mono"
              />
            </Field>
          </div>
          <Button type="submit" variant="primary" :disabled="!reading.ok || !!problem">{{ t('screens.audit.search') }}</Button>
        </div>

        <p id="simple-identifier-help" class="text-2xs" role="status">
          <span v-if="problem" class="text-[var(--c-danger-text)]">
            {{ problem }}
            <!-- R29: the link is the model's own name. -->
            <RouterLink v-if="tac" :to="`/devices/${tac}`" class="text-[var(--c-accent)] hover:underline">
              <I18nT keypath="screens.explorer.modelWithTac" scope="global"><template #tac><IdentifierText :value="tac" /></template></I18nT>
            </RouterLink>
          </span>
          <span v-else-if="reading.ok" class="text-[var(--c-text-secondary)]">{{ reading.note }}</span>
          <span v-else class="text-[var(--c-text-muted)]">
            {{ t('screens.explorer.autoReadsTheTypeFromTheLength') }}
          </span>
        </p>
      </form>
    </Card>

    <template v-if="current">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div class="min-w-0">
          <p class="text-xs text-[var(--c-text-muted)]">
            {{ current.prefix ? t('screens.explorer.simsWhoseIMSIBegins') : TITLE[current.kind] }}
          </p>
          <p class="tabular mt-0.5 font-mono text-lg font-semibold break-all">
            <IdentifierText :value="label(current)" :kind="current.kind" />
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <Button v-if="previous" size="sm" variant="ghost" @click="back">
            <span>
              <I18nT keypath="screens.explorer.goBackTo" scope="global">
                <template #identifier><IdentifierText :value="label(previous)" :kind="previous.kind" /></template>
              </I18nT>
            </span>
          </Button>
          <Button v-if="complete && can(Permission.ExtractIssue)" size="sm" @click="extracting = true">{{ t('extracts.one') }}</Button>
        </div>
      </div>

      <!-- A prefix is many SIMs: its list is the whole answer, and choosing a SIM opens it. -->
      <ImsiSearchPanel v-if="current.prefix" :key="`prefix:${current.value}`" :term="current.value" @select="follow" />

      <template v-else>
        <Tabs
          v-model="view" local panel-id="simple-explorer-panel"
          :tabs="views" :label="t('dashboard.catalogue.show')"
        />

        <div
          id="simple-explorer-panel"
          :key="`${current.kind}:${current.value}`"
          role="tabpanel"
          :aria-labelledby="tabId('simple-explorer-panel', views.findIndex((v) => v.id === view))"
        >
          <p v-if="!complete && view !== 'details'" class="text-base text-[var(--c-text-secondary)]">
            {{ t('screens.explorer.onlyForAComplete15DigitIMSI') }}
          </p>
          <div v-if="opened.has('details')" v-show="view === 'details'">
            <SubscriberBindings v-if="current.kind === 'msisdn'" :msisdn="current.value" />
            <ImsiSearchPanel v-else-if="current.kind === 'imsi'" :term="current.value" @select="follow" />
            <EntityPanel
              v-else
              :identifier="current.value"
              :depth="1"
              :data-through="null"
              :can-open-device="can(Permission.DeviceView)"
              :can-explore="false"
              :closable="false"
              @timeline="view = 'history'"
            />
          </div>

          <div v-if="complete && opened.has('relationships')" v-show="view === 'relationships'">
            <RelationshipGraph
              v-model:as="linksAs" :identifier="current.value"
              @explore="(identifier) => follow(identifier, linksAs === 'picture' ? 'relationships' : 'details')"
            />
          </div>

          <div v-if="complete && opened.has('history')" v-show="view === 'history'">
            <TimelineView :identifier="current.value" :closable="false" @drill="follow" />
          </div>
        </div>
        <ExtractDialog v-if="complete" :subject="extracting ? { kind: current.kind, value: current.value } : null" @close="extracting = false" />
      </template>
    </template>
  </div>
</template>
