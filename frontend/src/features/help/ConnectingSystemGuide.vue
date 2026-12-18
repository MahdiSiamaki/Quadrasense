<script setup lang="ts">
import { I18nT, useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'

const { t } = useI18n()

/** Help: how another system reaches PI (ADR-024; docs/integration/PI-API-CATALOG.md, Conventions). */
const STEPS = [
  {
    get title() { return t('screens.help.anAdministratorRegistersTheSystem') },
    get text() { return t('screens.help.inSettingsAPIClientsSomeoneWithThe') },
  },
  {
    get title() { return t('screens.help.theSystemAsksForAToken') },
    get text() { return t('screens.help.withItsClientIdAndSecretIt') },
  },
  {
    get title() { return t('screens.help.itCallsPIWithTheToken') },
    get text() { return t('screens.help.everyRequestCarriesAuthorizationBearerAndThe') },
  },
]

const RULES = [
  {
    get title() { return t('screens.help.basePath') },
    get text() { return t('phrases.versioning') },
  },
  {
    get title() { return t('screens.help.identifiersInTheBody') },
    get text() { return t('screens.help.numbersSIMsAndHandsetsTravelInRequest') },
  },
  {
    get title() { return t('screens.help.maskedUnlessRevealed') },
    get text() { return t('screens.help.withoutIdentifiersRevealEveryIMSIICCIDIMEI') },
  },
  {
    get title() { return t('screens.help.errors') },
    get text() { return t('screens.help.problemDocumentsRFC7807WithEachRefused') },
  },
  {
    get title() { return t('screens.help.limits') },
    get text() { return t('screens.help.label600RequestsAMinuteForEachSystem') },
  },
  {
    get title() { return t('screens.help.repeatingARequest') },
    get text() { return t('screens.help.readsAreSafeToRepeatADeclared') },
  },
]
</script>

<template>
  <article class="flex max-w-3xl flex-col gap-6 text-sm text-[var(--c-text-secondary)]">
    <header>
      <h2 class="text-lg font-semibold tracking-tight text-[var(--c-text)]">{{ t('pages.helpConnecting') }}</h2>
      <p class="mt-1">
        {{ t('screens.help.otherSystemsOfTheSIMAndESIM') }}
      </p>
    </header>

    <section>
      <h3 class="text-sm font-semibold text-[var(--c-text)]">{{ t('screens.help.threeSteps') }}</h3>
      <ol class="mt-2 flex flex-col gap-3">
        <li v-for="(step, index) in STEPS" :key="step.title" class="flex gap-3">
          <span
            class="grid size-6 shrink-0 place-items-center rounded-full bg-[var(--c-surface-sunken)] text-xs font-semibold text-[var(--c-text)]"
            aria-hidden="true"
          >
            {{ index + 1 }}
          </span>
          <div>
            <p class="font-medium text-[var(--c-text)]">{{ step.title }}</p>
            <p class="mt-0.5">{{ step.text }}</p>
          </div>
        </li>
      </ol>
    </section>

    <section>
      <h3 class="text-sm font-semibold text-[var(--c-text)]">{{ t('screens.help.whatEveryCallerCanRelyOn') }}</h3>
      <dl class="mt-2 divide-y rounded-[var(--radius-md)] border">
        <div v-for="rule in RULES" :key="rule.title" class="grid gap-1 px-3 py-2 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-4">
          <dt class="font-medium text-[var(--c-text)]">{{ rule.title }}</dt>
          <dd>{{ rule.text }}</dd>
        </div>
      </dl>
    </section>

    <section>
      <h3 class="text-sm font-semibold text-[var(--c-text)]">{{ t('screens.help.whereToGoNext') }}</h3>
      <ul class="mt-2 list-disc space-y-1 ps-5">
        <li>
          <I18nT keypath="screens.help.routesInReference" scope="global">
            <template #reference><RouterLink to="/help/api-reference" class="font-medium text-[var(--c-accent)] hover:underline">{{ t('screens.help.theAPIReference') }}</RouterLink></template>
          </I18nT>
        </li>
        <li>
          <I18nT keypath="screens.help.registration" scope="global">
            <template #settings><RouterLink to="/settings/api-clients" class="font-medium text-[var(--c-accent)] hover:underline">{{ t('screens.help.settingsAPIClients') }}</RouterLink></template>
          </I18nT>
        </li>
      </ul>
    </section>
  </article>
</template>
