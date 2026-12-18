import type { Point } from './reference-structures.ts'

// Recover the six quadrilaterals from the recorded cell edges. Reuse the
// exact vertices so non-orthogonal cells retain their crystallographic shape.
export function cellFaces(edges: Point[][]) {
  const vertices: Point[] = []
  const neighbors: number[][] = []
  function vertex(p: Point) {
    const index = vertices.findIndex((q) => q.every((v, i) => v === p[i]))
    if (index >= 0) return index
    neighbors.push([])
    return vertices.push(p) - 1
  }
  for (const [p, q] of edges) {
    const a = vertex(p),
      b = vertex(q)
    neighbors[a].push(b)
    neighbors[b].push(a)
  }
  if (vertices.length !== 8 || neighbors.some((n) => n.length !== 3)) return []
  const faces: Point[][] = []
  neighbors.forEach((connected, i) => {
    for (const a of connected)
      for (const b of connected) {
        if (a <= i || b <= a) continue
        const opposite = neighbors[a].find((c) => c > i && neighbors[b].includes(c))
        if (opposite !== undefined)
          faces.push([vertices[i], vertices[a], vertices[opposite], vertices[b]])
      }
  })
  return faces
}
