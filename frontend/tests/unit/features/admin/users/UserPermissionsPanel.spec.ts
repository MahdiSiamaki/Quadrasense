import { mount } from '@vue/test-utils'
import { ref } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import type { UserDetail } from '@/api/admin'
import UserPermissionsPanel from '@/features/admin/users/UserPermissionsPanel.vue'

const save = vi.hoisted(() => vi.fn())
vi.mock('@/api/admin', () => ({
  useSetUserPermissions: () => ({ mutateAsync: save, reset: vi.fn(), error: ref(null), isPending: ref(false) }),
}))

describe('permission overrides', () => {
  it.each(['role', 'grant', 'deny'] as const)('sets %s in one click and submits only the override', async (choice) => {
    save.mockReset()
    const user = {
      id: 8,
      roles: [{ id: 3, code: 'reader', displayName: 'Reader' }],
      permissions: [{
        code: 'data.export', category: 'Data', displayName: 'Export', description: 'Export data',
        isGranted: choice !== 'role', grantedByRoles: ['Reader'], grantedDirectly: false,
        deniedDirectly: choice === 'role', overrideReason: choice === 'role' ? 'Old reason' : null,
      }],
    } as UserDetail
    const panel = mount(UserPermissionsPanel, { props: { user, editable: true }, attachTo: document.body })
    await panel.get('button').trigger('click')
    const dialog = panel.get('dialog[open]')
    const buttons = dialog.findAll('[role=radio]')
    expect(buttons.map(b => b.text())).toEqual(['From the role', 'Grant', 'Deny'])
    const target = buttons[['role', 'grant', 'deny'].indexOf(choice)]!
    await target.trigger('click')
    expect(target.attributes('aria-checked')).toBe('true')
    expect(dialog.get('li').text()).toContain(choice === 'deny' ? 'blocked' : 'allowed')
    expect(dialog.find('input').exists()).toBe(choice !== 'role')
    if (choice !== 'role') await dialog.get('input').setValue('  One exception  ')
    expect(save).not.toHaveBeenCalled()
    await dialog.get('footer button:last-child').trigger('click')
    expect(save).toHaveBeenCalledExactlyOnceWith({
      id: 8,
      overrides: choice === 'role' ? [] : [{ permissionCode: 'data.export', effect: choice, reason: 'One exception' }],
    })
    panel.unmount()
  })
})
