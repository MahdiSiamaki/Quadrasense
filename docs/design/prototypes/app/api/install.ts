/** Put in front of the app by the prototype's build, so its answers are here before the app asks. */
import { i18n } from '@/i18n'
import { handOver } from '@/lib/prefill'
import { today } from './days'
import { chosen } from './server'
import './sharing'
import './catalogue'
import './network'
import './imports'
import './quality'
import './risk'
import './planning'
import './campaigns'
import './explorer'
import './links'
import './devices'
import './admin'
import './oversight'
import './people'
import './dashboards'
import './cases'
import './reports'

// The Explorer never takes an identifier from an address, and neither does the prototype: it is handed over in memory,
// the way a dashboard's quick lookup does it. `look=explorer:9121234001`.
const at = chosen.look.lastIndexOf(':')
if (at > 0) handOver(chosen.look.slice(0, at), chosen.look.slice(at + 1))

// A picture opens at the card it is about: `at` and `press` name a heading and a button by the key of their words, so both
// languages find them. `press` may also be a selector or several steps, and is for the proposed version only: today's button would act.
const seen = (el: HTMLElement) => el.offsetParent !== null && !(el as HTMLButtonElement).disabled
function find(words: string, among: string): HTMLElement | undefined {
  if (words.startsWith('css:')) return [...document.querySelectorAll<HTMLElement>(words.slice(4))].find(seen)
  const { t, te } = i18n.global
  if (!te(words)) return undefined
  return [...document.querySelectorAll<HTMLElement>(among)].find((el) => seen(el) && [el.textContent?.trim(), el.ariaLabel].includes(t(words)))
}
async function until(look: () => HTMLElement | undefined) {
  for (let i = 0; i < 100; i++) {
    const found = look()
    if (found) return found
    await new Promise((done) => setTimeout(done, 100))
  }
}
void (async () => {
  if (chosen.at) {
    const heading = await until(() => find(chosen.at, 'h1, h2, h3'))
    // Cards above it are still arriving for a moment, and push it down. Not `scrollIntoView`: that also scrolls the page
    // around this frame.
    for (let i = 0; heading && i < 12; i++) {
      const bar = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0
      scrollBy(0, (heading.closest('section') ?? heading).getBoundingClientRect().top - Math.max(0, bar) - 16)
      await new Promise((done) => setTimeout(done, 150))
    }
  }
  // What somebody would type: `fill=#one=>text||#two=>text`, before the button is pressed.
  for (const part of today ? [] : chosen.fill.split('||').filter(Boolean)) {
    const [selector, text] = part.split('=>') as [string, string]
    const box = await until(() => find(`css:${selector}`, '')) as HTMLInputElement | undefined
    if (box) { box.value = text; box.dispatchEvent(new Event('input', { bubbles: true })) }
  }
  // One press after another: `press=shell.moreOnDashboard||versions.open` opens a menu and chooses in it. A page makes its
  // header's buttons again while it arrives, which puts an open menu away: one is pressed when it has stayed for a while.
  for (const step of today ? [] : chosen.press.split('||').filter(Boolean)) {
    let was: HTMLElement | undefined
    for (let i = 0; i < 20; i++) {
      const button = await until(() => find(step, 'button'))
      if (button && button === was) break
      was = button
      await new Promise((done) => setTimeout(done, 800))
    }
    was?.click()
  }
})()
