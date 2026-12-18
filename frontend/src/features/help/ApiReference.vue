<script setup lang="ts">
import { serviceText } from '@/i18n/service'
import { I18nT, useI18n } from 'vue-i18n'
import { computed, nextTick, ref, watch } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { api } from '@/api/client'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import Button from '@/design-system/Button.vue'
import SchemaFields from './SchemaFields.vue'
import {
  bodyOf,
  curlOf,
  refName,
  routesOf,
  scopesOf,
  withoutNull,
  type OpenApiDocument,
  type OpenApiResponse,
  type OpenApiSchema,
  type Route,
} from '@/lib/openapi'

const { t } = useI18n()

/**
 * The integration API's reference, drawn from the document the running server publishes
 * (`GET /api/v1/integration/openapi`) - so it can never describe a route the server does not have,
 * or miss one it does. In PI's own look, by the owner's choice of 2026-11-12, and without a console:
 * a system's secret is never typed into a browser page. Each route gives a request to start from
 * instead, to run where the secret already is.
 */
const BASE = import.meta.env.VITE_API_BASE_URL ?? ''

const openapi = useQuery({
  queryKey: ['help', 'openapi'],
  queryFn: ({ signal }) => api.get<OpenApiDocument>('/api/v1/integration/openapi', undefined, signal),
  staleTime: 5 * 60_000,
})

const basePath = '/api/integration/v1'
const doc = computed(() => openapi.data.value ?? null)
const routes = computed(() => (doc.value ? routesOf(doc.value) : []))

/*
  An address naming a route - copied from the address bar once the index has been followed - opens
  at that route. The browser cannot do it: it looks for the anchor as the page loads, and the routes
  are drawn only when the document arrives. Measured 2026-11-26: #IntegrationHistory opened at the
  top, the route 3,198 px below. Once only: a refetch does not pull the reader back to it.
*/
watch(
  () => routes.value.length > 0,
  async (drawn) => {
    // A route's id is its operation id - the endpoint's name in the API, `IntegrationHistory` - or
    // letters, digits and dashes (`routesOf`): nothing in it is ever encoded.
    const id = window.location.hash.slice(1)
    if (!drawn || !id) return
    await nextTick()
    document.getElementById(id)?.scrollIntoView({ block: 'start' })
  },
  { immediate: true },
)

const groups = computed(() => {
  const byTag = new Map<string, Route[]>()
  for (const route of routes.value) byTag.set(route.tag, [...(byTag.get(route.tag) ?? []), route])
  return [...byTag.entries()].map(([tag, items]) => ({
    tag,
    // "Integration: inventory" is the document's grouping; on its own page "Inventory" says it.
    title: tag.replace(/^Integration:\s*/, '').replace(/^./, (first) => first.toUpperCase()),
    description: doc.value?.tags?.find((t) => t.name === tag)?.description ?? null,
    routes: items,
  }))
})

const flow = computed(() => {
  const schemes = Object.values(doc.value?.components?.securitySchemes ?? {})
  const scheme = schemes.find((s) => s.flows?.clientCredentials)
  return scheme ? { description: scheme.description ?? null, ...scheme.flows!.clientCredentials! } : null
})

const scopes = computed(() =>
  Object.entries(flow.value?.scopes ?? {}).sort(([a], [b]) => a.localeCompare(b)),
)

/** What a route asks of the caller's token, in words. */
function needs(route: Route) {
  const scopes = scopesOf(route.operation)
  if (scopes === null) return { key: 'screens.help.noTokenThisIsWhereAToken', scopes: [] }
  if (!scopes.length) return { key: 'screens.help.anyRegisteredSystemSToken', scopes }
  return { key: 'screens.help.scopeRequirement', scopes }
}

/** A response's media type and schema; a problem document is named as one. */
function answer(response: OpenApiResponse): { schema: OpenApiSchema | undefined; name: string | null; problem: boolean } {
  const [mediaType, media] = Object.entries(response.content ?? {})[0] ?? []
  if (!mediaType) return { schema: undefined, name: null, problem: false }

  const schema = media?.schema
  const plain = schema ? withoutNull(schema).schema : undefined
  const target = plain?.type === 'array' ? plain.items : plain
  const named = target ? withoutNull(target).schema.$ref : undefined

  return {
    schema,
    name: named ? (plain?.type === 'array' ? t('screens.help.aListOf', { v0: refName(named) }) : refName(named)) : null,
    problem: mediaType === 'application/problem+json',
  }
}

const TONE: Record<string, string> = {
  GET: 'var(--c-success-text)',
  POST: 'var(--c-accent)',
  PUT: 'var(--c-warning-text)',
  PATCH: 'var(--c-warning-text)',
  DELETE: 'var(--c-danger-text)',
}

const copied = ref<string | null>(null)

