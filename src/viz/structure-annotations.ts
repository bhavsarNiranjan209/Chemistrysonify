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
  return Math.min(large ? 24 : 12, Math.max(11, r * (symbol.length > 1 ? 0.94 : 1.28)))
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
  for (let n = 0; n < count; n++) {
    const angle = freeDirection(occupied)
    const c = Math.cos(angle),
      s = Math.sin(angle)
    for (const offset of [-2.5, 2.5])
      dot((radius + 6) * c - offset * s, (radius + 6) * s + offset * c)
  }
}
