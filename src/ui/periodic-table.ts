import { elementFill, symbolInk } from '../viz/palette'
import '../styles/periodic-table.css'

type Entry = (typeof import('../data/elements.json'))[number]

// One swatch per distinct colour in atomic-number order, including the CPK exceptions.
export function categoryLegend(elements: Entry[], grid: HTMLElement) {
  const shades = new Map<string, Set<string>>()
  for (const e of elements) {
    if (!shades.has(e.category)) shades.set(e.category, new Set())
    shades.get(e.category)!.add(elementFill(e.symbol))
  }
  const legend = document.createElement('div')
  legend.className = 'periodic-legend'
  legend.setAttribute('role', 'group')
  legend.setAttribute('aria-label', 'Highlight an element category')
  const heading = document.createElement('div')
  const title = document.createElement('strong')
  title.textContent = 'Element categories'
  const list = document.createElement('ul')
  const entries = new Map<string, HTMLLIElement>()
  const controls = new Map<string, { button: HTMLButtonElement; count: HTMLElement }>()
  const status = document.createElement('span')
  status.className = 'sr'
  status.setAttribute('role', 'status')
  let selected = ''

  function control(category: string, strip?: HTMLElement) {
    const button = document.createElement('button')
    button.type = 'button'
    button.setAttribute('aria-controls', grid.id)
    const label = document.createElement('span')
    label.textContent = category || 'All'
    const count = document.createElement('b')
    if (strip) button.append(strip)
    button.append(label, count)
    button.onclick = () => {
      selected = selected === category ? '' : category
      syncLegend()
    }
    controls.set(category, { button, count })
    return button
  }

  // Work on the rendered set so a highlight preserves search, filters and grid focus.
  function syncLegend() {
    const tiles = grid.querySelectorAll<HTMLButtonElement>('.tile[data-category]')
    const totals = new Map<string, number>([['', tiles.length]])
    for (const tile of tiles) {
      const key = tile.dataset.category!
      totals.set(key, (totals.get(key) ?? 0) + 1)
    }
    if (!totals.has(selected)) selected = ''
    for (const [key, { button, count }] of controls) {
      const total = totals.get(key) ?? 0
      button.setAttribute('aria-pressed', String(key === selected))
      button.disabled = total === 0
      count.textContent = String(total)
    }
    for (const tile of tiles) {
      tile.toggleAttribute('data-highlighted', tile.dataset.category === selected)
      tile.toggleAttribute('data-dimmed', !!selected && tile.dataset.category !== selected)
    }
    status.textContent = selected
      ? selected + ' · ' + totals.get(selected) + ' of ' + tiles.length + ' highlighted'
      : 'All ' + tiles.length + ' elements shown without highlighting'
  }
  heading.append(title, control(''))
  for (const [category, fills] of [...shades].sort(([a], [b]) => a.localeCompare(b))) {
    const entry = document.createElement('li')
    const strip = document.createElement('span')
    strip.className = 'category-strip'
    strip.setAttribute('aria-hidden', 'true')
    for (const fill of fills) {
      const sample = document.createElement('i')
      sample.style.backgroundColor = fill
      strip.append(sample)
    }
    entry.append(control(category, strip))
    entries.set(category, entry)
    list.append(entry)
  }
  legend.append(heading, list, status)
  return { legend, entries, syncLegend }
}

// One viewport-level tooltip avoids clipping inside the scrolling grid.
export function tilePreview(entries: Map<string, HTMLLIElement>) {
  const tip = document.createElement('div')
  tip.id = 'element-preview'
  tip.setAttribute('role', 'tooltip')
  tip.hidden = true
  const title = document.createElement('strong')
  const intro = document.createElement('span')
  const hint = document.createElement('small')
  hint.textContent = 'Tap again for details'
  tip.append(title, hint, intro)
  document.body.append(tip)

  let active: HTMLButtonElement | undefined
  let marked: HTMLLIElement | undefined
  let tapped: HTMLButtonElement | undefined
  let touchContact = false

  function dismiss() {
    active?.removeAttribute('aria-describedby')
    marked?.removeAttribute('data-active')
    active = marked = tapped = undefined
    tip.hidden = true
  }

  function position() {
    if (!active) return
    const rect = active.getBoundingClientRect()
    // Keyboard focus can arrive before the browser scrolls the tile into view.
    tip.hidden = rect.bottom <= 0 || rect.top >= innerHeight
    if (tip.hidden) return
    const { width, height } = tip.getBoundingClientRect()
    const left = rect.left + (rect.width - width) / 2
    const above = rect.top - height - 8
    const top = above >= 8 ? above : rect.bottom + 8
    tip.style.left =
      Math.round(Math.max(8, Math.min(document.documentElement.clientWidth - width - 8, left))) +
      'px'
    tip.style.top = Math.round(Math.min(innerHeight - height - 8, top)) + 'px'
  }

  function show(button: HTMLButtonElement, element: Entry, touch = false) {
    dismiss()
    active = button
    const { name, category, period, state } = element
    title.textContent = name
    intro.textContent = [category, 'Period ' + period, state].filter(Boolean).join(' · ')
    hint.hidden = !touch
    if (touch) tapped = button
    marked = entries.get(category)
    marked?.setAttribute('data-active', '')
    button.setAttribute('aria-describedby', tip.id)
    position()
  }

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') dismiss()
  })
  document.addEventListener('pointerdown', (event) => {
    touchContact = event.pointerType === 'touch'
    if (active && !active.contains(event.target as Node)) dismiss()
  })
  window.addEventListener('resize', position)
  window.addEventListener('scroll', position, true)

  function bind(button: HTMLButtonElement, element: Entry) {
    const { symbol, name, number, category } = element
    button.style.setProperty('--sample', elementFill(symbol))
    button.style.setProperty('--sample-ink', symbolInk(symbol))
    // Property views already expose the selected measurement in the button text.
    if (!button.querySelector('.category-code')) {
      button.setAttribute('aria-label', [number, symbol, name, category].join(' '))
      button.setAttribute('aria-description', 'Period ' + element.period)
    }
    button.addEventListener('pointerenter', (event) => {
      if (event.pointerType !== 'touch') show(button, element)
    })
    button.addEventListener('pointerleave', (event) => {
      if (event.pointerType !== 'touch' && active === button) dismiss()
    })
    button.addEventListener('focus', () => show(button, element))
    button.addEventListener('blur', () => {
      if (active === button) dismiss()
    })
  }

  // A touch contact has no persistent hover. Keep mouse, keyboard and
  // assistive-technology activation on the direct path to the drawer.
  function opensDrawer(event: PointerEvent, element: Entry) {
    const button = event.currentTarget as HTMLButtonElement
    const touch = event.pointerType ? event.pointerType === 'touch' : touchContact
    if (touch && event.detail && tapped !== button) {
      button.focus({ preventScroll: true })
      show(button, element, true)
      return false
    }
    dismiss()
    return true
  }
  return { bind, dismiss, opensDrawer }
}

// Allow a long name to wrap before a suffix without replacing text with an ellipsis.
export function elementName(name: string) {
  const label = document.createElement('span')
  label.className = 'element-name'
  const suffix =
    name.length > 8 && name.match(/(ium|ine|gen|phorus|mium|sten|ese|icon|um|on|en|ur)$/)
  if (suffix)
    label.append(name.slice(0, -suffix[0].length), document.createElement('wbr'), suffix[0])
  else label.textContent = name
  return label
}
