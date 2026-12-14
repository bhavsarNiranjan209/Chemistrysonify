import { elementFill, symbolInk } from '../viz/palette'
import '../styles/periodic-table.css'

type Entry = (typeof import('../data/elements.json'))[number]

// One swatch per distinct colour in atomic-number order, including the CPK exceptions.
export function categoryLegend(elements: Entry[]) {
  const shades = new Map<string, Set<string>>()
  for (const e of elements) {
    if (!shades.has(e.category)) shades.set(e.category, new Set())
    shades.get(e.category)!.add(elementFill(e.symbol))
  }
  const legend = document.createElement('div')
  legend.className = 'periodic-legend'
  const title = document.createElement('strong')
  title.textContent = 'Element categories'
  const list = document.createElement('ul')
  const entries = new Map<string, HTMLLIElement>()
  for (const [category, fills] of [...shades].sort(([a], [b]) => a.localeCompare(b))) {
    const entry = document.createElement('li')
    const strip = document.createElement('span')
    strip.setAttribute('aria-hidden', 'true')
    for (const fill of fills) {
      const sample = document.createElement('i')
      sample.style.backgroundColor = fill
      strip.append(sample)
    }
    entry.append(strip, category)
    entries.set(category, entry)
    list.append(entry)
  }
  legend.append(title, list)
  return { legend, entries }
}

export function styleCategoryTile(
  button: HTMLButtonElement,
  element: Entry,
  entries: Map<string, HTMLLIElement>,
) {
  const { symbol, name, category, number, period } = element
  button.style.setProperty('--tile', elementFill(symbol))
  button.style.setProperty('--tile-ink', symbolInk(symbol))
  button.title = name + ' · ' + category + ' · Period ' + period
  button.setAttribute('aria-label', [number, symbol, name, category].join(' '))
  button.setAttribute('aria-description', 'Period ' + period)
  const entry = entries.get(category)!
  // Pair a highlighted tile with its written category, even for identical-looking swatches.
  const mark = () => {
    const active =
      button.matches(':focus-visible') ||
      (matchMedia('(hover: hover)').matches && button.matches(':hover'))
    entry.toggleAttribute('data-active', active)
  }
  for (const event of ['pointerenter', 'pointerleave', 'focus', 'blur'])
    button.addEventListener(event, mark)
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
