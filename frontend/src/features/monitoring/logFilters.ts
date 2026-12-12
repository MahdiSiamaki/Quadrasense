import { addDays } from '@/lib/jalali'

// The log renders instants in the reader's time zone. Convert calendar days
// separately because a daylight-saving transition can change their length.
export function dayRange(start: string, end: string) {
  return {
    from: start ? new Date(start + 'T00:00:00').toISOString() : undefined,
    to: end ? new Date(addDays(end, 1) + 'T00:00:00').toISOString() : undefined,
  }
}

export const field = 'min-w-0 w-full rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-2.5 py-2 text-sm text-[var(--c-text)]'
