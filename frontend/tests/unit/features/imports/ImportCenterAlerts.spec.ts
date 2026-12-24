import { describe, expect, it, vi, beforeEach } from 'vitest'
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { ref } from 'vue'
import type { HeldImport, UnqueuedFile, WorkerHealth } from '@/api/imports'
import { ApiError } from '@/api/client'
import Notice from '@/design-system/Notice.vue'

/*
 * The waits the Import Center has to explain, because nothing else does. A queue held for a
 * missing disk looks like a broken worker; a stored file with no job looks like nothing at all;
 * and a file that waits for its date has not failed, and must not read as if it had.
 */
const health = ref<WorkerHealth | null>(null)
const unqueued = ref<UnqueuedFile[]>([])
const held = ref<HeldImport[]>([])
const queueFile = {
  mutate: vi.fn(),
  isPending: ref(false),
  variables: ref<{ file: UnqueuedFile; date?: string } | undefined>(undefined),
}

const idle = (data: unknown) => ({
  data: ref(data),
  isPending: ref(false),
  isFetching: ref(false),
  isError: ref(false),
  error: ref(null),
  refetch: vi.fn(),
})

vi.mock('@/features/imports/useImportQueries', () => ({
  useBlockages: () => idle([]),
  useFreshness: () => idle([]),
  useHeldImports: () => ({ data: held }),
  useImportActions: () => ({ queueFile }),
  useImportHistory: () => idle({ items: [], total: 0, page: 1, pageSize: 25 }),
  useStageDurations: () => idle([]),
  useUnqueuedFiles: () => ({ data: unqueued, refetch: vi.fn() }),
  useWorkerHealth: () => ({ data: health }),
}))

const { default: ImportCenterPage } = await import('@/features/imports/ImportCenterPage.vue')

const workers = (extra: Partial<WorkerHealth> = {}): WorkerHealth => ({
  queued: 0,
  running: 0,
  retrying: 0,
  failedLast24Hours: 0,
  oldestQueuedAt: null,
  activeWorkers: 1,
  workerHostedInApi: true,
  stalled: false,
  staleLeases: 0,
  storeReachable: true,
  ...extra,
})

/** Its upload ended before it reached the queue: its name says its day, and it only needs queueing. */
const stranded: UnqueuedFile = {
  fileId: 3980,
  sourceCode: 'SQM',
  originalFileName: 'daily_subs_device_sim_info_2026-10-26.csv',
  archiveName: null,
  sizeBytes: 366_000_000,
  uploadedBy: 'admin',
  uploadedAt: '2026-11-03T08:30:54Z',
  dateState: 'settled',
  date: '2026-10-26',
  dateCandidates: [],
  message: 'daily_subs_device_sim_info_2026-10-26.csv is dated 2026-10-26.',
}

/** 03-04-2026: 3 April or 4 March. Stored, and nothing guessed. */
const ambiguous: UnqueuedFile = {
  ...stranded,
  fileId: 4001,
  originalFileName: 'subs_03-04-2026.csv',
  dateState: 'ambiguous',
  date: null,
  dateCandidates: ['2026-03-04', '2026-04-03'],
  message: 'The date in subs_03-04-2026.csv can be read two ways: 2026-03-04 or 2026-04-03.',
}

/** The catalogue as GSMA names the file inside its archive: no date in it at all. */
const undated: UnqueuedFile = {
  ...stranded,
  fileId: 4002,
  sourceCode: 'TAC',
  originalFileName: 'DeviceDatabase.csv',
  archiveName: 'catalogue.zip',
  dateState: 'missing',
  date: null,
  dateCandidates: [],
  message: 'There is no date in the name DeviceDatabase.csv.',
}

const page = async () => {
  const wrapper = mount(ImportCenterPage, {
    global: {
      stubs: { RouterLink: RouterLinkStub, UploadDropzone: true, TacVersionPanel: true, ImportHistoryTable: true },
    },
  })
  await flushPromises()
  return wrapper
}

// What the page tells people, in its notices: since W9b every one of them is the shared Notice, whose
// warnings are read out politely (role="status") and only its failures interrupt (role="alert").
const alerts = (w: Awaited<ReturnType<typeof page>>) => w.findAllComponents(Notice).map((a) => a.text())
const firstNoticeButton = (w: Awaited<ReturnType<typeof page>>) => w.findAllComponents(Notice)[0]!.get('button')

beforeEach(() => {
  health.value = workers()
  unqueued.value = []
  held.value = []
  queueFile.mutate.mockReset()
  queueFile.isPending.value = false
  queueFile.variables.value = undefined
})

/** A short file the gate stopped (NF-20), with two later days behind it. */
const short: HeldImport = {
  jobId: 512,
  sourceCode: 'SQM',
  originalFileName: 'daily_subs_device_sim_info_2026-10-27.csv',
  businessDate: '2026-10-27',
  heldAt: '2026-10-28T06:00:00Z',
  waitingBehind: 2,
  measures: [
    { measure: 'rows', value: 1_200_000, usual: 3_800_000, low: 1_900_000, high: null, out: true },
    { measure: 'addedShare', value: 0.51, usual: 0.52, low: 0.4, high: 0.65, out: false },
  ],
}

