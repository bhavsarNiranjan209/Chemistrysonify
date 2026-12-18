import type { Atom, Bond, Structure } from './reference-structures.ts'

// Stroke offsets are in units of the smaller endpoint radius. Only use
// classifications present in the source, never infer aromaticity from shape.
export function bondStrokes(b: Bond) {
  const order = b.order ?? 1
  const dashed = b.kind === 'delocalized' || b.kind === 'aromatic' || order === 1.5
  if (dashed)
    return [
      { offset: -0.27, dash: 0 },
      { offset: 0.27, dash: 5 },
    ]
  if (b.kind === 'coordination') return [{ offset: 0, dash: 8 }]
  if (b.kind === 'ionic' || b.kind === 'contact') return [{ offset: 0, dash: 5 }]
  return Array.from({ length: order }, (_, i) => ({
    offset: (i - (order - 1) / 2) * 0.58,
    dash: 0,
  }))
}

// Dense drawings have less room than the minimum readable font size.
// Keep a clear symbol at each available anchor, with all other sites
// accessible via hover, keyboard, selection and the atom inspector.
export function symbolPriority(a: Atom) {
  return a.formal ? 3 : a.el === 'H' ? 0 : a.el === 'C' ? 1 : 2
}

// A single key can identify every site in a large elemental cell. Reserve
// the tiny sites for picking instead of covering the lattice with letters.
export function repeatedCell(s: Structure) {
  return Boolean(
    s.edges?.length && s.atoms.length > 32 && s.atoms.every((a) => a.el === s.atoms[0].el),
  )
}

export function symbolSize(symbol: string, r: number, large: boolean) {
  return Math.min(large ? 32 : 13, Math.max(11, r * (symbol.length > 1 ? 0.83 : 1.03)))
}

export function labelSpace() {
  const used: number[][] = []
  return (x: number, y: number, w: number, h: number, force = false) => {
    if (
      !force &&
      used.some(
        ([u, v, a, b]) => Math.abs(x - u) < (w + a) / 2 + 2 && Math.abs(y - v) < (h + b) / 2 + 2,
      )
    )
      return false
    used.push([x, y, w, h])
    return true
  }
}

// Place a diagram mark in the widest unoccupied sector of the screen.
// Both renderers use projected bond directions, never inferred orbital positions.
export function freeDirection(occupied: number[]) {
  const turn = Math.PI * 2
  const angles = occupied.map((t) => (t + turn) % turn).sort((a, b) => a - b)
  let widest = 0,
    direction = -Math.PI / 2
  for (const [i, start] of angles.entries()) {
    const span = (angles[i + 1] ?? angles[0] + turn) - start
    if (span > widest) {
      widest = span
      direction = start + span / 2
    }
  }
  occupied.push(direction)
  return direction
}

export function lonePairDots(
  count: number,
  radius: number,
  occupied: number[],
  dot: (dx: number, dy: number) => void,
) {
  // Two lone pairs on a terminal atom flank the outward bond axis.
  const axis = count === 2 && occupied.length === 1 ? occupied[0] + Math.PI : undefined
  const gap = Math.min(5, Math.max(2.5, radius * 0.07))
  for (let n = 0; n < count; n++) {
    const angle = axis === undefined ? freeDirection(occupied) : axis + (n ? 1 : -1) * 0.85
    if (axis !== undefined) occupied.push(angle)
    const c = Math.cos(angle),
      s = Math.sin(angle)
    for (const offset of [-gap, gap])
      dot((radius + gap + 4) * c - offset * s, (radius + gap + 4) * s + offset * c)
  }
}
export function dotRadius(radius: number) {
  return Math.min(3.2, Math.max(1.6, radius * 0.045))
}

// Keep a band of the palette colour under the symbol. All SVG surfaces
// use the same highlights and shadows as the interactive diagram.
export function sphereStops(fill: string): [number, string][] {
  const tint = (amount: number) =>
    '#' +
    [1, 3, 5]
      .map((i) => {
        const c = parseInt(fill.slice(i, i + 2), 16)
        return Math.round(c * (1 - Math.abs(amount)) + 255 * Math.max(0, amount))
          .toString(16)
          .padStart(2, '0')
      })
      .join('')
  return [
    [0, tint(0.68)],
    [0.17, tint(0.15)],
    [0.36, fill],
    [0.59, fill],
    [0.91, tint(-0.52)],
    [1, tint(-0.28)],
  ]
}
