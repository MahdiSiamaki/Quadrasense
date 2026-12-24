<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import DataTable from '@/design-system/DataTable.vue'
import DateText from '@/design-system/DateText.vue'
import type { Block } from './index'
import { useMayOpen } from './mayOpen'

/**
 * An article's paragraphs, lists, steps, terms, tables and code. Inside a paragraph `**strong**`, `` `code` ``, a date as
 * `[[2026-12-15]]` (shown in the page's calendar, the other on hover) and `[a name](/page)`, which leads to its page only
 * for a person who may open it: anyone else reads the name (W10, item 8).
 */
const props = defineProps<{ blocks: string | Block[] }>()

const list = computed<Block[]>(() => (typeof props.blocks === 'string' ? [props.blocks] : props.blocks))

type Piece = { kind: 'text' | 'strong' | 'code' | 'date'; text: string } | { kind: 'link'; text: string; to: string }
const MARKS = /\*\*(.+?)\*\*|`([^`]+)`|\[\[(\d{4}-\d{2}-\d{2})\]\]|\[([^\]]+)\]\((\/[^)\s]*)\)/g

function pieces(text: string): Piece[] {
  const out: Piece[] = []
  let last = 0
  for (const m of text.matchAll(MARKS)) {
    if (m.index > last) out.push({ kind: 'text', text: text.slice(last, m.index) })
    if (m[1] !== undefined) out.push({ kind: 'strong', text: m[1] })
    else if (m[2] !== undefined) out.push({ kind: 'code', text: m[2] })
    else if (m[3] !== undefined) out.push({ kind: 'date', text: m[3] })
    else out.push({ kind: 'link', text: m[4]!, to: m[5]! })
    last = m.index + m[0].length
  }
  if (last < text.length) out.push({ kind: 'text', text: text.slice(last) })
  return out
}

const mayOpen = useMayOpen()

const isString = (b: Block): b is string => typeof b === 'string'
</script>

<template>
  <template v-for="(block, index) in list" :key="index">
    <p v-if="isString(block)" class="mt-2 first:mt-0">
      <template v-for="(p, i) in pieces(block)" :key="i">
        <strong v-if="p.kind === 'strong'" class="font-semibold text-[var(--c-text)]">{{ p.text }}</strong>
        <code v-else-if="p.kind === 'code'" dir="ltr" class="rounded-[var(--radius-sm)] bg-[var(--c-surface-sunken)] px-1 font-mono">{{ p.text }}</code>
        <DateText v-else-if="p.kind === 'date'" :value="p.text" />
        <RouterLink v-else-if="p.kind === 'link' && mayOpen(p.to)" :to="p.to" class="font-medium text-[var(--c-accent)] hover:underline">{{ p.text }}</RouterLink>
        <template v-else>{{ p.text }}</template>
      </template>
    </p>
    <ul v-else-if="'list' in block" class="mt-2 list-disc space-y-1 ps-5">
      <li v-for="(item, i) in block.list" :key="i"><ArticleBlocks :blocks="[item]" /></li>
    </ul>
    <ol v-else-if="'steps' in block" class="mt-2 list-decimal space-y-2 ps-5 rtl:[list-style-type:persian] marker:font-semibold marker:text-[var(--c-text)]">
      <li v-for="(step, i) in block.steps" :key="i">
        <template v-if="typeof step === 'string'"><ArticleBlocks :blocks="[step]" /></template>
        <template v-else>
          <p class="font-medium text-[var(--c-text)]">{{ step[0] }}</p>
          <ArticleBlocks :blocks="[step[1] ?? '']" />
        </template>
      </li>
    </ol>
    <dl v-else-if="'terms' in block" class="mt-2 divide-y rounded-[var(--radius-md)] border">
      <div v-for="(pair, i) in block.terms" :key="i" class="grid gap-1 px-3 py-2 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-4">
        <dt class="font-medium text-[var(--c-text)]"><ArticleBlocks :blocks="[pair[0] ?? '']" /></dt>
        <dd><ArticleBlocks :blocks="[pair[1] ?? '']" /></dd>
      </div>
    </dl>
    <div v-else-if="'table' in block" class="relative mt-2 overflow-x-auto rounded-[var(--radius-md)] border">
      <DataTable :label="block.table.head.join(' · ')" :rows="block.table.rows" :row-key="(_row, i) => i" compact>
        <template #headers>
          <th v-for="head in block.table.head" :key="head" scope="col" class="font-medium">{{ head }}</th>
        </template>
        <template #cells="{ row }">
          <td v-for="(cell, i) in row" :key="i"><ArticleBlocks :blocks="[cell]" /></td>
        </template>
      </DataTable>
    </div>
    <pre v-else-if="'code' in block" dir="ltr" class="mt-2 overflow-x-auto rounded-[var(--radius-md)] border bg-[var(--c-surface-sunken)] px-3 py-2 font-mono text-xs text-[var(--c-text)]"><code dir="ltr">{{ block.code }}</code></pre>
  </template>
</template>
