/**
 * Reads a number as a person types it: Latin or Persian digits, with or without separators, "110,000,000" and "۱۱۰٬۰۰۰٬۰۰۰"
 * alike. Null when it is not a number.
 */
export function parseNumber(text: string): number | null {
  const plain = text
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[\s,،٬\u200c\u200e\u200f\u2066-\u2069]/g, '')
    .replace(/[٫/]/g, '.')
  return /^-?\d+(\.\d+)?$/.test(plain) ? Number(plain) : null
}
