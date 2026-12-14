import elements from '../data/elements.json' with { type: 'json' }

export function readPalette(element = document.documentElement) {
  const css = getComputedStyle(element)
  return (token: string) => css.getPropertyValue(token).trim()
}

// Rows are keyed by the catalogue's category and period. DESIGN.md lists the
// expanded palette and the source of the conventional nonmetal colours.
const families: Record<string, Record<number, string>> = {
  'Alkali metal': {
    2: '#d9b8ed',
    3: '#c39ade',
    4: '#ac7ec9',
    5: '#9669b2',
    6: '#80529b',
    7: '#6e4189',
  },
  'Alkaline earth metal': {
    2: '#f6cba5',
    3: '#efb282',
    4: '#df9b65',
    5: '#ce8552',
    6: '#b96d3d',
    7: '#99542f',
  },
  'Transition metal': { 4: '#c18361', 5: '#ad8959', 6: '#8193a6', 7: '#617288' },
  'Post-transition metal': { 3: '#ced3db', 4: '#b7bfc9', 5: '#9ca6b2', 6: '#838d9b', 7: '#656f7e' },
  Metalloid: { 2: '#afd8d3', 3: '#90bdb9', 4: '#70a6a2', 5: '#548d89', 6: '#3d706d' },
  Halogen: { 2: '#b8e0ac', 3: '#68b66a', 4: '#943d32', 5: '#754691', 6: '#397554', 7: '#27593f' },
  'Noble gas': {
    1: '#e3e0fa',
    2: '#d9d8f7',
    3: '#cfd1f2',
    4: '#c3c9eb',
    5: '#b6c2e7',
    6: '#aabbe1',
    7: '#9eb1da',
  },
  Lanthanide: { 6: '#ce8f9e' },
  Actinide: { 7: '#a5a668' },
}

const nonmetals: Record<string, string> = {
  H: '#ffffff',
  C: '#41454b',
  N: '#365bc0',
  O: '#c5373e',
  P: '#e59049',
  S: '#e6c955',
  Se: '#bf983f',
}

function contrastInk(fill: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(fill.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b
  return 1.05 / (luminance + 0.05) > (luminance + 0.05) / 0.05 ? '#ffffff' : '#000000'
}

const palette = new Map(
  elements.map(({ symbol, category, period }) => {
    const fill = category === 'Nonmetal' ? nonmetals[symbol] : families[category][period]
    return [symbol, { fill, ink: contrastInk(fill) }]
  }),
)

export function elementFill(symbol: string) {
  return palette.get(symbol)?.fill ?? '#a3a3a3'
}

export function symbolInk(symbol: string) {
  return palette.get(symbol)?.ink ?? '#000000'
}
