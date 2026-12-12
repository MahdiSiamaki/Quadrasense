<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'

const { t } = useI18n()

/** Help: bringing a file in - what may be sent, what is kept, and how its date is decided (ADR-025). */

/** How names are read, as FileNameDate reads them: each row is one of its tests. */
const READ = [
  { name: 'daily_subs_device_sim_info_2026-10-17.csv', get date() { return t('screens.help.label17October2026') } },
  { name: 'subs_20261017.csv', get date() { return t('screens.help.label17October2026') } },
  { name: 'subs_17-10-2026.csv', get date() { return t('screens.help.label17October2026') } },
  { name: 'export_20261017235959.csv', get date() { return t('screens.help.label17October2026ATimestampSDate') } },
  { name: 'DeviceDatabaseTAC09Nov2026.csv', get date() { return t('screens.help.label9November2026') } },
  { name: 'TAC November 9, 2026.csv', get date() { return t('screens.help.label9November2026') } },
]

const NOT_READ = [
  { name: 'subs_03-04-2026.csv', get why() { return t('phrases.ambiguous') } },
  { name: 'dump_subs_device_sim_info_20251227_20260125.csv', get why() { return t('screens.help.twoDatesARangeIsNotA') } },
  { name: 'subs_17-10-26.csv', get why() { return t('screens.help.aTwoDigitYearHasMoreThan') } },
  { name: 'subs_1405-08-19.csv', get why() { return t('screens.help.jalaliDatesAreNotRead') } },
  { name: 'DeviceDatabase.csv', get why() { return t('screens.help.noDateUnlessItIsTheOnly') } },
]
</script>

