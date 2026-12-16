import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import Modal from '@/design-system/Modal.vue'

describe('dialog opening', () => {
  it('starts in the first field, including the campaign purpose', async () => {
    const view = mount(Modal, {
      attachTo: document.body,
      props: { open: false, title: 'Request a list' },
      slots: { default: '<input disabled><textarea></textarea><input>', actions: '<button>Cancel</button>' },
    })
    await view.setProps({ open: true })
    expect(document.activeElement).toBe(view.get('textarea').element)
    view.unmount()
  })

  it('starts on Cancel and omits the body when the title and description are enough', async () => {
    const view = mount(Modal, {
      attachTo: document.body,
      props: { open: false, title: 'Reset?', description: 'This will require a new setup.' },
      slots: { actions: '<button>Cancel</button><button>Reset</button>' },
    })
    await view.setProps({ open: true })
    expect(document.activeElement).toBe(view.get('footer button').element)
    expect(view.find('form > div').exists()).toBe(false)
    view.unmount()
  })
})
