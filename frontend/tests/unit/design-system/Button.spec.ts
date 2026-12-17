import { expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { readFileSync } from 'node:fs'
import Button from '@/design-system/Button.vue'

it('keeps form actions on the field height at comfortable density', () => {
  const view = mount(Button, { props: { variant: 'link' }, slots: { default: 'Details' } })
  expect(view.classes()).toContain('h-(--control-h)')
  expect(view.classes()).toContain('enabled:hover:underline')
  const css = readFileSync('src/design-system/appearance.css', 'utf8')
  const comfortable = css.match(/:root\[data-density='comfortable'\]\s*\{([^}]+)\}/)?.[1]
  expect(comfortable).toContain('--control-h: calc(2.25rem * var(--text-scale))')
  expect(comfortable).not.toContain('--spacing')
  const small = mount(Button, { props: { size: 'sm', pending: true } })
  expect(small.classes()).toContain('h-(--control-h-sm)')
  expect(small.attributes('disabled')).toBeDefined()
  expect(small.attributes('aria-busy')).toBe('true')
})

it('allows long account names to grow without widening a table', () => {
  const view = mount(Button, { props: { variant: 'link', size: 'sm', wrap: true }, slots: { default: 'sample'.repeat(16) } })
  expect(view.classes()).toContain('min-h-(--control-h-sm)')
  expect(view.classes()).toContain('[overflow-wrap:anywhere]')
  expect(view.classes()).not.toContain('whitespace-nowrap')
})
