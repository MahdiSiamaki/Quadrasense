/**
 * A bounded browser hint for loading placeholders. Only dimensions and the
 * dashboard / widget keys survive a reload, never the contents of a card.
 */
const key = 'sqm.dashboard.heights'
const limit = 512

function entries(): Map<string, number> {
  try {
    return new Map(JSON.parse(localStorage.getItem(key) ?? '[]'))
  } catch {
    return new Map()
  }
}

export function loadingHeights(dashboard?: string) {
  const values = entries()
  const at = (id: string, width: number) => JSON.stringify([dashboard, id, width])

  return {
    read(id: string, width: number, fallback: number) {
      const h = dashboard && values.get(at(id, width))
      return typeof h === 'number' && Number.isSafeInteger(h) && h > 0 && h <= 5000 ? h : fallback
    },
    remember(heights: ReadonlyMap<string, number>, widths: ReadonlyMap<string, number>) {
      if (!dashboard) return
      let changed = false
      for (const [id, height] of heights) {
        const width = widths.get(id)
        if (!width) continue
        const k = at(id, width)
        if (values.get(k) === height) continue
        values.delete(k)
        values.set(k, height)
        changed = true
      }
      if (!changed) return
      while (values.size > limit) values.delete(values.keys().next().value!)
      try {
        localStorage.setItem(key, JSON.stringify([...values]))
      } catch {
        // Storage can be disabled or full. The type still has a default height.
      }
    },
  }
}
