/** A model with its brand in front, once: many names begin with it already - "Redmi Note 13", by Redmi. */
export function deviceName(brand: unknown, name: unknown): string | null {
  const [b, n] = [String(brand ?? '').trim(), String(name ?? '').trim()]
  if (!b || !n) return n || b || null
  return n.toLowerCase().startsWith(b.toLowerCase()) ? n : `${b} ${n}`
}