describe('Import Center', () => {
  it('says nothing when the store is there and every file has a job', async () => {
    expect(alerts(await page())).toEqual([])
  })

  it('says a held queue is paused, not broken, and that it resumes by itself', async () => {
    health.value = workers({ storeReachable: false, queued: 7 })

    const [alert] = alerts(await page())

    expect(alert).toContain('Imports are paused')
    expect(alert).toContain('7 queued jobs will start by themselves')
  })

  it('counts a single held job in the singular', async () => {
    health.value = workers({ storeReachable: false, queued: 1 })

    expect(alerts(await page())[0]).toContain('1 queued job will start')
  })

  it('still explains a hold with nothing queued', async () => {
    health.value = workers({ storeReachable: false })

    expect(alerts(await page())[0]).toContain('imports start again by themselves')
  })

  it('lists a stored file with no job, and queues it from the stored copy', async () => {
    unqueued.value = [stranded]

    const wrapper = await page()

    expect(alerts(wrapper)[0]).toContain('1 uploaded file has no import')
    expect(alerts(wrapper)[0]).toContain('daily_subs_device_sim_info_2026-10-26.csv')
    expect(alerts(wrapper)[0]).toContain('dated Oct 26, 2026')

    await firstNoticeButton(wrapper).trigger('click')

    // Its name says its day: nobody is asked, and no date is sent.
    expect(queueFile.mutate.mock.calls[0]?.[0]).toEqual({ file: stranded, date: undefined })
  })

  it('shows why a file could not be queued', async () => {
    unqueued.value = [stranded]
    queueFile.mutate.mockImplementation((_, options: { onError: (error: unknown) => void }) =>
      options.onError(new ApiError(409, { title: 'No', detail: 'It is not where it was recorded.' }, null)),
    )

    const wrapper = await page()
    await firstNoticeButton(wrapper).trigger('click')

    expect(alerts(wrapper)[0]).toContain('It is not where it was recorded.')
  })
})

describe('a file stopped at the gate', () => {
  it('is named with what is unusual, what waits behind it, and the way to decide', async () => {
    held.value = [short]

    const wrapper = await page()
    const notice = alerts(wrapper)[0]!
    expect(notice).toContain('1 file waits for a decision.')
    expect(notice).toContain('daily_subs_device_sim_info_2026-10-27.csv')
    expect(notice).toContain('1,200,000 rows, usually 3,800,000')
    expect(notice).toContain('2 later days wait behind it')
    expect(wrapper.findAllComponents(RouterLinkStub).map((l) => l.props('to'))).toContain('/imports/512')
  })

  it('leaves out what does not apply, and counts several', async () => {
    held.value = [{ ...short, waitingBehind: 0 }, { ...short, jobId: 513, measures: [short.measures[1]!], waitingBehind: 0 }]

    const notice = alerts(await page())[0]!
    expect(notice).toContain('2 files wait for a decision.')
    expect(notice).not.toContain('behind it')
    expect(notice.split('usually')).toHaveLength(2)
  })
})

describe('a file that waits for its date', () => {
  it('is asked about apart from a file that was left behind, and is not called a failure', async () => {
    unqueued.value = [stranded, ambiguous]

    const wrapper = await page()
    const [waiting, left] = alerts(wrapper)

    expect(waiting).toContain('1 uploaded file waits for its date')
    expect(waiting).toContain('subs_03-04-2026.csv')
    expect(waiting).not.toContain('daily_subs_device_sim_info_2026-10-26.csv')
    expect(waiting).toContain('nothing is guessed')
    expect(waiting).not.toMatch(/fail|error/i)

    expect(left).toContain('1 uploaded file has no import')
    expect(left).not.toContain('subs_03-04-2026.csv')
  })

  it('offers the dates its name can mean, and one press answers', async () => {
    unqueued.value = [ambiguous]

    const wrapper = await page()
    const panel = wrapper.find('#files-waiting-for-a-date')

    expect(panel.text()).toContain('The date in its name can be read two ways. Which is the day it describes?')
    expect(panel.findAll('button').map((b) => b.text())).toEqual(['Mar 4, 2026', 'Apr 3, 2026'])
    expect(panel.find('input').exists()).toBe(false)

    await panel.findAll('button')[1]!.trigger('click')

    expect(queueFile.mutate.mock.calls[0]?.[0]).toEqual({ file: ambiguous, date: '2026-04-03' })
  })

  it('asks for the date outright when the name offers none, and takes no day that has not come', async () => {
    unqueued.value = [undated]

    const wrapper = await page()
    const panel = wrapper.find('#files-waiting-for-a-date')

    // A snapshot's date is the dataset's own, and the file says which archive it came out of.
    expect(panel.text()).toContain("Its name has no date. What is the dataset's own date?")
    expect(panel.text()).toContain('from catalogue.zip')

    const input = panel.get('form input[type="text"][required]')
    const submit = panel.find('button[type="submit"]')
    const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)

    expect(panel.get('form button[aria-haspopup="dialog"]').attributes('aria-expanded')).toBe('false')
    expect(input.attributes('max')).toBe(tomorrow)
    expect(input.attributes('aria-label')).toBe('The date of DeviceDatabase.csv')
    expect(submit.attributes('disabled')).toBeDefined()

    await input.setValue('2026-11-09')
    expect(submit.attributes('disabled')).toBeUndefined()

    await panel.find('form').trigger('submit')

    expect(queueFile.mutate.mock.calls[0]?.[0]).toEqual({ file: undated, date: '2026-11-09' })
  })

  it('says what the server said when it refuses the date', async () => {
    unqueued.value = [undated]
    queueFile.mutate.mockImplementation((_, options: { onError: (error: unknown) => void }) =>
      options.onError(
        new ApiError(400, { title: "That date cannot be this file's", detail: '2062-10-17 has not happened yet.' }, null),
      ),
    )

    const wrapper = await page()
    const panel = wrapper.find('#files-waiting-for-a-date')
    await panel.get('form input[type="text"][required]').setValue('2062-10-17')
    await panel.find('form').trigger('submit')

    expect(panel.text()).toContain('2062-10-17 has not happened yet.')
  })

  it('counts several in the plural', async () => {
    unqueued.value = [ambiguous, undated]

    expect(alerts(await page())[0]).toContain('2 uploaded files wait for their dates')
  })
})
