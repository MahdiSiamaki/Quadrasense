/**
 * Searching a list in the browser, in either language.
 *
 * Every word typed must be somewhere in what is searched, in any order and any case. Persian is typed in more than one
 * way - an Arabic keyboard's ي and ك, Persian, Arabic or Latin digits, a compound with its joiner or without it - and
 * each finds the others; a compound's parts typed apart find it too.
 */
function plain(text: string): string {
  return text
    .toLowerCase()
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[\u200c-\u200f\u2066-\u2069]/g, '')
}

export function matchesSearch(query: string, ...texts: string[]): boolean {
  const searched = plain(texts.join(' '))
  return plain(query)
    .split(/\s+/)
    .every((word) => searched.includes(word))
}
