/*
  Runs before anything else on a prototype page, inline in its head.

  The address says what to show, ahead of the page's own route: `#~lang=fa&theme=dark&state=empty&item=NF-20~/imports`.
  It is read once and taken off, so the router sees its own route and nothing else. A reload keeps the choice (window.name).

  The page keeps nothing in this browser: both storages and the cookies are replaced by ones in memory. A prototype must not
  change the settings of the real product, and a frame may not be allowed to keep anything: there, reading one throws.
*/
;(function () {
  var hash = location.hash
  var end = hash.indexOf('~', 2)
  var said = hash.slice(0, 2) === '#~' && end > 0 ? hash.slice(2, end) : /^prototype:/.test(window.name) ? window.name.slice(10) : ''
  if (hash.slice(0, 2) === '#~') {
    window.name = 'prototype:' + said
    history.replaceState(null, '', location.pathname + location.search + '#' + (hash.slice(end + 1) || '/'))
  }
  var chosen = new URLSearchParams(said)
  window.__prototype = {
    language: chosen.get('lang') === 'fa' ? 'fa' : 'en',
    theme: chosen.get('theme') === 'dark' ? 'dark' : 'light',
    state: chosen.get('state') || 'ready',
    item: chosen.get('item') || '',
    look: chosen.get('look') || '',
    at: chosen.get('at') || '',
    press: chosen.get('press') || '',
    fill: chosen.get('fill') || '',
  }

  function memory(seed) {
    var kept = new Map(Object.entries(seed))
    return {
      get length() { return kept.size },
      key: function (i) { return Array.from(kept.keys())[i] || null },
      getItem: function (k) { return kept.has(String(k)) ? kept.get(String(k)) : null },
      setItem: function (k, v) { kept.set(String(k), String(v)) },
      removeItem: function (k) { kept.delete(String(k)) },
      clear: function () { kept.clear() },
    }
  }
  var appearance = { language: window.__prototype.language, theme: window.__prototype.theme }
  var stores = { localStorage: memory({ 'sqm.appearance': JSON.stringify(appearance), 'sqm.appearance.owner': '1' }), sessionStorage: memory({}) }
  for (var name in stores) Object.defineProperty(window, name, { configurable: true, value: stores[name] })
  Object.defineProperty(document, 'cookie', { configurable: true, get: function () { return '' }, set: function () {} })
})()
