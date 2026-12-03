import { i18n } from '@/i18n'

/**
 * The groups that stand for no value, in the person's language.
 *
 * The API names them - "(unknown device)" is the rows with no handset, "(not stated)" a blank in the GSMA record -
 * and the name is also the key a filter is made from, so it is translated only where it is shown. Every other key is
 * stored data, a vendor or a model, and is shown as stored.
 */
const BUCKETS: Record<string, string> = {
  '(unknown device)': 'buckets.unknownDevice',
  '(unknown TAC)': 'buckets.unknownTac',
  '(not stated)': 'buckets.notStated',
  'Unknown device': 'buckets.unknownDeviceClass',
  'Unregistered TAC': 'buckets.unregisteredTac',
  Other: 'buckets.other',
}

export function bucketLabel(key: string): string {
  const message = Object.hasOwn(BUCKETS, key) ? BUCKETS[key] : undefined
  return message ? i18n.global.t(message) : key
}
