import { mount } from '@vue/test-utils'
import { defineComponent, nextTick, ref } from 'vue'
import { expect, it } from 'vitest'
import { usePopover } from '@/design-system/usePopover'

it('opens above a low trigger, follows it and cycles Tab in both directions', async () => {
  const view = mount(defineComponent({
    setup() {
      const anchor = ref<HTMLElement | null>(null)
      const panel = ref<HTMLElement | null>(null)
      return { anchor, panel, ...usePopover(anchor, panel) }
    },
    template: `<button ref="anchor" @click="open = true">Show</button>
      <div v-if="open" ref="panel" :style="place"><button>First</button><button>Last</button></div>`,
  }), { attachTo: document.body })
  try {
    const trigger = view.get('button')
    let y = window.innerHeight - 35
    trigger.element.getBoundingClientRect = () => new DOMRect(2, y, 24, 24)
    await trigger.trigger('click')
    const panel = view.get('div')
    Object.defineProperty(panel.element, 'offsetHeight', { value: 80 })
    window.dispatchEvent(new Event('resize'))
    await nextTick()
    const buttons = panel.findAll('button')
    expect((panel.element as HTMLElement).style.insetBlockStart).toBe(y - 86 + 'px')
    expect((panel.element as HTMLElement).style.insetInlineStart).toBe('8px')
    expect(document.activeElement).toBe(buttons[0]!.element)
    await buttons[0]!.trigger('keydown', { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(buttons[1]!.element)
    await buttons[1]!.trigger('keydown', { key: 'Tab' })
    expect(document.activeElement).toBe(buttons[0]!.element)
    y = 10
    window.dispatchEvent(new Event('scroll'))
    await nextTick()
    expect((panel.element as HTMLElement).style.insetBlockStart).toBe('40px')
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    await nextTick()
    expect(view.find('div').exists()).toBe(false)
    expect(document.activeElement).toBe(trigger.element)
  } finally { view.unmount() }
})
