import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, RouterLinkStub } from '@vue/test-utils'
import type { UploadItem } from '@/features/imports/uploadQueue'
import UploadDropzone from '@/features/imports/UploadDropzone.vue'

/*
  R29: no link ends a sentence. What a line leads to is the name it is about - a file's, an archive's
  file's - and what moves within the page is a button (W9b).
*/
const queue = vi.hoisted(() => ({ items: [] as UploadItem[] }))

vi.mock('@/features/imports/uploadQueue', async (original) => {
  const { computed } = await import('vue')
  return {
    ...(await original<typeof import('@/features/imports/uploadQueue')>()),
    useUploadQueue: () => ({
      items: computed(() => queue.items),
      totals: computed(() => null),
      active: computed(() => false),
    }),
  }
})

const item = (status: UploadItem['status'], extra: Partial<UploadItem> = {}): UploadItem => ({
  id: 1,
  sourceCode: 'SQM',
  file: new File(['x'], 'SQM_20261201.csv'),
  status,
  sent: 1,
  rate: null,
  reconnecting: 0,
  ...extra,
})

const dropzone = (items: UploadItem[]) => {
  queue.items = items
  return mount(UploadDropzone, { props: { sourceCode: 'SQM' }, global: { stubs: { RouterLink: RouterLinkStub } }, attachTo: document.body })
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('what an uploaded file leads to', () => {
  it('is its job, on its own name', () => {
    const w = dropzone([item('queued', { message: 'Queued.', jobId: 42 })])
    const link = w.getComponent(RouterLinkStub)
    expect(link.props('to')).toBe('/imports/42')
    expect(link.text()).toBe('SQM_20261201.csv')
    expect(w.text()).not.toContain('Follow it')
    w.unmount()
  })

  it('is, for each file an archive held, that file\'s job on that file\'s name', () => {
    const w = dropzone([item('unpacked', {
      message: 'Unpacked.',
      lines: [
        { name: 'SQM_20261201.csv', tone: 'success', text: 'queued', jobId: 7 },
        { name: 'readme.txt', tone: 'muted', text: 'left out' },
      ],
    })])
    const links = w.findAllComponents(RouterLinkStub)
    expect(links.map((l) => [l.text(), l.props('to')])).toEqual([['SQM_20261201.csv', '/imports/7']])
    expect(w.text()).toContain('readme.txt')
    w.unmount()
  })

  it('is the list that asks for its date, which a button moves the focus to', async () => {
    const list = document.createElement('div')
    list.id = 'files-waiting-for-a-date'
    list.tabIndex = -1
    list.scrollIntoView = vi.fn()
    document.body.append(list)

    const w = dropzone([item('needsDate', { message: 'Its name has no date.' })])
    const button = w.findAll('button').find((b) => b.text() === 'Give its date')!
    expect(button.exists()).toBe(true)
    expect(w.find('a[href="#files-waiting-for-a-date"]').exists()).toBe(false)

    await button.trigger('click')
    expect(list.scrollIntoView).toHaveBeenCalled()
    expect(document.activeElement).toBe(list)
    w.unmount()
  })
})
