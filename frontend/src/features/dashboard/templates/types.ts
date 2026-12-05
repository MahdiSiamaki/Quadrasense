import type en from '@/i18n/locales/en.json'
import type { DashboardDefinition } from '../types/definition'

/**
 * A read-only dashboard shipped with the code (ADR-016 §7). Using one makes an independent private
 * copy with new widget ids; a template is never stored per person and never changes anybody's
 * dashboard when it changes.
 */
export interface DashboardTemplate {
  /** Stable, also the value of a person's default when they choose it. */
  key: string
  /** Bumped when the template's content changes; recorded on copies as key@version. */
  version: number
  /** In English, whoever is reading: what an export and its audit entry call it. A person reads `templateName`. */
  name: string
  /** Where its name and description are in the messages, under `dashboard.templates`. */
  words: keyof (typeof en)['dashboard']['templates']
  definition: DashboardDefinition
}
