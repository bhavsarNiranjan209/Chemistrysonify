import { recovery, soundProblem } from '../ui/recovery.ts'
import { categoryIndex } from '../ui/category-colour.ts'
import { categoryLegend, elementName, tilePreview } from '../ui/periodic-table.ts'
import { English } from '../i18n/en.js'
import { $, node, button, options, route, read, save, table } from '../core/dom.js'
import { catalog } from '../core/catalog.js'
import { fields, valueOf, position, populateTrends, closeDialog } from '../ui/elements.js'
import { makeScore, noteName } from '../audio/score.ts'
const { elements } = await catalog()
const { legend, entries, syncLegend } = categoryLegend(elements, $('#catalog'))
$('#catalog').before(legend)
const preview = tilePreview(entries)
const bySymbol = new Map(elements.map((e) => [e.symbol, e]))
const loadPicks = (key) => {
  const stored = read(key, [])
  return new Set((Array.isArray(stored) ? stored : []).filter((s) => bySymbol.has(s)))
}
const basket = loadPicks('basket'),
  favourites = loadPicks('favourites')
let view = 'periodic',
  onlyFav = false,
  first = true,
  detail = null,
  lastTile = null
const filters = ['category', 'block', 'state', 'group', 'period']
for (const key of filters) {
  const values = [...new Set(elements.map((e) => e[key]).filter((v) => v != null))].sort((a, b) =>
    typeof a === 'number' ? a - b : a.localeCompare(b),
  )
  options($('#' + key), values)
  $('#' + key).onchange = render
}
const colorKey = $('#colour')
function palette(key) {
  const vals = elements.map((e) => e[key]).filter((v) => v != null)
  const categories = [...new Set(vals)].sort()
  if (typeof vals[0] === 'number') {
    const lo = Math.min(...vals),
      hi = Math.max(...vals)
    return (e) =>
      e[key] == null
        ? 'var(--muted)'
        : 'color-mix(in srgb, var(--numeric-high) ' +
          Math.round((100 * (e[key] - lo)) / (hi - lo)) +
          '%, var(--numeric-low))'
  }
  return (e) => 'var(--category-' + categoryIndex(categories, e[key]) + ')'
}
function findElements() {
  $('#search').focus({ preventScroll: true })
  $('#search').scrollIntoView({ block: 'center' })
}
function clearFilters() {
  $('#search').value = ''
  for (const key of filters) $('#' + key).value = ''
  onlyFav = false
  $('#fav-filter').setAttribute('aria-pressed', 'false')
  $('#search').dispatchEvent(new Event('input'))
  findElements()
}
function render() {
  const q = $('#search').value.toLowerCase().trim(),
    key = colorKey.value,
    color = palette(key)
  const rows = elements.filter(
    (e) =>
      (!q ||
        e.name.toLowerCase().includes(q) ||
        document.localize?.(e.name).toLowerCase().includes(q) ||
        e.symbol.toLowerCase() === q ||
        String(e.number) === q) &&
      filters.every((k) => !$('#' + k).value || String(e[k]) === $('#' + k).value) &&
      (!onlyFav || favourites.has(e.symbol)),
  )
  $('#periodic').setAttribute('aria-pressed', view === 'periodic')
  $('#list').setAttribute('aria-pressed', view === 'list')
  $('#sort').disabled = view === 'periodic'
  $('#result').textContent = rows.length + ' of 118 elements'
  const categories = view === 'periodic' && key === 'category'
  legend.hidden = !categories || !rows.length
  preview.dismiss()
  $('#colour-key').textContent = categories
    ? 'Highlight a category to explore the table'
    : 'Colour and tile label · ' + colorKey.selectedOptions[0].text
  const host = $('#catalog')
  host.toggleAttribute('data-categories', categories)
  host.replaceChildren()
  if (legend.hidden) syncLegend()
  host.className = ''
  host.removeAttribute('role')
  host.removeAttribute('aria-label')
  if (!rows.length) {
    $('#colour-key').textContent = ''
    host.append(
      onlyFav && !favourites.size
        ? recovery(
            'favourites',
            'No favourites yet',
            'Open an element and choose Favourite to save it in this browser.',
            'Browse elements',
            clearFilters,
          )
        : recovery(
            'search',
            'No matching elements',
            'Try a different name, symbol or atomic number, or remove some filters.',
            'Clear search and filters',
            clearFilters,
          ),
    )
    return
  }
  if (view === 'list') {
    const sort = $('#sort').value
    rows.sort((a, b) =>
      sort === 'name'
        ? a.name.localeCompare(b.name)
        : (a[sort] ?? Infinity) - (b[sort] ?? Infinity),
    )
    const extra = key !== 'category'
    const t = table(
      [
        'Element',
        'Symbol',
        'Atomic no.',
        'Category',
        'Group',
        'Period',
        ...(extra ? [colorKey.selectedOptions[0].text] : []),
      ],
      rows.map((e) => [
        e.name,
        e.symbol,
        e.number,
        e.category,
        e.group,
        e.period,
        ...(extra ? [valueOf(e, key)] : []),
      ]),
      'Searchable element catalog',
    )
    rows.forEach((e, i) => {
      const cell = t.tBodies[0].rows[i].cells[0]
      cell.replaceChildren(button(e.name, (ev) => open(e, ev.currentTarget), 'list-element'))
      cell.style.borderLeft = '4px solid ' + color(e)
    })
    host.append(t)
    return
  }
  host.className = 'table-view' + (first ? ' first' : '')
  host.setAttribute('role', 'grid')
  host.setAttribute('aria-label', 'Periodic table')
  const grouped = new Map()
  rows.forEach((e) => {
    const [x, y] = position(e)
    if (!grouped.has(y)) {
      const group = node('div', null, 'grid-row')
      group.setAttribute('role', 'row')
      group.setAttribute('aria-rowindex', y)
      group.style.setProperty('--row', String(y))
      group.setAttribute(
        'aria-label',
        y <= 7 ? 'Period ' + y : y === 8 ? 'Lanthanides' : 'Actinides',
      )
      grouped.set(y, group)
      host.append(group)
    }
    const b = button(
      '',
      (ev) => {
        if (preview.opensDrawer(ev, e)) open(e, ev.currentTarget)
      },
      'tile',
    )
    b.dataset.x = x
    b.dataset.y = y
    b.dataset.sym = e.symbol
    if (categories) b.dataset.category = e.category
    b.style.gridArea = y + ' / ' + x
    b.style.setProperty('--delay', Math.min(x, 18) * 7 + 'ms')
    b.tabIndex = rows[0] === e ? 0 : -1
    b.append(node('small', e.number), node('strong', e.symbol), elementName(e.name))
    if (!categories) {
      b.style.setProperty('--tile', color(e))
      b.setAttribute(
        'aria-description',
        [
          'Atomic number ' + e.number,
          e.category,
          colorKey.selectedOptions[0].text + ' ' + valueOf(e, key),
        ].join(', '),
      )
      b.append(node('span', String(valueOf(e, key)), 'category-code'))
    }
    preview.bind(b, e)
    b.onfocus = () => host.querySelectorAll('.tile').forEach((t) => (t.tabIndex = t === b ? 0 : -1))
    b.onkeydown = (event) => {
      const direction = {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
      }[event.key]
      if (!direction) return
      event.preventDefault()
      const candidates = [...host.querySelectorAll('.tile')].filter((t) =>
        direction[0]
          ? Number(t.dataset.y) === y && (Number(t.dataset.x) - x) * direction[0] > 0
          : Number(t.dataset.x) === x && (Number(t.dataset.y) - y) * direction[1] > 0,
      )
      candidates.sort(
        (a, b) =>
          Math.abs(a.dataset.x - x) +
          Math.abs(a.dataset.y - y) -
          Math.abs(b.dataset.x - x) -
          Math.abs(b.dataset.y - y),
      )
      candidates[0]?.focus()
    }
    const cell = node('div', null, 'grid-cell')
    cell.setAttribute('role', 'gridcell')
    cell.setAttribute('aria-colindex', x)
    cell.style.gridArea = y + ' / ' + x
    cell.append(b)
    grouped.get(y).append(cell)
  })
  if (categories) syncLegend()
  first = false
}
document.addEventListener('localechange', render)
async function hear(el, live = $('#library-message')) {
  try {
    const engine = await import('../audio/engine.ts')
    await engine.play(
      makeScore({ [el.symbol]: 1 }, { mode: 'element', duration: 1 }, elements),
      { instrument: 'bell', volume: 0.55 },
      () => {
        live.textContent = 'Preview complete.'
      },
    )
    live.textContent = 'Playing ' + el.name
  } catch (error) {
    live.replaceChildren(soundProblem(error, () => hear(el, live)))
    live.scrollIntoView({ block: 'nearest' })
  }
}
function syncBasket() {
  const host = $('#basket')
  host.replaceChildren()
  for (const sym of basket) {
    const b = button(sym + ' ×', () => {
      toggleBasket(sym)
      const next = host.querySelector('button')
      if (next?.getClientRects().length) next.focus()
      else findElements()
    })
    b.setAttribute('aria-label', 'Remove ' + sym + ' from basket')
    host.append(b)
  }
  if (!basket.size)
    host.append(
      recovery(
        'basket',
        'No elements added yet',
        'Open an element and choose Add to basket to hear your selection in Create.',
        'Find elements',
        findElements,
      ),
    )
  const link = $('#basket-play')
  link.closest('.actions').hidden = !basket.size
  link.setAttribute('aria-disabled', String(!basket.size))
  if (basket.size)
    link.href = route('create', { els: [...basket].join(','), mode: $('#basket-mode').value })
  else link.removeAttribute('href')
}
function toggleBasket(sym) {
  basket.has(sym) ? basket.delete(sym) : basket.add(sym)
  save('basket', [...basket])
  syncBasket()
  if (detail) drawDetails()
}
function modelLink(symbol) {
  const params = { el: symbol, view: '3d' }
  if (structure.dataset.element === symbol && viewer?.isOrbital()) params.model = 'orbital'
  if (structure.dataset.element === symbol && viewer?.elementForm() === 'atom') params.form = 'atom'
  return route('create', params)
}
function drawDetails() {
  const el = detail,
    body = $('#drawer-content')
  body.replaceChildren()
  const title = node('h2', el.name + ' · ' + el.symbol)
  title.id = 'drawer-title'
  const score = makeScore({ [el.symbol]: 1 }, { mode: 'chord' }, elements)[0]
  const actions = node('div', null, 'actions'),
    play = node('a', 'Play in Create', 'btn primary')
  play.href = route('create', { el: el.symbol })
  const view = node('a', 'View in 3D', 'btn')
  view.href = modelLink(el.symbol)
  view.dataset.modelLink = ''
  const live = node('p')
  live.setAttribute('role', 'status')
  const favourite = button(
    favourites.has(el.symbol) ? English.actions.favourited : English.actions.favourite,
    () => {
      favourites.has(el.symbol) ? favourites.delete(el.symbol) : favourites.add(el.symbol)
      save('favourites', [...favourites])
      drawDetails()
      $('#drawer .fav').focus()
      render()
    },
    'fav',
  )
  favourite.setAttribute('aria-pressed', favourites.has(el.symbol))
  actions.append(
    button('Hear it', () => hear(el, live)),
    play,
    view,
    button(
      basket.has(el.symbol) ? English.actions.removeBasket : English.actions.added,
      () => {
        toggleBasket(el.symbol)
        $('#drawer .pick').focus()
      },
      'pick',
    ),
    favourite,
  )
  body.append(
    title,
    node('p', el.category + ' · Period ' + el.period),
    node('p', noteName(score.midi) + ' · ' + score.hz.toFixed(1) + ' Hz. ' + score.reason, 'note'),
    actions,
    live,
  )
  const properties = $('#drawer-properties')
  properties.replaceChildren()
  for (const [k, label] of fields) properties.append(node('dt', label), node('dd', valueOf(el, k)))
}
const drawer = $('#drawer')
const structure = drawer.querySelector('[data-reference-viewer]')
let viewer
function syncModelLink() {
  const link = drawer.querySelector('[data-model-link]')
  if (link && detail) link.href = modelLink(detail.symbol)
}
structure.querySelector('[data-form]').addEventListener('change', syncModelLink)
structure.addEventListener('modelchange', syncModelLink)
async function showStructure(el) {
  try {
    const { mountStructurePanel } = await import('./structure-panel.ts')
    if (!drawer.open || detail !== el) return
    viewer ??= mountStructurePanel(structure)
    viewer.update({
      formula: el.symbol,
      soundtrack: () => ({
        score: makeScore({ [el.symbol]: 1 }, { mode: 'element', duration: 1 }, elements),
        instrument: 'bell',
        volume: 0.55,
      }),
    })
    structure.dataset.element = el.symbol
    syncModelLink()
  } catch {
    if (!drawer.open || detail !== el) return
    viewer?.hide()
    const status = $('#drawer-content [role="status"]')
    const retry = button('Retry structure', () => {
      status.replaceChildren()
      void showStructure(el)
    })
    status.replaceChildren('The structure could not load. ', retry)
  }
}
function open(el, trigger) {
  detail = el
  lastTile?.removeAttribute('data-selected')
  lastTile = trigger
  trigger?.setAttribute('data-selected', '')
  drawDetails()
  history.replaceState(null, '', '#' + el.symbol.toLowerCase())
  if (!drawer.open) drawer.showModal()
  void showStructure(el)
}
drawer.querySelector('.close').onclick = () => closeDialog(drawer)
drawer.oncancel = (e) => {
  e.preventDefault()
  closeDialog(drawer)
}
drawer.onclose = () => {
  if (drawer.open) return
  viewer?.hide()
  lastTile?.removeAttribute('data-selected')
  if (location.hash.slice(1).toLowerCase() === detail?.symbol.toLowerCase())
    history.replaceState(null, '', location.pathname + location.search)
  detail = null
  ;(lastTile?.isConnected ? lastTile : $('#search')).focus()
}
$('#periodic').onclick = () => switchView('periodic')
$('#list').onclick = () => switchView('list')
function switchView(next) {
  if (next === view) return
  view = next
  if (document.startViewTransition && !matchMedia('(prefers-reduced-motion:reduce)').matches)
    document.startViewTransition(render)
  else render()
}
$('#fav-filter').onclick = (e) => {
  onlyFav = !onlyFav
  e.currentTarget.setAttribute('aria-pressed', onlyFav)
  render()
}
$('#search').oninput = render
$('#sort').onchange = render
colorKey.onchange = render
$('#basket-mode').onchange = syncBasket
const choices = elements.map((e) => [e.symbol, e.name + ' (' + e.symbol + ')'])
for (const s of ['a', 'b']) {
  const select = $('#compare-' + s)
  options(select, choices)
  select.onchange = compare
  $('#hear-' + s).onclick = () => hear(bySymbol.get(select.value))
}
$('#compare-b').value = 'O'
function compare() {
  const a = bySymbol.get($('#compare-a').value),
    b = bySymbol.get($('#compare-b').value)
  $('#comparison').replaceChildren(
    table(
      ['Property', a.name, b.name],
      fields
        .filter(([k]) => k !== 'description')
        .map(([k, label]) => [label, valueOf(a, k), valueOf(b, k)]),
      'Side by side element comparison',
    ),
  )
}
populateTrends($('#trend-line'))
function trendLink() {
  $('#trend-play').href = route('create', {
    trend: $('#trend-line').value,
    property: $('#trend-prop').value,
    mode: 'trend',
  })
}
$('#trend-line').onchange = trendLink
$('#trend-prop').onchange = trendLink
render()
syncBasket()
compare()
trendLink()
function restoreElement() {
  const symbol = location.hash.slice(1).toLowerCase()
  const selected = elements.find((e) => e.symbol.toLowerCase() === symbol)
  if (selected) {
    if (!drawer.open || detail !== selected) open(selected, null)
  } else if (drawer.open) drawer.close()
}
window.addEventListener('hashchange', restoreElement)
restoreElement()
