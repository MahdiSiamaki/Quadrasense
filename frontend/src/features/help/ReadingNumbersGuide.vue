<script setup lang="ts">
import { I18nT, useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'

const { t } = useI18n()

/** Help: what PI counts, in which unit, and what no count includes (CLAUDE.md, Counting rules; ADR-020). */
</script>

<template>
  <article class="flex max-w-3xl flex-col gap-6 text-sm text-[var(--c-text-secondary)]">
    <header>
      <h2 class="text-lg font-semibold tracking-tight text-[var(--c-text)]">{{ t('pages.helpNumbers') }}</h2>
      <p class="mt-1">
        {{ t('screens.help.everyFigureInPICountsOneOf') }}
      </p>
    </header>

    <section>
      <h3 class="text-sm font-semibold text-[var(--c-text)]">{{ t('screens.help.theUnitABinding') }}</h3>
      <p class="mt-1.5">
        <I18nT keypath="screens.help.bindingDefinition" scope="global">
          <template #binding><strong class="text-[var(--c-text)]">{{ t('screens.help.aBinding') }}</strong></template>
        </I18nT>
      </p>
      <ul class="mt-2 list-disc space-y-1 ps-5">
        <li>
  <I18nT keypath="screens.help.countBindings" scope="global">
    <template #bindings><strong class="text-[var(--c-text)]">{{ t('dashboard.lens.units.bindings') }}</strong></template>
  </I18nT>
</li>
        <li>
  <I18nT keypath="screens.help.countNumbers" scope="global">
    <template #numbers><strong class="text-[var(--c-text)]">{{ t('dashboard.lens.units.subscribers') }}</strong></template>
  </I18nT>
</li>
        <li>
  <I18nT keypath="screens.help.countHandsets" scope="global">
    <template #handsets><strong class="text-[var(--c-text)]">{{ t('dashboard.lens.units.handsets') }}</strong></template>
  </I18nT>
</li>
      </ul>
      <p class="mt-2">
        {{ t('screens.help.aNumberWhoseSIMMovedToA') }}
      </p>
    </section>

    <section>
      <h3 class="text-sm font-semibold text-[var(--c-text)]">{{ t('screens.help.estimatedFigures') }}</h3>
      <p class="mt-1.5">
        <I18nT keypath="screens.help.estimation" scope="global">
          <template #estimated><em>{{ t('screens.help.estimated') }}</em></template>
        </I18nT>
      </p>
    </section>

    <section>
      <h3 class="text-sm font-semibold text-[var(--c-text)]">{{ t('screens.help.whatNoCountIncludes') }}</h3>
      <p class="mt-1.5">
        <I18nT keypath="screens.help.rowsWithoutHandsets" scope="global">
          <template #noHandset><strong class="text-[var(--c-text)]">{{ t('screens.help.noHandset') }}</strong></template>
          <template #marker><code dir="ltr">000000</code></template>
          <template #quality><RouterLink to="/quality" class="font-medium text-[var(--c-accent)] hover:underline">{{ t('nav.quality') }}</RouterLink></template>
        </I18nT>
      </p>
      <p class="mt-2">
        {{ t('screens.help.aTACThatIsOnlyMissingFrom') }}
      </p>
    </section>

    <section>
      <h3 class="text-sm font-semibold text-[var(--c-text)]">{{ t('screens.help.dualSIMHandsets') }}</h3>
      <p class="mt-1.5">
        {{ t('screens.help.aDualSIMPhoneHasTwoIMEIs') }}
      </p>
    </section>

    <section>
      <h3 class="text-sm font-semibold text-[var(--c-text)]">{{ t('screens.help.howCurrentItIs') }}</h3>
      <p class="mt-1.5">
        <I18nT keypath="screens.help.newestDay" scope="global">
          <template #dateLabel><em>{{ t('screens.help.dataThrough') }}</em></template>
        </I18nT>
      </p>
    </section>
  </article>
</template>
