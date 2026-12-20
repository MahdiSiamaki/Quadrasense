/*
 * Measures the page that is open: what the design audit counted (docs/design/audit.md), and what every review of an
 * interface change measures again (docs/architecture/21-design-governance.md, "The review").
 *
 * Open a page of the running application, wait until it has loaded, scroll to its end once so that late cards arrive,
 * paste this whole file into the browser's console and press Enter. It reads the page and leaves it as it was. From a
 * script, hand the file's text to Playwright's `page.evaluate`. Use a window of 1440 x 900 to compare with the audit.
 *
 * On Windows the application draws scrollbars 10 px wide, and a headless browser hides them: a page has less room on a
 * desk than in a script, and a box 2 px too small shows two scrollbars that no picture had. Start Playwright with
 * `ignoreDefaultArgs: ['--hide-scrollbars']`. `scrollbars: 0` in the answer says that they were hidden.
 */
(async () => {
  const main = document.querySelector('main') ?? document.body
  const round = (n) => Math.round(n * 10) / 10
  const words = (text) => text.trim().split(/\s+/).filter(Boolean).length
  const short = (text, length = 40) => (text ?? '').trim().replace(/\s+/g, ' ').slice(0, length)

  /** The box of an element that a person can see, or null. */
  const box = (element) => {
    const r = element.getBoundingClientRect()
    const s = getComputedStyle(element)
    return r.width && r.height && s.visibility !== 'hidden' && s.opacity !== '0' && !element.closest('.sr-only') ? r : null
  }
  const visible = (selector, root = main) => [...root.querySelectorAll(selector)].filter(box)
  const texts = (root) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    const found = []
    while (walker.nextNode()) if (walker.currentNode.data.trim()) found.push(walker.currentNode)
    return found
  }
  /** Where the written words of an element are, without the empty space around them. */
  const written = (element, except) => {
    const rects = texts(element)
      .filter((node) => !except?.contains(node))
      .flatMap((node) => {
        const range = document.createRange()
        range.selectNodeContents(node)
        return [...range.getClientRects()].filter((r) => r.width)
      })
    if (!rects.length) return null
    const edge = (side, pick) => pick(...rects.map((r) => r[side]))
    return { left: edge('left', Math.min), top: edge('top', Math.min), right: edge('right', Math.max), bottom: edge('bottom', Math.max) }
  }

  // ---- The header: how often the page is named, and how far down its content starts.
  const headings = visible('h1,h2,h3,h4')
  const framed = visible('*').filter((element) => {
    const s = getComputedStyle(element)
    const r = element.getBoundingClientRect()
    return r.height > 70 && r.width > 200 && parseFloat(s.borderTopWidth) > 0 && parseFloat(s.borderBottomWidth) > 0 && parseFloat(s.borderTopLeftRadius) > 3
  })
  const contentStarts = framed.length ? round(Math.min(...framed.map((f) => f.getBoundingClientRect().top + scrollY))) : null

  // ---- Fields: how far a label stands from its control, and how high the control is.
  const fields = visible('label').flatMap((label) => {
    const control = label.control ?? label.querySelector('input,select,textarea,button')
    const text = control && box(control) && written(label, /SELECT|BUTTON/.test(control.tagName) ? control : null)
    if (!text) return []
    const c = control.getBoundingClientRect()
    const above = text.bottom <= c.top + 3
    return [{ label: short(label.textContent, 28), above, gap: round(above ? c.top - text.bottom : Math.max(c.left - text.right, text.left - c.right)), height: round(c.height) }]
  })

  // ---- Targets smaller than 24 x 24 px (WCAG 2.2, 2.5.8). Links inside a sentence are left out, as the rule does.
  const inSentence = (element) =>
    element.tagName === 'A' && getComputedStyle(element).display === 'inline' && words(element.parentElement.textContent) > words(element.textContent) + 3
  const smallTargets = visible('a[href],button,input,select,summary,[role=tab],[role=radio],[role=switch]')
    .filter((element) => !inSentence(element) && !(element.tagName === 'INPUT' && element.closest('label')))
    .map((element) => ({ name: short(element.textContent || element.getAttribute('aria-label'), 28), width: round(element.getBoundingClientRect().width), height: round(element.getBoundingClientRect().height) }))
    .filter((target) => target.width < 24 || target.height < 24)

  // WCAG 2.2 SC 2.5.8, spacing exception. Retain the original size-only count above.
  // A small target's 12px radius must clear both neighbouring boxes and other small
  // targets' circles. A link inside a sentence can still be a neighbour. This is a
  // geometry screen only. Equivalence, essential sizing and hit areas need review.
  const targets = visible('a[href],button,input,select,textarea,summary,[role=tab],[role=radio],[role=switch],[role=button]', document.body)
    .filter(element => !element.matches(':disabled,[aria-disabled=true]'))
    .map(element => element.tagName === 'INPUT' && element.closest('label') || element)
    .filter((element, index, list) => list.indexOf(element) === index)
    .map(element => {
      const r = element.getBoundingClientRect()
      return { element, r, x: r.x + r.width / 2, y: r.y + r.height / 2, small: r.width < 24 || r.height < 24 }
    })
  const spacingConflicts = targets.filter(t => t.small && main.contains(t.element) && !inSentence(t.element))
    .filter(t => targets.some(other => {
      if (t === other) return false
      const { left, right, top, bottom } = other.r
      const dx = Math.max(left - t.x, 0, t.x - right)
      const dy = Math.max(top - t.y, 0, t.y - bottom)
      return dx * dx + dy * dy < 144 || (other.small && Math.hypot(t.x - other.x, t.y - other.y) < 24)
    }))
    .map(({ element, r }) => ({ tag: element.tagName, width: round(r.width), height: round(r.height) }))

  // ---- Text under 4.5:1, or 3:1 when large (WCAG 1.4.3), against the colours really painted under it.
  const pixel = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  const known = {}
  const rgba = (colour) =>
    (known[colour] ??= (() => {
      pixel.clearRect(0, 0, 1, 1)
      pixel.fillStyle = colour
      pixel.fillRect(0, 0, 1, 1)
      const [r, g, b, a] = pixel.getImageData(0, 0, 1, 1).data
      return [r, g, b, a / 255]
    })())
  const painted = (top, under) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])).concat(1)
  const light = (colour) => {
    const [r, g, b] = colour.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  /** The colour behind an element; null over a picture or a gradient, which nobody can work out here. */
  const ground = (element) => {
    const layers = []
    for (let e = element; e; e = e.parentElement) {
      const s = getComputedStyle(e)
      if (s.backgroundImage !== 'none') return null
      const colour = rgba(s.backgroundColor)
      if (colour[3] > 0) layers.unshift(colour)
      if (colour[3] === 1) break
    }
    return layers.reduce((under, layer) => painted(layer, under), [255, 255, 255, 1])
  }
  const sizes = {}
  const lowContrast = []
  for (const node of texts(document.body)) {
    const element = node.parentElement
    if (!element || /SCRIPT|STYLE|OPTION/.test(element.tagName) || !box(element)) continue
    const s = getComputedStyle(element)
    const size = parseFloat(s.fontSize)
    sizes[`${round(size)}/${s.fontWeight}`] = (sizes[`${round(size)}/${s.fontWeight}`] ?? 0) + 1
    const under = element.closest(':disabled,[aria-disabled=true]') ? null : ground(element)
    if (!under) continue
    const [a, b] = [light(painted(rgba(s.color), under)), light(under)]
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
    if (ratio < (size >= 24 || (size >= 18.66 && s.fontWeight >= 700) ? 3 : 4.5)) lowContrast.push({ text: short(node.data, 30), ratio: round(ratio) })
  }

  /** How wide this browser draws a scrollbar: 0 where it hides them or floats them over the page. */
  function scrollbarWidth() {
    const probe = document.createElement('div')
    probe.style.cssText = 'position:absolute;visibility:hidden;width:100px;height:100px;overflow:scroll'
    document.body.append(probe)
    const width = probe.offsetWidth - probe.clientWidth
    probe.remove()
    return width
  }

  // ---- Boxes that scroll inside the page, and empty places between the cards of a grid.
  const scrollBoxes = visible('*').flatMap((element) => {
    const s = getComputedStyle(element)
    const hidden = { x: /auto|scroll/.test(s.overflowX) ? element.scrollWidth - element.clientWidth : 0, y: /auto|scroll/.test(s.overflowY) ? element.scrollHeight - element.clientHeight : 0 }
    return hidden.x > 1 || hidden.y > 1 ? [{ hidden, shows: element.clientHeight, text: short(element.textContent) }] : []
  })
  const holes = visible('*').flatMap((grid) => {
    const dashboard = grid.classList.contains('grid-stack')
    if (!dashboard && getComputedStyle(grid).display !== 'grid') return []
    const items = [...grid.children].filter(box).map((item) => {
      const r = ((dashboard && item.querySelector('.grid-stack-item-content')) || item).getBoundingClientRect()
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, name: short(item.querySelector('h2,h3')?.textContent) }
    })
    if (items.filter((item) => item.width > 220).length < 2) return []
    return items.flatMap((item) => {
      const below = items.filter((other) => other !== item && other.top >= item.bottom - 4 && other.left < item.right - 8 && other.right > item.left + 8)
      const height = Math.round(Math.min(grid.getBoundingClientRect().bottom, ...below.map((other) => other.top)) - item.bottom)
      return height > 48 ? [{ under: item.name, width: Math.round(item.width), height }] : []
    })
  })

  // ---- What is explained on the page, and what only a mouse can read.
  const longTexts = visible('p,li,figcaption,small').filter((p) => words(p.textContent) >= 12).map((p) => ({ words: words(p.textContent), text: short(p.textContent, 120) }))

  // ---- Names and ids.
  const named = (element) =>
    element.labels?.length || ['aria-label', 'aria-labelledby', 'title'].some((a) => element.getAttribute(a)) || (/^(A|BUTTON)$/.test(element.tagName) && (element.textContent.trim() || element.querySelector('img[alt]:not([alt=""])')))
  const unnamed = visible('input:not([type=hidden]),select,textarea,button,a[href]', document).filter((element) => !named(element)).map((element) => element.outerHTML.slice(0, 110))
  const ids = [...document.querySelectorAll('[id]')].map((element) => element.id)

  // ---- Persian in the wrong order: a name taken for a Latin one, and what follows a Latin word on its wrong side.
  const persian = /[ؠ-يپ-ی]/
  const flipped = visible('bdi,[dir=auto]', document)
    .filter((element) => element.dir !== 'ltr' && persian.test(element.textContent) && getComputedStyle(element).direction === 'ltr')
    .map((element) => short(element.textContent, 80))
  const reversed = texts(document.body).flatMap((node) => {
    const element = node.parentElement
    if (!element || !persian.test(node.data) || !box(element) || getComputedStyle(element).direction !== 'rtl') return []
    const parts = [...node.data.matchAll(/\S+/g)].map((match) => {
      const range = document.createRange()
      range.setStart(node, match.index)
      range.setEnd(node, match.index + match[0].length)
      const r = range.getBoundingClientRect()
      return { word: match[0], left: r.left, top: r.top }
    })
    return parts.flatMap((part, i) => {
      const next = parts[i + 1]
      return next && Math.abs(part.top - next.top) < 3 && next.left > part.left && /[A-Za-z][)\]]?[،؛:]$/.test(part.word) && /[A-Za-z0-9۰-۹]/.test(next.word) ? [`${part.word} ${next.word}`] : []
    })
  })

  // ---- How far the page moved by itself while it loaded. Under 0.1 is good.
  const shift = await new Promise((done) => {
    let total = 0
    new PerformanceObserver((list) => list.getEntries().forEach((entry) => (total += entry.hadRecentInput ? 0 : entry.value))).observe({ type: 'layout-shift', buffered: true })
    setTimeout(() => done(Math.round(total * 1000) / 1000), 200)
  })

  const count = (list) => ({ count: list.length, first: list.slice(0, 25) })
  return {
    page: location.pathname + location.search,
    window: `${innerWidth} x ${innerHeight}`,
    height: document.documentElement.scrollHeight,
    sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    scrollbars: scrollbarWidth(),
    contentStarts,
    headings: headings.map((h) => `${h.tagName} ${short(h.textContent)}`),
    layoutShift: shift,
    smallTargets: count(smallTargets),
    spacingConflicts: count(spacingConflicts),
    lowContrast: count(lowContrast),
    scrollBoxes: count(scrollBoxes),
    holes: count(holes),
    fields,
    textSizes: sizes,
    longTexts: count(longTexts),
    hoverNotes: main.querySelectorAll('[title]').length,
    unnamed,
    repeatedIds: [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))],
    persianOrder: { flipped: [...new Set(flipped)], reversed: [...new Set(reversed)] },
  }
})()
