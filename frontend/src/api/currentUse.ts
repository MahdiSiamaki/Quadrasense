/**
 * What a number, or a SIM, is on now, and what has changed about it (IM-08, NF-01). Mirrors
 * Sqm.Contracts.Lookup.CurrentUse.
 *
 * It arrives with the lookup that was made and audited anyway, and it is as exact as the daily files:
 * to the day, never to the hour. The server decides how sure each answer is; nothing is judged here.
 */
export type Certainty = 'certain' | 'likely' | 'unclear' | 'none'

export interface CurrentHandset {
  /** `certain`: the only handset still on it. `likely`: clearly the newest of several. `unclear`: none is clearly the one in use. */
  certainty: Certainty
  /** The phone's IMEIs: both, where the two are known to be one phone. Masked as the rest of the answer. */
  imeis: string[]
  marketingName: string | null
  brand: string | null
  deviceType: string | null
  /** The day it came; null when it was there in the first load. */
  since: string | null
  /** Phones the feed has not removed, this one among them. */
  active: number
}

export interface SwapCheck {
  /** The last day another SIM came to the number (for a SIM: another number); null when none has been seen to. */
  simChanged: string | null
  /** Since when the SIM has been on the number; null when it was there in the first load. */
  simSince: string | null
  handsetChanged: string | null
  /** The model before that, where only one can be meant. */
  previousHandset: string | null
  /** Since when this SIM and this handset have been together; null when since before the daily files. */
  togetherSince: string | null
  /** Whether the number may have been given to somebody else. */
  ownerChange: 'none' | 'possible' | 'unknown'
  /** Days without any SIM before the present one, where that is why. */
  daysWithoutSim: number | null
  /** The SIM or the handset came within the last `recentDays` days of the data. */
  recent: boolean
  recentDays: number
}

export interface CurrentUse {
  /** The newest day in the data. */
  asOf: string
  handset: CurrentHandset
  swap: SwapCheck
}
