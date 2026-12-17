import { modelRadii, preferredAngle, project } from './geometry.ts'
import {
  reactionGeometry,
  reactionParts,
  type Reaction,
  type Structure,
  type Point,
} from './reference-structures.ts'

// Each side occupies the same viewing window, at different times. Only rigid
// transforms are applied to the individual conformers. Coefficients determine
// the number of copies, never their size or the number of navigation stops.
export function reactionLayout(input: Reaction) {
  const geometry = reactionGeometry(input)
  if (!geometry) return
  const { s, map } = geometry
  const radii: number[] = []
  const owners: { model: Structure; index: number; side: number }[] = []
  let offset = 0
  const templates = new Map<Structure, ReturnType<typeof template>>()
  function template(record: Structure) {
    const sizes = modelRadii(record, 'ballstick')
    const angle = preferredAngle(record, true)!
    const points = record.atoms.map((a) => project(a.xyz, ...angle))
    const bounds = [0, 1, 2].map((k) => {
      const min = Math.min(...points.map((p, i) => p[k] - sizes[i]))
      const max = Math.max(...points.map((p, i) => p[k] + sizes[i]))
      return { mid: (min + max) / 2, size: max - min }
    })
    return { points, sizes, bounds }
  }
  for (const [side, parts] of reactionParts(input).entries()) {
    const copies = parts.flatMap((p) => {
      const model = p.record!
      if (!templates.has(model)) templates.set(model, template(model))
      return Array.from({ length: p.count }, () => ({ model, ...templates.get(model)! }))
    })
    const cellWidth = Math.max(...copies.map((c) => c.bounds[0].size)) + 0.43
    const cellHeight = Math.max(...copies.map((c) => c.bounds[1].size)) + 0.48
    const columns = Math.min(
      copies.length,
      Math.max(1, Math.round(Math.sqrt((1.65 * copies.length * cellHeight) / cellWidth))),
    )
    const rows = Math.ceil(copies.length / columns)
    copies.forEach(({ model, bounds, points, sizes }, k) => {
      const row = Math.floor(k / columns)
      const count = Math.min(columns, copies.length - row * columns)
      const x = ((k % columns) - (count - 1) / 2) * cellWidth
      const y = (row - (rows - 1) / 2) * cellHeight
      points.forEach(([u, v, z], i) => {
        const xyz: Point = [x + u - bounds[0].mid, -(y + v - bounds[1].mid), z - bounds[2].mid]
        const atom = s.atoms[offset++]
        atom.xyz = xyz
        atom.xy = [xyz[0], -xyz[1]]
        owners.push({ model, index: i, side })
        radii.push(sizes[i])
      })
    })
  }
  s.displayRadii = radii
  const split = map.length
  const products: Structure = {
    ...s,
    id: s.id + '-products',
    name: 'Products',
    atoms: s.atoms.slice(split),
    displayRadii: radii.slice(split),
    bonds: s.bonds
      .filter((b) => b.a >= split)
      .map((b) => ({ ...b, a: b.a - split, b: b.b - split })),
  }
  return { s, map, products, owners }
}