async function copy(route: Route) {
  if (!doc.value) return
  try {
    await navigator.clipboard.writeText(curlOf(doc.value, route))
    copied.value = route.id
  } catch {
    // No clipboard here (a page over plain HTTP): the command can be selected and copied by hand.
    copied.value = null
  }
}
</script>

<template>
  <AsyncBoundary
    :is-loading="openapi.isPending.value"
    :is-error="openapi.isError.value"
    :error="openapi.error.value"
    :is-empty="routes.length === 0"
    :empty-message="t('screens.help.theServerPublishedNoRoutes')"
    min-height="20rem"
    @retry="openapi.refetch()"
  >
    <article v-if="doc" class="flex max-w-4xl flex-col gap-6 text-sm text-[var(--c-text-secondary)]">
      <header class="flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0">
          <h2 class="text-lg font-semibold tracking-tight text-[var(--c-text)]">{{ t('pages.helpApi') }}</h2>
          <p class="mt-1">
            <I18nT keypath="screens.help.publishedVersion" scope="global">
              <template #title>{{ serviceText(doc.info.title) }}</template>
              <template #version><bdi dir="ltr">{{ doc.info.version }}</bdi></template>
            </I18nT>
          </p>
          <!-- The document's own words, ending as it ends them: put inside a sentence of ours, its full stop doubled. -->
          <p v-if="doc.info.description" class="mt-2">{{ serviceText(doc.info.description) }}</p>
        </div>
        <a
          :href="`${BASE}/api/v1/integration/openapi`"
          download="pi-integration-v1.json"
          class="shrink-0 rounded-[var(--radius-md)] border px-3 py-1.5 text-xs font-medium text-[var(--c-text)] hover:bg-[var(--c-surface-hover)]"
        >
          {{ t('screens.help.downloadTheOpenAPIDocument') }}
        </a>
      </header>

      <section class="rounded-[var(--radius-md)] border p-4">
        <h3 class="text-sm font-semibold text-[var(--c-text)]">{{ t('screens.help.beforeTheFirstCall') }}</h3>
        <ul class="mt-2 list-disc space-y-1 ps-5">
          <li v-if="flow">
            <I18nT :keypath="flow.description ? 'screens.help.tokenDetails' : 'screens.help.tokenSource'" scope="global">
              <template #route><code dir="ltr" class="text-[var(--c-text)]">POST {{ flow.tokenUrl }}</code></template>
              <template #description>{{ serviceText(flow.description) }}</template>
            </I18nT>
          </li>
          <li>
            <I18nT keypath="screens.help.variables" scope="global">
              <template #server><code dir="ltr">$PI</code></template>
              <template #token><code dir="ltr">$TOKEN</code></template>
              <template #client><code dir="ltr">$CLIENT_ID</code></template>
              <template #secret><code dir="ltr">$CLIENT_SECRET</code></template>
            </I18nT>
          </li>
        </ul>

        <h4 class="mt-4 text-xs font-semibold tracking-wide text-[var(--c-text-muted)] uppercase">{{ t('screens.help.scopes') }}</h4>
        <dl class="mt-1.5 divide-y rounded-[var(--radius-md)] border">
          <div v-for="[scope, meaning] in scopes" :key="scope" class="grid gap-0.5 px-3 py-1.5 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-4">
            <dt class="font-mono text-xs font-medium text-[var(--c-text)]">{{ scope }}</dt>
            <dd class="text-xs">{{ serviceText(meaning) }}</dd>
          </div>
        </dl>
      </section>

      <nav :aria-label="t('screens.help.routes')" class="rounded-[var(--radius-md)] border p-4">
        <h3 class="text-sm font-semibold text-[var(--c-text)]">{{ t('screens.help.routes') }}</h3>
        <div class="mt-2 grid gap-4 sm:grid-cols-2">
          <div v-for="group in groups" :key="group.tag">
            <p class="text-2xs font-semibold tracking-wide text-[var(--c-text-muted)] uppercase">{{ serviceText(group.title) }}</p>
            <ul class="mt-1 space-y-0.5">
              <li v-for="route in group.routes" :key="route.id" class="flex items-baseline gap-2">
                <span class="w-12 shrink-0 font-mono text-2xs font-semibold" :style="{ color: TONE[route.method] }">{{ route.method }}</span>
                <a dir="ltr" :href="`#${route.id}`" class="min-w-0 font-mono text-xs wrap-anywhere text-[var(--c-text)] hover:underline">
                  {{ route.path.replace(basePath, '') }}
                </a>
              </li>
            </ul>
          </div>
        </div>
      </nav>

      <section v-for="group in groups" :key="group.tag" class="flex flex-col gap-4">
        <h3 class="border-b pb-1.5 text-base font-semibold text-[var(--c-text)]">{{ serviceText(group.title) }}</h3>
        <p v-if="group.description">{{ serviceText(group.description) }}</p>

        <section
          v-for="route in group.routes"
          :id="route.id"
          :key="route.id"
          class="flex scroll-mt-20 flex-col gap-3 rounded-[var(--radius-md)] border p-4"
        >
          <div class="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span class="font-mono text-xs font-semibold" :style="{ color: TONE[route.method] }">{{ route.method }}</span>
            <code dir="ltr" class="font-mono text-sm font-medium text-[var(--c-text)] wrap-anywhere">{{ route.path }}</code>
          </div>
          <p v-if="route.operation.summary" class="text-[var(--c-text)]">{{ serviceText(route.operation.summary) }}</p>
          <p v-if="route.operation.description">{{ serviceText(route.operation.description) }}</p>

          <p class="text-xs">
            <span class="text-[var(--c-text-muted)]">{{ t('screens.help.needs') }}</span>
            <I18nT :keypath="needs(route).key" :plural="needs(route).scopes.length" scope="global">
              <template #scopes>
                <code
                  v-for="scope in needs(route).scopes"
                  :key="scope"
                  class="ms-1 rounded-full bg-[var(--c-surface-sunken)] px-1.5 py-0.5 font-mono text-2xs text-[var(--c-text)]"
                >{{ scope }}</code>
              </template>
            </I18nT>
          </p>

          <div v-if="route.operation.parameters?.length">
            <h4 class="text-xs font-semibold tracking-wide text-[var(--c-text-muted)] uppercase">{{ t('screens.help.parameters') }}</h4>
            <ul class="mt-1.5 divide-y rounded-[var(--radius-md)] border">
              <li v-for="parameter in route.operation.parameters" :key="parameter.name" class="px-3 py-2">
                <div class="flex flex-wrap items-baseline gap-x-2">
                  <code dir="ltr" class="font-mono text-xs font-semibold text-[var(--c-text)]">{{ parameter.name }}</code>
                  <span class="text-2xs text-[var(--c-text-muted)]">
  <I18nT keypath="screens.help.parameterLocation" scope="global">
    <template #location><bdi dir="ltr">{{ parameter.in }}</bdi></template>
  </I18nT>
