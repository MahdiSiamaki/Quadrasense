import { i18n } from '@/i18n'
/**
 * What Help holds: guides to working with PI, and the integration API's reference.
 *
 * Open to everyone signed in (the owner's choice, 2026-11-10 and 2026-11-12): how to read a figure
 * or bring a file in is everyone's business, and reading how the API works is not a privilege -
 * calling it is, and that is decided per system in Settings > API clients.
 */
export interface HelpSection {
  to: string
  label: string
  description: string
  group: string
}

export const HELP_SECTIONS: readonly HelpSection[] = [
  {
    to: '/help/importing-files',
    get label() { return i18n.global.t('pages.helpImporting') },
    get description() { return i18n.global.t('screens.help.csvZIPRAROrGZAndHow') },
    get group() { return i18n.global.t('screens.help.guides') },
  },
  {
    to: '/help/reading-the-numbers',
    get label() { return i18n.global.t('pages.helpNumbers') },
    get description() { return i18n.global.t('screens.help.bindingsSubscribersAndHandsetsEstimatesWhatNo') },
    get group() { return i18n.global.t('screens.help.guides') },
  },
  {
    to: '/help/connecting-a-system',
    get label() { return i18n.global.t('pages.helpConnecting') },
    get description() { return i18n.global.t('screens.help.howASystemIsGivenAccessGets') },
    get group() { return i18n.global.t('screens.help.integrationAPI') },
  },
  {
    to: '/help/api-reference',
    get label() { return i18n.global.t('pages.helpApi') },
    get description() { return i18n.global.t('screens.help.everyRouteWhatItNeedsWhatIt') },
    get group() { return i18n.global.t('screens.help.integrationAPI') },
  },
]
