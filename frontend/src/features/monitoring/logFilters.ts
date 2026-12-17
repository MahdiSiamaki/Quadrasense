import { addDays } from '@/lib/jalali'

// The log renders instants in the reader's time zone. Convert calendar days
// separately because a daylight-saving transition can change their length.
export function dayRange(start: string, end: string) {
  return {
    from: start ? new Date(start + 'T00:00:00').toISOString() : undefined,
    to: end ? new Date(addDays(end, 1) + 'T00:00:00').toISOString() : undefined,
  }
}

// The host parser recognises compressed and IPv4-mapped IPv6. Restrict its input to
// literal address characters so a port, path or hostname is never accepted.
export function validIp(value: string) {
  if (!value.includes(':')) {
    const parts = value.split('.')
    return parts.length === 4 && parts.every(p => /^(0|[1-9]\d{0,2})$/.test(p) && Number(p) <= 255)
  }
  if (!/^[\da-f:.]+$/i.test(value)) return false
  return URL.canParse('http://[' + value + ']/')
}

export const field = 'min-w-0 w-full rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-2.5 py-2 text-sm text-[var(--c-text)]'
