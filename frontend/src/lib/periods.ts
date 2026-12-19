import { addDays, today } from './calendars'

export interface PeriodSelection {
  preset: string
  from: string
  to: string
  start?: string
  end?: string
}

// Resolve again when the panel opens. A rolling period may cross midnight while closed.
export interface ReadyPeriod {
  id: string
  label: string
  resolve(): PeriodSelection
}

export function recentDays(days: number, label: string, lastDay?: string): ReadyPeriod {
  const id = String(days)
  return {
    id, label,
    resolve() {
      const to = lastDay ?? today()
      return { preset: id, from: addDays(to, 1 - days), to }
    },
  }
}