</span>
                  <span v-if="parameter.required" class="text-2xs font-medium text-[var(--c-warning-text)]">{{ t('screens.help.required') }}</span>
                </div>
                <p v-if="parameter.description" class="mt-0.5 text-xs">{{ serviceText(parameter.description) }}</p>
              </li>
            </ul>
          </div>

          <div v-if="bodyOf(route.operation)">
            <h4 class="text-xs font-semibold tracking-wide text-[var(--c-text-muted)] uppercase">
              <I18nT keypath="screens.help.requestMedia" scope="global">
                <template #media><span class="font-mono font-normal normal-case">{{ bodyOf(route.operation)!.mediaType }}</span></template>
              </I18nT>
            </h4>
            <div class="mt-1.5">
              <SchemaFields :doc="doc" :schema="bodyOf(route.operation)!.schema" />
            </div>
          </div>

          <div>
            <h4 class="text-xs font-semibold tracking-wide text-[var(--c-text-muted)] uppercase">{{ t('screens.help.answers') }}</h4>
            <ul class="mt-1.5 flex flex-col gap-2">
              <li v-for="(response, status) in route.operation.responses" :key="status">
                <p class="text-xs">
                  <span class="font-mono font-semibold text-[var(--c-text)]">{{ status }}</span>
                  {{ answer(response).problem
                    ? t('screens.help.problemDescription', { description: serviceText(response.description) })
                    : serviceText(response.description) }}<template v-if="!answer(response).problem && answer(response).name"> - {{ answer(response).name }}</template>
                </p>
                <details v-if="!answer(response).problem && answer(response).schema" class="mt-1">
                  <summary class="cursor-pointer text-2xs font-medium text-[var(--c-accent)] select-none hover:underline">
                    {{ t('screens.help.fields') }}
                  </summary>
                  <div class="mt-1.5">
                    <SchemaFields :doc="doc" :schema="answer(response).schema" />
                  </div>
                </details>
              </li>
            </ul>
          </div>

          <div>
            <div class="flex items-center justify-between gap-2">
              <h4 class="text-xs font-semibold tracking-wide text-[var(--c-text-muted)] uppercase">{{ t('screens.help.aRequestToStartFrom') }}</h4>
              <Button size="sm" :aria-label="t('screens.help.copyTheRequestFor', { v0: route.method, v1: route.path })" @click="copy(route)">
                {{ copied === route.id ? t('screens.help.copied') : t('auth.recoveryCodes.copy') }}
              </Button>
            </div>
            <pre dir="ltr" class="mt-1.5 overflow-x-auto rounded-[var(--radius-md)] border bg-[var(--c-surface-sunken)] px-3 py-2 font-mono text-2xs leading-relaxed text-[var(--c-text)]"><code dir="ltr">{{ curlOf(doc, route) }}</code></pre>
          </div>
        </section>
      </section>
    </article>
  </AsyncBoundary>
</template>