<template>
  <article class="flex max-w-3xl flex-col gap-6 text-sm text-[var(--c-text-secondary)]">
    <header>
      <h2 class="text-lg font-semibold tracking-tight text-[var(--c-text)]">{{ t('pages.helpImporting') }}</h2>
      <p class="mt-1">
        {{ t('screens.help.filesAreBroughtInOnThe') }}
        <RouterLink to="/imports" class="font-medium text-[var(--c-accent)] hover:underline">{{ t('pages.importCenter') }}</RouterLink>{{ t('screens.help.dropThemOnTheDailySubscriberChanges') }}
      </p>
    </header>

    <section>
      <h3 class="text-sm font-semibold text-[var(--c-text)]">{{ t('screens.help.whatCanBeSent') }}</h3>
      <p class="mt-1.5">
        {{ t('screens.help.aCSVOrACSVPackedAs') }} <strong class="text-[var(--c-text)]">{{ t('screens.help.zip') }}</strong>,
        <strong class="text-[var(--c-text)]">{{ t('screens.help.rar') }}</strong> {{ t('screens.help.or') }} <strong class="text-[var(--c-text)]">{{ t('screens.help.gz') }}</strong>{{ t('screens.help.whatAFileIsIsToldFrom') }} <code dir="ltr">.csv</code> {{ t('screens.help.isUnpackedAndACSVCalled') }} <code dir="ltr">.zip</code> {{ t('screens.help.isReadAsTheCSVItIs') }}
      </p>
      <ul class="mt-2 list-disc space-y-1 ps-5">
        <li>
          <strong class="text-[var(--c-text)]">{{ t('screens.help.whatIsKeptIsTheFileInside') }}</strong>
          {{ t('screens.help.soTheSameFileSentBareAnd') }}
          <em>{{ t('screens.help.alreadyImported') }}</em>.
        </li>
        <li>
          {{ t('screens.help.fromAnArchiveOnly') }} <code dir="ltr">.csv</code> {{ t('screens.help.filesAreTakenAnythingElseInIt') }}
        </li>
        <li>
          {{ t('screens.help.anArchiveIsTaken') }} <strong class="text-[var(--c-text)]">{{ t('screens.help.wholeOrNotAtAll') }}</strong>{{ t('screens.help.ifOneFileInItIsDamaged') }}
        </li>
        <li>
          {{ t('screens.help.refusedWithTheReasonAnArchiveWith') }}
        </li>
      </ul>
    </section>

    <section>
      <h3 class="text-sm font-semibold text-[var(--c-text)]">{{ t('screens.help.howAFileGetsItsDate') }}</h3>
      <p class="mt-1.5">
        {{ t('screens.help.aDailyFileSDayIsIn') }}
      </p>
      <div class="relative mt-2 overflow-x-auto rounded-[var(--radius-md)] border">
        <table class="w-full text-start text-xs">
          <thead class="border-b bg-[var(--c-surface-sunken)] text-2xs tracking-wide whitespace-nowrap text-[var(--c-text-muted)] uppercase">
            <tr>
              <th scope="col" class="px-3 py-1.5 font-medium">{{ t('screens.help.fileName') }}</th>
              <th scope="col" class="px-3 py-1.5 font-medium">{{ t('screens.help.readAs') }}</th>
            </tr>
          </thead>
          <tbody class="divide-y">
            <tr v-for="row in READ" :key="row.name">
              <td class="px-3 py-1.5 font-mono wrap-anywhere">{{ row.name }}</td>
              <td class="px-3 py-1.5">{{ row.date }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <p class="mt-3">{{ t('screens.help.theseAreNotAndTheFileWaits') }}</p>
      <div class="relative mt-2 overflow-x-auto rounded-[var(--radius-md)] border">
        <table class="w-full text-start text-xs">
          <thead class="border-b bg-[var(--c-surface-sunken)] text-2xs tracking-wide whitespace-nowrap text-[var(--c-text-muted)] uppercase">
            <tr>
              <th scope="col" class="px-3 py-1.5 font-medium">{{ t('screens.help.fileName') }}</th>
              <th scope="col" class="px-3 py-1.5 font-medium">{{ t('screens.help.why') }}</th>
            </tr>
          </thead>
          <tbody class="divide-y">
            <tr v-for="row in NOT_READ" :key="row.name">
              <td class="px-3 py-1.5 font-mono wrap-anywhere">{{ row.name }}</td>
              <td class="px-3 py-1.5">{{ row.why }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <ul class="mt-3 list-disc space-y-1 ps-5">
        <li>
          <strong class="text-[var(--c-text)]">{{ t('screens.help.theArchiveSNameCounts') }}</strong> {{ t('screens.help.whenTheFileIsTheOnlyOne') }} <code dir="ltr">DeviceDatabaseTAC09Nov2026.rar</code> {{ t('screens.help.holding') }} <code dir="ltr">DeviceDatabase.csv</code>{{ t('screens.help.theCatalogueIsDated9November2026') }}
        </li>
        <li>{{ t('screens.help.noDateAfterTomorrowIsTakenFrom') }}</li>
      </ul>
    </section>

    <section>
      <h3 class="text-sm font-semibold text-[var(--c-text)]">{{ t('screens.help.aFileThatWaitsForItsDate') }}</h3>
      <p class="mt-1.5">
        {{ t('screens.help.itIsStoredSoNothingHasTo') }}
      </p>
    </section>

    <section>
      <h3 class="text-sm font-semibold text-[var(--c-text)]">{{ t('screens.help.theGSMACatalogue') }}</h3>
      <p class="mt-1.5">
        {{ t('screens.help.uploadGSMASFileAsItArrives') }} <code dir="ltr">.rar</code> {{ t('screens.help.andAllItIsLoadedAsA') }}
      </p>
    </section>

    <section>
      <h3 class="text-sm font-semibold text-[var(--c-text)]">{{ t('screens.help.fromTheServer') }}</h3>
      <p class="mt-1.5">
        {{ t('screens.help.aFileTooLargeToSendOver') }}
      </p>
      <pre dir="ltr" class="mt-2 overflow-x-auto rounded-[var(--radius-md)] border bg-[var(--c-surface-sunken)] px-3 py-2 font-mono text-xs text-[var(--c-text)]"><code dir="ltr">--import-file &lt;file&gt; [--source SQM|TAC] [--date YYYY-MM-DD]</code></pre>
      <p class="mt-1.5">
        <code dir="ltr">--date</code> {{ t('screens.help.givesTheDateOfAFileWhose') }}
      </p>
    </section>
  </article>
</template>
