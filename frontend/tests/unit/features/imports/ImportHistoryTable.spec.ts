import { describe, expect, it } from 'vitest'
import { mount, RouterLinkStub } from '@vue/test-utils'
import { i18n } from '@/i18n'
import ImportHistoryTable from '@/features/imports/ImportHistoryTable.vue'
import type { ImportJobSummary, ImportStatus } from '@/api/imports'

function row(status: ImportStatus, finishedAt: string | null): ImportJobSummary {
  return {
    jobId: 2,
    sourceCode: 'SQM',
    originalFileName: 'dump_subs_device_sim_info_20251227_20260125.csv.gz',
    fileBytes: 2_073_261_571,
    status,
    businessDate: null,
    revision: 1,
    isEffective: true,
    attempt: 1,
    rowsInput: 125_939_523,
    rowsInserted: 125_939_523,
    rowsInvalid: 0,
    warningCount: 0,
    errorCount: 0,
    createdAt: '2026-10-25T07:59:59Z',
    startedAt: null,
    finishedAt,
    durationMs: null,
    createdBy: 'operator (--load-dump)',
    errorSummary: null,
    cancellable: false,
    cancelRequested: false,
    currentStage: null,
    stageStartedAt: null,
  }
}

const finishedCell = (status: ImportStatus, finishedAt: string | null) =>
  mount(ImportHistoryTable, {
    props: { rows: [row(status, finishedAt)] },
    global: { stubs: { RouterLink: RouterLinkStub } },
  })
    .findAll('tbody td')
    .at(-1)!

/* The Finished column: a time when one was kept, never "Not finished" for a job that has finished. */
describe('the import history', () => {
  it('distinguishes an inactive catalogue from a superseded daily revision', () => {
    const draw = (sourceCode: string) => mount(ImportHistoryTable, {
      props: { rows: [{ ...row('Completed', null), sourceCode, isEffective: false, businessDate: '2026-09-17' }] },
      global: { stubs: { RouterLink: RouterLinkStub } },
    }).text()
    const old = i18n.global.t('screens.imports.oldRevision')
    expect(draw('TAC')).not.toContain(old)
    expect(draw('SQM')).toContain(old)
  })

  it('shows a finished job with no recorded time as unknown, not as unfinished', async () => {
    // The dump and the files loaded before the platform carry no times; beside a Completed badge
    // they read "Not finished" until 2026-10-25. Since W9 (R26) no title says it: the dash is seen, the
    // words are read with it, and the opened row says them.
    const view = mount(ImportHistoryTable, {
      props: { rows: [row('Completed', null)] },
      global: { stubs: { RouterLink: RouterLinkStub } },
    })
    const cell = view.findAll('tbody td').at(-1)!
    expect(cell.get('[aria-hidden="true"]').text()).toBe('—')
    expect(cell.get('.sr-only').text()).toBe('Finished; when was not recorded')
    expect(cell.find('[title]').exists()).toBe(false)
    await view.get('button[aria-expanded]').trigger('click')
    expect(view.findAll('p').map((p) => p.text())).toContain('Finished; when was not recorded')
  })

  it('still says a queued job has not finished', () => {
    expect(finishedCell('Queued', null).text()).toBe('Not finished')
  })

  it('shows when a job finished, when it is known', () => {
    expect(finishedCell('Completed', '2026-10-25T08:00:52Z').text()).not.toBe('—')
  })

  it("gives a running job roughly how long it has left, from its source's usual stage times", () => {
    const running = {
      ...row('Aggregating', null),
      currentStage: 'AGGREGATING',
      stageStartedAt: new Date(Date.now() - 10 * 60_000).toISOString(),
    }
    const cell = mount(ImportHistoryTable, {
      props: {
        rows: [running],
        typicals: {
          SQM: [
            { stage: 'AGGREGATING', typicalMs: 28 * 60_000, jobs: 10 },
            { stage: 'FINALIZING', typicalMs: 0, jobs: 10 },
          ],
        },
      },
      global: { stubs: { RouterLink: RouterLinkStub } },
    })
      .findAll('tbody td')
      .at(-1)!

    expect(cell.text()).toBe('about 18 min left')
  })
})

it('keeps six headings and opens the full file record with the original import link', async () => {
  const job = { ...row('Completed', null), attempt: 3, revision: 4, rowsInvalid: 16, rowsInserted: 125_939_507 }
  const table = mount(ImportHistoryTable, {
    props: { rows: [job] },
    global: { stubs: { RouterLink: RouterLinkStub } },
  })
  expect(table.findAll('thead th[scope]').map(h => h.text())).toEqual(['File', 'Day', 'Status', 'Imported', 'Took', 'Finished'])
  expect(table.get('tbody tr').text()).toContain('16 quarantined')
  const button = table.get('button[aria-expanded]')
  expect(button.attributes('aria-label')).toContain(job.originalFileName)
  expect(table.find('dl').exists()).toBe(false)
  await button.trigger('click')
  expect(table.findAll('dd').map(el => el.text())).toEqual([
    '125,939,523', '16', 'SQM', expect.stringMatching(/GB/), '4', '3', expect.stringContaining('2026'),
  ])
  expect(table.getComponent(RouterLinkStub).props('to')).toBe('/imports/2')
  await table.get('tbody tr').trigger('click')
  expect(table.find('dl').exists()).toBe(false)
})
