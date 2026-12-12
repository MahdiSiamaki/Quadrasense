<script setup lang="ts">
import { useI18n } from 'vue-i18n'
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
        <strong class="text-[var(--c-text)]">{{ t('screens.help.aBinding') }}</strong> {{ t('screens.help.isANumberASIMAndA') }}
      </p>
      <ul class="mt-2 list-disc space-y-1 ps-5">
        <li><strong class="text-[var(--c-text)]">{{ t('dashboard.lens.units.bindings') }}</strong> {{ t('screens.help.howManyNumberSIMAndHandsetCombinations') }}</li>
        <li><strong class="text-[var(--c-text)]">{{ t('dashboard.lens.units.subscribers') }}</strong> {{ t('screens.help.howManyNumbers') }}</li>
        <li><strong class="text-[var(--c-text)]">{{ t('dashboard.lens.units.handsets') }}</strong> {{ t('screens.help.howManyIMEIs') }}</li>
      </ul>
      <p class="mt-2">
        {{ t('screens.help.aNumberWhoseSIMMovedToA') }}
      </p>
    </section>

    <section>
      <h3 class="text-sm font-semibold text-[var(--c-text)]">{{ t('screens.help.estimatedFigures') }}</h3>
      <p class="mt-1.5">
        {{ t('screens.help.countsOfDistinctSubscribersOrHandsetsOn') }} <em>{{ t('screens.help.estimated') }}</em>{{ t('screens.help.countingTensOfMillionsOfDistinctValues') }}
      </p>
    </section>

    <section>
      <h3 class="text-sm font-semibold text-[var(--c-text)]">{{ t('screens.help.whatNoCountIncludes') }}</h3>
      <p class="mt-1.5">
        {{ t('screens.help.aRowWith') }} <strong class="text-[var(--c-text)]">{{ t('screens.help.noHandset') }}</strong> {{ t('screens.help.isKeptAndLeftOutOfEvery') }} <code dir="ltr">000000</code>{{ t('screens.help.anIMEIThatIsNotFourteenDigits') }}
        <RouterLink to="/quality" class="font-medium text-[var(--c-accent)] hover:underline">{{ t('nav.quality') }}</RouterLink>{{ t('screens.help.andInTheExplorerWhenASearch') }}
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
        {{ t('screens.help.theTopBarSays') }} <em>{{ t('screens.help.dataThrough') }}</em> {{ t('screens.help.aDateTheNewestDayImportedFigures') }}
      </p>
    </section>
  </article>
</template>
