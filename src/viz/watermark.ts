export interface ProjectedAtom {
  x: number
  y: number
  r: number
}

export function watermark(ctx: CanvasRenderingContext2D) {
  const { width, height } = ctx.canvas
  const brand = 'ChemistrySonify.com'
  // Oxygen reference: the ink spans 390 × 36 px along a 36° diagonal at 1600 × 900.
  const scale = Math.min(width, height) / 900
  ctx.save()
  ctx.translate(width / 2, height / 2)
  ctx.rotate(-Math.PI / 5)
  ctx.direction = 'ltr'
  ctx.font = '100px Georgia, "Times New Roman", serif'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  const {
    actualBoundingBoxLeft: left,
    actualBoundingBoxRight: right,
    actualBoundingBoxAscent: ascent,
    actualBoundingBoxDescent: descent,
  } = ctx.measureText(brand)
  ctx.scale((390 * scale) / (left + right), (36 * scale) / (ascent + descent))
  ctx.fillStyle = 'rgba(255,255,255,0.62)'
  ctx.fillText(brand, (left - right) / 2, (ascent - descent) / 2)
  ctx.restore()
}

// Approximate the convex hull of the projected disks with supporting lines.
// In each direction the outermost atom edge sets the distance of the line.
// This also covers the space between double bonds on two-atom molecules.
const directions = Array.from({ length: 64 }, (_, i) => {
  const angle = (i * Math.PI) / 32
  return { x: Math.cos(angle), y: Math.sin(angle) }
})

export function coverAtomGaps(
  ctx: CanvasRenderingContext2D,
  atoms: ProjectedAtom[],
  background: string,
) {
  if (atoms.length < 2) return
  const distances = directions.map((normal) => {
    let edge = -Infinity
    for (const { x, y, r } of atoms) edge = Math.max(edge, normal.x * x + normal.y * y + r)
    return edge
  })
  const path = new Path2D()
  // Adjacent tangent lines intersect at each vertex of the enclosing polygon.
  directions.forEach((p, i) => {
    const j = (i + 1) % directions.length
    const q = directions[j]
    const cross = p.x * q.y - p.y * q.x
    path.lineTo(
      (distances[i] * q.y - distances[j] * p.y) / cross,
      (distances[j] * p.x - distances[i] * q.x) / cross,
    )
  })
  path.closePath()
  ctx.fillStyle = background
  ctx.fill(path)
}
