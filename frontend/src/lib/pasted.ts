/** What a pasted list holds, before anything is sent: what was recognised, how much of it twice, and what was not. */
export interface Pasted<T> {
  values: T[]
  repeated: number
  wrong: string[]
  /** Recognised, and beyond the most a list may hold. */
  over: number
}

/** One value to a line, or separated by commas, semicolons or tabs - Latin or Persian ones, as people paste them. */
export function readPasted<T>(text: string, read: (one: string) => T | null, keyOf: (value: T) => string, most: number): Pasted<T> {
  const found: Pasted<T> = { values: [], repeated: 0, wrong: [], over: 0 }
  const seen = new Set<string>()
  for (const piece of text.split(/[\n\r\t,;،؛]+/)) {
    const one = piece.trim()
    if (!one) continue
    const value = read(one)
    if (value === null) {
      found.wrong.push(one)
      continue
    }
    const key = keyOf(value)
    if (seen.has(key)) found.repeated++
    else if (found.values.length < most) found.values.push(value)
    else found.over++
    seen.add(key)
  }
  return found
}
