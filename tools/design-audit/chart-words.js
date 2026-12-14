/*
 * Which words a chart draws over other words. A chart is a canvas, so nothing on the page can say where its words stand.
 * This notes each word as the chart draws it.
 *
 * Give the file to Playwright's `addInitScript` before the page opens. When the page has loaded, and has been scrolled to
 * its end once so that late cards are drawn, ask `page.evaluate(() => window.chartWords())`. Each chart answers with its
 * title, its size, the pairs of words that cover each other, and its words from the top down with their places in pixels.
 *
 * It found the legend of two lines that stands on its own plot (docs/design/audit.md, L14), which `measure-page.js`
 * cannot see.
 */
(() => {
  const drawn = new Map()
  const context = CanvasRenderingContext2D.prototype
  const { fillText, clearRect } = context

  // ECharts clears the whole canvas before it draws a chart again: what stood there is gone.
  context.clearRect = function (x, y, width, height) {
    const { a, d } = this.getTransform()
    if (width * a >= this.canvas.width * 0.95 && height * d >= this.canvas.height * 0.95) drawn.delete(this.canvas)
    return clearRect.call(this, x, y, width, height)
  }

  context.fillText = function (text, x, y, ...rest) {
    const t = this.getTransform()
    // Turned words, such as an axis's name on its side, have no upright box to compare.
    if (String(text).trim() && Math.abs(t.b) < 0.01 && this.canvas.isConnected) {
      const m = this.measureText(text)
      const scale = this.canvas.width / (this.canvas.clientWidth || this.canvas.width)
      const across = (value) => Math.round((value * t.a + t.e) / scale)
      const down = (value) => Math.round((value * t.d + t.f) / scale)
      if (!drawn.has(this.canvas)) drawn.set(this.canvas, [])
      drawn.get(this.canvas).push({
        text: String(text),
        left: across(x - m.actualBoundingBoxLeft),
        right: across(x + m.actualBoundingBoxRight),
        top: down(y - m.actualBoundingBoxAscent),
        bottom: down(y + m.actualBoundingBoxDescent),
      })
    }
    return fillText.call(this, text, x, y, ...rest)
  }

  window.chartWords = () =>
    [...drawn]
      .filter(([canvas]) => canvas.isConnected)
      .map(([canvas, words]) => {
        const covered = words.flatMap((one, i) =>
          words.slice(i + 1).flatMap((other) => {
            const width = Math.min(one.right, other.right) - Math.max(one.left, other.left)
            const height = Math.min(one.bottom, other.bottom) - Math.max(one.top, other.top)
            return width > 2 && height > 2 ? [`${one.text} / ${other.text}`] : []
          }),
        )
        const title = canvas.closest('section,article')?.querySelector('h1,h2,h3')?.textContent.trim() ?? ''
        return { title, size: `${canvas.clientWidth} x ${canvas.clientHeight}`, covered, words: words.toSorted((a, b) => a.top - b.top) }
      })
})()
