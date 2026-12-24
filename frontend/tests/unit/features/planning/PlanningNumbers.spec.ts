import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PlanningNumberPage } from '@/api/planning'
import { setLanguage } from '@/i18n'

/*
  The numbers behind a class. Its tiles are pressed one after another, and a class of millions answers later than one of
  thousands: what is shown is the class that was asked for last. Each number says which models it holds.
*/
const answers: ((page: PlanningNumberPage) => void)[] = []
const mutateAsync = vi.fn(() => new Promise<PlanningNumberPage>((resolve) => answers.push(resolve)))
vi.mock('@/api/planning', async (original) => ({
  ...(await original<object>()),
  usePlanningNumbers: () => ({ mutateAsync, isError: ref(false), error: ref(null), isPending: ref(false) }),
}))
const { default: PlanningNumbers } = await import('@/features/planning/PlanningNumbers.vue')

const page = (msisdn: string, models: string[]) => ({
  total: 1, masked: false, rows: [{ msisdn, reason: null, handsets: 1, bindings: 1, models }],
}) as unknown as PlanningNumberPage
const draw = () => mount(PlanningNumbers, { props: { view: 'slots', planningClass: 'one-slot', run: 7, filter: {} } })

afterEach(() => {
  answers.length = 0
  setLanguage('en')
})

describe('the numbers of a class', () => {
  it('shows the class asked for last, whichever answer comes last', async () => {
    const list = draw()
    await list.setProps({ planningClass: 'single-sim' })
    expect(mutateAsync).toHaveBeenLastCalledWith(expect.objectContaining({ class: 'single-sim' }))
    answers[1]!(page('9120000002', ['One radio']))
    await flushPromises()
    answers[0]!(page('9120000001', ['Two radios']))
    await flushPromises()
    expect(list.text()).toContain('One radio')
    expect(list.text()).not.toContain('Two radios')
  })

  it('names every model a number holds, each in its own direction on a Persian page', async () => {
    setLanguage('fa')
    const list = draw()
    answers[0]!(page('9120000001', ['Alpha Technologies Co., Ltd.', 'Twin 2']))
    await flushPromises()
    expect(list.findAll('td').at(-1)!.text()).toBe('\u2068Alpha Technologies Co., Ltd.\u2069، \u2068Twin 2\u2069')
  })
})
