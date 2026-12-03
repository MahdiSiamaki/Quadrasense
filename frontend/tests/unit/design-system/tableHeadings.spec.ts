import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

/*
  A table's heading follows its row. A browser's own style centres a heading unless its row says anything but `start`,
  and `start` is what a row says once it is written for both directions: `text-left` became `text-start` and "Vendor"
  stood in the middle of its column, in English too (2026-12-03). Nothing here can lay a page out, so this keeps the
  rule: in @layer base, where `text-end` on a heading still wins.
*/

const tokens = readFileSync(resolve(__dirname, '../../../src/design-system/tokens.css'), 'utf8')

/** Everything inside the `@layer base` blocks, comments left out. */
const base = [...tokens.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/@layer base \{([\s\S]*?)\n\}/g)].map((m) => m[1]).join('\n')

describe('a table heading', () => {
  it('takes the alignment of its row', () => {
    expect(base).toMatch(/\n\s*th \{\s*text-align: inherit;\s*\}/)
  })
})
